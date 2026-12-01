import type {
  MaterialFormula,
  MaterialKeyTerm,
  StudyMaterialSection,
} from "@/types/study";
import type { DocumentExtractionResult, ExtractedUnit } from "./extractors";

export interface OrganizationOptions {
  organizeIntoChapters: boolean;
  splitLargeSections: boolean;
  groupRelatedConcepts: boolean;
  highlightKeyConcepts: boolean;
  identifyKeyTerms: boolean;
  createGlossary: boolean;
  identifyFormulas: boolean;
  generateSectionSummaries: boolean;
  identifyExamTopics: boolean;
}

export const DEFAULT_ORGANIZATION_OPTIONS: OrganizationOptions = {
  organizeIntoChapters: true,
  splitLargeSections: true,
  groupRelatedConcepts: true,
  highlightKeyConcepts: true,
  identifyKeyTerms: true,
  createGlossary: true,
  identifyFormulas: true,
  generateSectionSummaries: true,
  identifyExamTopics: true,
};

export interface LocalOrganizationOutput {
  title: string;
  summary: string;
  keyTopics: string[];
  glossaryTerms: MaterialKeyTerm[];
  formulas: MaterialFormula[];
  examTopics: string[];
  sections: Array<Omit<StudyMaterialSection, "id" | "materialId">>;
}

const EXAM_SIGNAL_RE =
  /\b(important|exam|test|quiz|remember|note that|theorem|law|principle|formula|equation|define|definition|crucial|key concept|summary|takeaway|must know)\b/i;

const FORMULA_LINE_RE =
  /(\$[^$]+\$|[\p{L}][\p{L}\d_()]{0,20}\s*=\s*[-+\p{L}\d_().*/^√∑∫\s]{2,50})/u;

const DATE_EVENT_RE =
  /\b(?:in\s+)?(1[4-9]\d{2}|20[0-2]\d)\b[^.?!]{8,110}[.?!]/gi;

export function extractDefinitionsFromText(
  text: string,
  sourceRef: string,
): MaterialKeyTerm[] {
  const results: MaterialKeyTerm[] = [];
  const seen = new Set<string>();

  const lines = text.split("\n");
  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/^[-*•]\s+/, "");
    if (line.length < 12 || line.length > 320) continue;

    // Pattern 1: **Term** - definition or Term: definition
    const colonMatch = line.match(
      /^(?:\*\*)?([A-Z][A-Za-z0-9\s/()-]{2,45})(?:\*\*)?\s*(?::|—|–|-)\s+(.{10,240})$/,
    );
    if (colonMatch) {
      const term = colonMatch[1]!.trim();
      const definition = colonMatch[2]!.trim();
      if (!/^(note|example|page|slide|figure|table|step)\b/i.test(term)) {
        const key = term.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ term, definition, sourceRef });
        }
        continue;
      }
    }

    // Pattern 2: "X is defined as Y" / "X refers to Y"
    const verbMatch = line.match(
      /^([A-Z][A-Za-z0-9\s-]{2,40})\s+(?:is defined as|refers to|means|is the process of)\s+([^.?!]{10,200}[.?!]?)/i,
    );
    if (verbMatch) {
      const term = verbMatch[1]!.trim();
      const definition = verbMatch[2]!.trim();
      const key = term.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ term, definition, sourceRef });
      }
    }
  }

  return results;
}

export function extractFormulasFromText(
  text: string,
  sourceRef: string,
): MaterialFormula[] {
  const formulas: MaterialFormula[] = [];
  const seen = new Set<string>();

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.length > 160) continue;
    // Skip URLs or timestamps
    if (/https?:\/\//i.test(line)) continue;
    const match = line.match(FORMULA_LINE_RE);
    if (match) {
      const expr = match[1]!.replace(/^\$|\$$/g, "").trim();
      // Filter out CSS/code-looking lines or simple headings
      if (expr.length >= 5 && /[=^*/+]|\\frac|\\sum/.test(expr) && !seen.has(expr)) {
        seen.add(expr);
        formulas.push({ expression: expr, explanation: line !== expr ? line : undefined, sourceRef });
      }
    }
  }
  return formulas;
}

export function extractDatesFromText(text: string): string[] {
  const matches = text.match(DATE_EVENT_RE) ?? [];
  return Array.from(new Set(matches.map((m) => m.trim()))).slice(0, 8);
}

export function buildExtractiveSummary(text: string, maxSentences = 3): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const sentences = cleaned
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 280);

  if (sentences.length === 0) {
    return cleaned.slice(0, 240) + (cleaned.length > 240 ? "..." : "");
  }

  // Prefer sentences with exam/key-concept cues, preserving original reading order
  const scored = sentences.map((sentence, idx) => ({
    sentence,
    idx,
    score:
      (EXAM_SIGNAL_RE.test(sentence) ? 3 : 0) +
      (idx === 0 ? 2 : 0) +
      Math.min(2, Math.floor(sentence.length / 80)),
  }));

  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx);

  return top.map((t) => t.sentence).join(" ");
}

function splitUnitIfLarge(unit: ExtractedUnit, maxChars = 2200): ExtractedUnit[] {
  if (unit.text.length <= maxChars) return [unit];

  const paragraphs = unit.text.split(/\n{2,}/);
  const chunks: ExtractedUnit[] = [];
  let current: string[] = [];
  let len = 0;

  for (const para of paragraphs) {
    if (len + para.length > maxChars && current.length > 0) {
      const partIdx = chunks.length + 1;
      chunks.push({
        unitNumber: unit.unitNumber,
        sourceRef: `${unit.sourceRef} (Part ${partIdx})`,
        title: `${unit.title ?? unit.sourceRef} — Part ${partIdx}`,
        text: current.join("\n\n").trim(),
      });
      current = [];
      len = 0;
    }
    current.push(para);
    len += para.length;
  }

  if (current.length > 0) {
    const partIdx = chunks.length + 1;
    chunks.push({
      unitNumber: unit.unitNumber,
      sourceRef:
        chunks.length > 0 ? `${unit.sourceRef} (Part ${partIdx})` : unit.sourceRef,
      title:
        chunks.length > 0
          ? `${unit.title ?? unit.sourceRef} — Part ${partIdx}`
          : unit.title,
      text: current.join("\n\n").trim(),
    });
  }

  return chunks;
}

/**
 * Runs 100% deterministic local structural organization on extracted text units.
 * Never invents facts outside the document and marks all output as origin: "local".
 */
export function organizeExtractedDocumentLocally(
  extraction: DocumentExtractionResult,
  options: OrganizationOptions = DEFAULT_ORGANIZATION_OPTIONS,
): LocalOrganizationOutput {
  const expandedUnits = options.splitLargeSections
    ? extraction.units.flatMap((u) => splitUnitIfLarge(u))
    : extraction.units;

  const glossaryMap = new Map<string, MaterialKeyTerm>();
  const allFormulas: MaterialFormula[] = [];
  const formulaSeen = new Set<string>();
  const topicCounts = new Map<string, number>();
  const examTopics: string[] = [];

  const sections: Array<Omit<StudyMaterialSection, "id" | "materialId">> =
    expandedUnits.map((unit, idx) => {
      const title = options.organizeIntoChapters
        ? unit.title?.trim() || unit.sourceRef
        : unit.sourceRef;

      const terms =
        options.identifyKeyTerms || options.createGlossary
          ? extractDefinitionsFromText(unit.text, unit.sourceRef)
          : [];

      for (const term of terms) {
        const key = term.term.toLowerCase();
        if (!glossaryMap.has(key)) glossaryMap.set(key, term);
      }

      const unitFormulas = options.identifyFormulas
        ? extractFormulasFromText(unit.text, unit.sourceRef)
        : [];

      for (const f of unitFormulas) {
        if (!formulaSeen.has(f.expression)) {
          formulaSeen.add(f.expression);
          allFormulas.push(f);
        }
      }

      const isExamRelevant =
        options.identifyExamTopics &&
        (EXAM_SIGNAL_RE.test(unit.text) ||
          unitFormulas.length > 0 ||
          terms.length >= 2);

      if (isExamRelevant && !examTopics.includes(title)) {
        examTopics.push(title);
      }

      // Collect topic tags from headings and extracted terms
      if (title && !/^(Page|Slide|Section)\s+\d+/i.test(title)) {
        topicCounts.set(title, (topicCounts.get(title) ?? 0) + 2);
      }
      for (const t of terms) {
        topicCounts.set(t.term, (topicCounts.get(t.term) ?? 0) + 1);
      }

      return {
        sectionIndex: idx,
        title,
        sourceRef: unit.sourceRef,
        content: unit.text,
        summary: options.generateSectionSummaries
          ? buildExtractiveSummary(unit.text, 2)
          : "",
        keyTerms: terms,
        formulas: unitFormulas.map((f) => f.expression),
        isExamRelevant,
        studied: false,
        origin: "local",
      };
    });

  const keyTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([topic]) => topic);

  const summary = buildExtractiveSummary(
    sections.map((s) => s.summary || s.content).join(" "),
    4,
  );

  return {
    title: extraction.title,
    summary,
    keyTopics,
    glossaryTerms: Array.from(glossaryMap.values()).slice(0, 40),
    formulas: allFormulas.slice(0, 30),
    examTopics: examTopics.slice(0, 12),
    sections,
  };
}
