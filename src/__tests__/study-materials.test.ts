import { beforeEach, describe, expect, test, vi } from "vitest";
import JSZip from "jszip";
import { validateMaterialFile } from "@/lib/materials/file-validation";
import {
  extractDocxBuffer,
  extractPdfBuffer,
  extractPptxBuffer,
  extractTextDocument,
} from "@/lib/materials/extractors";
import {
  DEFAULT_ORGANIZATION_OPTIONS,
  organizeExtractedDocumentLocally,
} from "@/lib/materials/local-organizer";
import {
  answerQuestionLocally,
  generateFlashcardsLocally,
  generateNotesLocally,
  generateQuizQuestionsLocally,
  generateStudyPlanLocally,
} from "@/lib/materials/local-generators";
import { chunkDocumentSections } from "@/lib/ai/chunking";
import { scoreQuizSubmission } from "@/lib/learning/quiz-scoring";
import { createGuestRepository } from "@/lib/repository/guest-storage";
import { GET as getAiStatus, POST as postAiAction } from "@/app/api/materials/ai/route";
import type { QuizQuestion, StudyMaterial, StudyMaterialSection } from "@/types/study";

vi.mock("next/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/server")>(),
  connection: vi.fn(async () => undefined),
}));

function makeFakeFile(name: string, bytes: Uint8Array | string, type = "text/plain") {
  const blob = new Blob([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], { type });
  return Object.assign(blob, { name, lastModified: Date.now() }) as unknown as File;
}

/** Builds a valid minimal single-page uncompressed PDF in memory for testing pdfjs-dist */
function buildMinimalPdfBuffer(text: string): ArrayBuffer {
  const safe = text.replace(/[()\\]/g, "");
  const streamContent = `BT\n/F1 14 Tf\n72 720 Td\n(${safe}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(pdf).buffer;
}

describe("Study Materials Validation, Extraction, Organization & Generators", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("validates supported types and rejects invalid, legacy, oversized, empty, or spoofed files", async () => {
    const validMd = makeFakeFile("notes.md", "# Chapter 1\nCells are basic units.", "text/markdown");
    expect((await validateMaterialFile(validMd)).valid).toBe(true);

    const legacyDoc = makeFakeFile("old.doc", "dummy");
    const legacyRes = await validateMaterialFile(legacyDoc);
    expect(legacyRes.valid).toBe(false);
    expect(legacyRes.error).toMatch(/\.docx/i);

    const invalidExt = makeFakeFile("virus.exe", "MZ");
    expect((await validateMaterialFile(invalidExt)).valid).toBe(false);

    const emptyTxt = makeFakeFile("empty.txt", "");
    expect((await validateMaterialFile(emptyTxt)).valid).toBe(false);

    const fakePdf = makeFakeFile("corrupt.pdf", "NOT_A_PDF_HEADER", "application/pdf");
    const spoofRes = await validateMaterialFile(fakePdf);
    expect(spoofRes.valid).toBe(false);
    expect(spoofRes.error).toMatch(/%PDF/i);

    const hugeFile = {
      name: "huge.txt",
      size: 30 * 1024 * 1024,
      type: "text/plain",
      slice: () => new Blob(["hello"]),
    } as unknown as File;
    const hugeRes = await validateMaterialFile(hugeFile);
    expect(hugeRes.valid).toBe(false);
    expect(hugeRes.error).toMatch(/25 MB/i);
  });

  test("extracts Markdown/TXT chapters, definitions, formulas, dates, and exam topics locally", () => {
    const md = `# Cellular Energetics Overview
## Chapter 1: Enzymes and Catalysts
Enzyme: A biological catalyst that lowers activation energy in metabolic reactions.
Activation Energy: The minimum energy required for reactants to form products.
Important theorem note: Gibbs Free Energy formula is ΔG = ΔH - TΔS.
In 1926, James Sumner crystallized the first enzyme, urease.

## Chapter 2: ATP Hydrolysis
ATP: Adenosine triphosphate stores chemical energy in phosphoanhydride bonds.
`;

    const extraction = extractTextDocument(md, "md", "bio_ch1.md");
    expect(extraction.title).toBe("Cellular Energetics Overview");
    expect(extraction.units.length).toBeGreaterThanOrEqual(2);

    const organized = organizeExtractedDocumentLocally(extraction, DEFAULT_ORGANIZATION_OPTIONS);
    expect(organized.glossaryTerms.some((t) => t.term === "Enzyme")).toBe(true);
    expect(organized.formulas.some((f) => f.expression.includes("ΔG ="))).toBe(true);
    expect(organized.examTopics.length).toBeGreaterThanOrEqual(1);
    expect(organized.sections[0]?.origin).toBe("local");
  });

  test("extracts PPTX slides cleanly with Slide N references and handles corrupt PPTX", async () => {
    const zip = new JSZip();
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Physics Kinematics</a:t></a:r></a:p><a:p><a:r><a:t>Velocity: Displacement divided by elapsed time.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
    zip.file(
      "ppt/slides/slide2.xml",
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Newton Second Law</a:t></a:r></a:p><a:p><a:r><a:t>F = m * a</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
    const buffer = await zip.generateAsync({ type: "arraybuffer" });

    const res = await extractPptxBuffer(buffer, "physics.pptx");
    expect(res.pageOrSlideCount).toBe(2);
    expect(res.units[0]?.sourceRef).toBe("Slide 1");
    expect(res.units[1]?.sourceRef).toBe("Slide 2");
    expect(res.rawText).toContain("Newton Second Law");

    // Corrupt PPTX fails with descriptive message
    const badBuf = new TextEncoder().encode("not a zip").buffer;
    await expect(extractPptxBuffer(badBuf, "bad.pptx")).rejects.toThrow(/corrupted/i);
  });

  test("extracts text-based PDF page references and explains corrupt or scanned PDFs", async () => {
    const validPdf = buildMinimalPdfBuffer("Photosynthesis: Plants convert light energy into glucose.");
    const pdfRes = await extractPdfBuffer(validPdf, "photosynthesis.pdf");
    expect(pdfRes.pageOrSlideCount).toBe(1);
    expect(pdfRes.units[0]?.sourceRef).toBe("Page 1");
    expect(pdfRes.rawText).toContain("Photosynthesis");

    const scannedPdf = buildMinimalPdfBuffer("");
    await expect(extractPdfBuffer(scannedPdf, "scan.pdf")).rejects.toThrow(/scanned/i);

    const corruptBuf = new TextEncoder().encode("%PDF-broken").buffer;
    await expect(extractPdfBuffer(corruptBuf, "broken.pdf")).rejects.toThrow(/Could not open/i);

    // Corrupt DOCX fails descriptively too
    await expect(extractDocxBuffer(corruptBuf, "broken.docx")).rejects.toThrow(/Could not parse/i);
  });

  test("splits large documents and chunks sections safely for AI context budgets", () => {
    const bigText = Array.from({ length: 12 }, (_, i) =>
      `Paragraph ${i + 1}: ` + "study material content ".repeat(30),
    ).join("\n\n");
    const organized = organizeExtractedDocumentLocally(
      {
        title: "Large Textbook",
        rawText: bigText,
        units: [{ unitNumber: 1, sourceRef: "Page 1", title: "Big Chapter", text: bigText }],
        pageOrSlideCount: 1,
        wordCount: 500,
      },
      { ...DEFAULT_ORGANIZATION_OPTIONS, splitLargeSections: true },
    );
    expect(organized.sections.length).toBeGreaterThan(1);

    const chunks = chunkDocumentSections(
      organized.sections.map((s) => ({ sourceRef: s.sourceRef, title: s.title, text: s.content })),
      1500,
    );
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]?.sourceRefs.length).toBeGreaterThan(0);
  });

  test("generates grounded notes, flashcards, multi-type quizzes, study plan, and cited Q&A", () => {
    const material: StudyMaterial = {
      id: "mat-1",
      subjectId: "subj-bio",
      folder: "Unit 1",
      title: "Cell Biology Notes",
      fileName: "cell_bio.md",
      fileExtension: "md",
      mimeType: "text/markdown",
      fileSizeBytes: 1200,
      storagePath: null,
      status: "organized",
      errorMessage: null,
      pageOrSlideCount: 2,
      wordCount: 150,
      processingOrigin: "local",
      summary: "Overview of organelles and ATP synthesis.",
      keyTopics: ["Mitochondria", "Ribosomes"],
      glossaryTerms: [
        { term: "Mitochondria", definition: "Organelle that generates cellular ATP.", sourceRef: "Page 1" },
        { term: "Ribosome", definition: "Cellular complex responsible for protein synthesis.", sourceRef: "Page 2" },
      ],
      formulas: [{ expression: "ATP = ADP + Pi + Energy", sourceRef: "Page 1" }],
      examTopics: ["Cellular Respiration"],
      lastStudiedAt: null,
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    };

    const sections: StudyMaterialSection[] = [
      {
        id: "sec-1",
        materialId: "mat-1",
        sectionIndex: 0,
        title: "Cellular Respiration",
        sourceRef: "Page 1",
        content: "Mitochondria: Organelle that generates cellular ATP. Formula ATP = ADP + Pi + Energy.",
        summary: "Mitochondria generate cellular ATP via respiration.",
        keyTerms: [{ term: "Mitochondria", definition: "Organelle that generates cellular ATP.", sourceRef: "Page 1" }],
        formulas: ["ATP = ADP + Pi + Energy"],
        isExamRelevant: true,
        studied: false,
        origin: "local",
      },
      {
        id: "sec-2",
        materialId: "mat-1",
        sectionIndex: 1,
        title: "Protein Synthesis",
        sourceRef: "Page 2",
        content: "Ribosome: Cellular complex responsible for protein synthesis in all living cells.",
        summary: "Ribosomes synthesize proteins inside cells.",
        keyTerms: [{ term: "Ribosome", definition: "Cellular complex responsible for protein synthesis.", sourceRef: "Page 2" }],
        formulas: [],
        isExamRelevant: false,
        studied: false,
        origin: "local",
      },
    ];

    const chapterNotes = generateNotesLocally(material, sections, {
      style: "chapter_by_chapter",
    });
    expect(chapterNotes).toHaveLength(2);
    expect(chapterNotes[0]?.sourceReference).toBe("Page 1");
    expect(chapterNotes[0]?.generatedBy).toBe("local_organizer");

    const cards = generateFlashcardsLocally(material, sections, {
      count: 5,
      focus: "definitions",
      difficulty: "medium",
    });
    expect(cards.length).toBeGreaterThanOrEqual(2);
    expect(cards[0]?.sourceMaterialId).toBe("mat-1");

    const qDrafts = generateQuizQuestionsLocally(material, sections, {
      count: 4,
      types: ["mcq", "identification", "short_answer", "true_false"],
      difficulty: "medium",
    });
    expect(qDrafts.length).toBeGreaterThanOrEqual(2);

    // Score identification/short_answer using updated quiz-scoring helper
    const testQuestions: QuizQuestion[] = qDrafts.map((q, idx) => ({
      id: `q-${idx}`,
      quizId: "quiz-1",
      ...q,
      orderIndex: idx,
    }));
    const idQ = testQuestions.find((q) => q.questionType === "identification");
    if (idQ) {
      const scored = scoreQuizSubmission([idQ], { [idQ.id]: idQ.correctAnswer.toLowerCase() });
      expect(scored.score).toBe(1);
    }

    const plan = generateStudyPlanLocally(material, sections, {
      targetDate: "2026-12-15",
    });
    expect(plan.length).toBe(3); // 2 sections + 1 revision task
    expect(plan[0]?.sourceMaterialId).toBe("mat-1");

    const qaFound = answerQuestionLocally("What do mitochondria generate?", material, sections);
    expect(qaFound.foundInDocument).toBe(true);
    expect(qaFound.citations[0]?.sourceRef).toBe("Page 1");

    const qaMissing = answerQuestionLocally("What is quantum entanglement?", material, sections);
    expect(qaMissing.foundInDocument).toBe(false);
  });

  test("supports guest repository persistence & permanent delete with derived cleanup", async () => {
    const repo = createGuestRepository();
    const mat = await repo.createStudyMaterial({
      subjectId: null,
      folder: "Exam 1",
      title: "Chem Sheet",
      fileName: "chem.txt",
      fileExtension: "txt",
      mimeType: "text/plain",
      fileSizeBytes: 500,
      storagePath: null,
      status: "ready",
      errorMessage: null,
      pageOrSlideCount: 1,
      wordCount: 50,
      processingOrigin: "local",
      summary: "Acids & bases",
      keyTopics: ["pH"],
      glossaryTerms: [],
      formulas: [],
      examTopics: [],
      lastStudiedAt: null,
    });
    await repo.replaceMaterialSections(mat.id, [
      {
        sectionIndex: 0,
        title: "Acids",
        sourceRef: "Section 1",
        content: "Acids donate protons.",
        summary: "Proton donors",
        keyTerms: [],
        formulas: [],
        isExamRelevant: true,
        studied: false,
        origin: "local",
      },
    ]);
    await repo.createNote({
      subjectId: null,
      title: "Generated Note",
      content: "Acids donate protons.",
      tags: ["chem"],
      isPinned: false,
      sourceMaterialId: mat.id,
      sourceReference: "Section 1",
      generatedBy: "local_organizer",
    });

    await repo.deleteStudyMaterial(mat.id, { deleteDerivedResources: true });
    const after = await repo.loadWorkspace();
    expect(after.studyMaterials).toHaveLength(0);
    expect(after.studyMaterialSections).toHaveLength(0);
    expect(after.notes).toHaveLength(0);
  });

  test("server Gemini API route safely reports unconfigured status when GEMINI_API_KEY is absent", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const statusRes = await getAiStatus();
    const statusJson = (await statusRes.json()) as { configured: boolean; provider: string };
    expect(statusJson.configured).toBe(false);
    expect(statusJson.provider).toBe("local");

    const postReq = new Request("http://localhost/api/materials/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "organize",
        materialTitle: "Test",
        sections: [{ sourceRef: "Page 1", title: "Intro", text: "Sample text" }],
      }),
    });
    const postRes = await postAiAction(postReq);
    expect(postRes.status).toBe(503);
    vi.unstubAllEnvs();
  });
});
