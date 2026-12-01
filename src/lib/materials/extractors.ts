import JSZip from "jszip";
import mammoth from "mammoth";
import type { MaterialFileExtension } from "@/types/study";
import { sanitizeMaterialTitle } from "./file-validation";

export interface ExtractedUnit {
  unitNumber: number;
  sourceRef: string;
  title?: string;
  text: string;
}

export interface DocumentExtractionResult {
  title: string;
  rawText: string;
  units: ExtractedUnit[];
  pageOrSlideCount: number | null;
  wordCount: number;
}

export interface ExtractOptions {
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("Processing cancelled by user.", "AbortError");
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
}

/** Extracts sections from TXT or Markdown files cleanly while preserving heading boundaries. */
export function extractTextDocument(
  rawInput: string,
  extension: "txt" | "md",
  fileName: string,
): DocumentExtractionResult {
  const normalized = rawInput.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    throw new Error(`"${fileName}" contains no readable text.`);
  }

  const lines = normalized.split("\n");
  let detectedTitle = sanitizeMaterialTitle(fileName);

  // Use first Markdown H1 if present
  const h1Line = lines.find((l) => /^#\s+/.test(l.trim()));
  if (h1Line) {
    detectedTitle = h1Line.trim().replace(/^#\s+/, "").trim();
  }

  const units: ExtractedUnit[] = [];
  let currentHeading = detectedTitle;
  let currentLines: string[] = [];

  function flushUnit() {
    const text = currentLines.join("\n").trim();
    if (!text) return;
    const idx = units.length + 1;
    units.push({
      unitNumber: idx,
      sourceRef: `Section ${idx}`,
      title: currentHeading,
      text,
    });
    currentLines = [];
  }

  const headingPattern =
    /^(?:[Cc][Hh][Aa][Pp][Tt][Ee][Rr]\s+\d+[:.\s-]*.*|\d+(?:\.\d+)*[.)]\s+\p{L}.{2,80}|[A-Z][A-Z0-9\s,&:-]{4,60})$/u;

  for (const line of lines) {
    const trimmed = line.trim();
    const mdMatch = extension === "md" ? trimmed.match(/^#{1,6}\s+(.+)$/) : null;
    const txtHeading =
      extension === "txt" &&
      trimmed.length <= 90 &&
      headingPattern.test(trimmed) &&
      !/[.?!]$/.test(trimmed);

    if (mdMatch || txtHeading) {
      flushUnit();
      currentHeading = (mdMatch ? mdMatch[1] : trimmed).trim();
    } else {
      currentLines.push(line);
    }
  }
  flushUnit();

  if (units.length === 0) {
    units.push({
      unitNumber: 1,
      sourceRef: "Section 1",
      title: detectedTitle,
      text: normalized,
    });
  }

  return {
    title: detectedTitle,
    rawText: normalized,
    units,
    pageOrSlideCount: units.length,
    wordCount: countWords(normalized),
  };
}

/** Extracts slides and speaker notes from a .pptx ZIP archive while retaining Slide N references. */
export async function extractPptxBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  options?: ExtractOptions,
): Promise<DocumentExtractionResult> {
  throwIfAborted(options?.signal);
  options?.onProgress?.(20, "Reading PowerPoint archive...");

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(
      `Could not open "${fileName}" as a PowerPoint (.pptx) archive. The file may be corrupted or encrypted.`,
    );
  }

  const slideEntries = Object.keys(zip.files)
    .map((path) => {
      const m = path.match(/^ppt\/slides\/slide(\d+)\.xml$/);
      return m ? { path, num: Number(m[1]) } : null;
    })
    .filter((item): item is { path: string; num: number } => item !== null)
    .sort((a, b) => a.num - b.num);

  if (slideEntries.length === 0) {
    throw new Error(`No slides were found inside "${fileName}".`);
  }

  const units: ExtractedUnit[] = [];
  for (let i = 0; i < slideEntries.length; i++) {
    throwIfAborted(options?.signal);
    const entry = slideEntries[i]!;
    const xml = await zip.files[entry.path]!.async("string");

    // Extract text grouped by XML paragraphs (<a:p>) so bullets & headings stay separate lines
    const paragraphs = xml.match(/<a:p[\s\S]*?<\/a:p>/g) ?? [];
    const lines = paragraphs
      .map((para) => {
        const runs = Array.from(para.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map(
          (m) => decodeXmlEntities(m[1] ?? ""),
        );
        return runs.join("").trim();
      })
      .filter(Boolean);

    // Check optional speaker notes for extra study context
    const notesPath = `ppt/notesSlides/notesSlide${entry.num}.xml`;
    let notesText = "";
    if (zip.files[notesPath]) {
      const notesXml = await zip.files[notesPath]!.async("string");
      const noteRuns = Array.from(
        notesXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g),
      )
        .map((m) => decodeXmlEntities(m[1] ?? "").trim())
        .filter((t) => t && !/^\d+$/.test(t));
      if (noteRuns.length > 0) {
        notesText = `\nSpeaker Notes: ${noteRuns.join(" ")}`;
      }
    }

    const slideTitle = lines[0] && lines[0].length <= 110 ? lines[0] : `Slide ${entry.num}`;
    const bodyText = (lines.length > 1 ? lines.slice(1).join("\n") : lines.join("\n")) + notesText;

    if (lines.length > 0 || notesText.trim()) {
      units.push({
        unitNumber: entry.num,
        sourceRef: `Slide ${entry.num}`,
        title: slideTitle,
        text: (bodyText || slideTitle).trim(),
      });
    }

    options?.onProgress?.(
      20 + Math.round(((i + 1) / slideEntries.length) * 65),
      `Extracted slide ${i + 1} of ${slideEntries.length}...`,
    );
  }

  const rawText = units.map((u) => `[${u.sourceRef}] ${u.title}\n${u.text}`).join("\n\n");
  if (!rawText.trim()) {
    throw new Error(
      `"${fileName}" contains ${slideEntries.length} slide(s), but no extractable text (the slides may consist entirely of images).`,
    );
  }

  return {
    title: units[0]?.title || sanitizeMaterialTitle(fileName),
    rawText,
    units,
    pageOrSlideCount: slideEntries.length,
    wordCount: countWords(rawText),
  };
}

/** Extracts HTML headings & text structure from a .docx Word archive via mammoth. */
export async function extractDocxBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  options?: ExtractOptions,
): Promise<DocumentExtractionResult> {
  throwIfAborted(options?.signal);
  options?.onProgress?.(30, "Reading Word document...");

  let html = "";
  let rawText = "";
  try {
    const [htmlRes, rawRes] = await Promise.all([
      mammoth.convertToHtml({ arrayBuffer: buffer }),
      mammoth.extractRawText({ arrayBuffer: buffer }),
    ]);
    html = htmlRes.value ?? "";
    rawText = (rawRes.value ?? "").trim();
  } catch {
    throw new Error(
      `Could not parse "${fileName}". Verify it is a valid, unencrypted .docx Word document.`,
    );
  }

  throwIfAborted(options?.signal);
  if (!rawText) {
    throw new Error(
      `"${fileName}" contains no extractable text (it may contain only embedded images).`,
    );
  }

  // Parse headings (<h1>-<h3>) and paragraphs/list items from mammoth HTML output
  const blockMatches = Array.from(
    html.matchAll(/<(h[1-3]|p|li)[^>]*>([\s\S]*?)<\/\1>/gi),
  );
  const stripHtml = (fragment: string) =>
    decodeXmlEntities(fragment.replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();

  const units: ExtractedUnit[] = [];
  let docTitle = sanitizeMaterialTitle(fileName);
  let currentHeading = docTitle;
  let bufferLines: string[] = [];

  function flush() {
    const text = bufferLines.join("\n").trim();
    if (!text) return;
    const idx = units.length + 1;
    units.push({
      unitNumber: idx,
      sourceRef: `Section ${idx}`,
      title: currentHeading,
      text,
    });
    bufferLines = [];
  }

  for (const m of blockMatches) {
    const tag = m[1]!.toLowerCase();
    const clean = stripHtml(m[2]!);
    if (!clean) continue;

    if (tag === "h1" && units.length === 0 && bufferLines.length === 0) {
      docTitle = clean;
      currentHeading = clean;
    } else if (tag === "h1" || tag === "h2" || tag === "h3") {
      flush();
      currentHeading = clean;
    } else if (tag === "li") {
      bufferLines.push(`- ${clean}`);
    } else {
      bufferLines.push(clean);
    }
  }
  flush();

  if (units.length === 0) {
    return extractTextDocument(rawText, "txt", fileName);
  }

  options?.onProgress?.(85, "Structuring Word sections...");
  return {
    title: docTitle,
    rawText,
    units,
    pageOrSlideCount: Math.max(1, Math.ceil(countWords(rawText) / 350)),
    wordCount: countWords(rawText),
  };
}

/** Extracts text page-by-page from a PDF using pdfjs-dist locally with Page N references. */
export async function extractPdfBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  options?: ExtractOptions,
): Promise<DocumentExtractionResult> {
  throwIfAborted(options?.signal);
  options?.onProgress?.(15, "Loading PDF parser...");

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined" && (typeof process === "undefined" || !process.versions?.node)) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/workers/pdf.worker.min.mjs";
  }

  throwIfAborted(options?.signal);
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    disableFontFace: true,
  });
  const units: ExtractedUnit[] = [];
  let totalChars = 0;
  let totalPages: number;

  try {
    const doc = await loadingTask.promise.catch((cause: unknown) => {
      throw new Error(
        `Could not open "${fileName}". The PDF may be password-protected or corrupted.`,
        { cause },
      );
    });
    totalPages = doc.numPages;
    if (totalPages === 0) throw new Error(`"${fileName}" has 0 pages.`);

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      throwIfAborted(options?.signal);
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Reconstruct line breaks using vertical Y coordinate shifts from PDF text items
      let lastY: number | null = null;
      const pageChunks: string[] = [];
      for (const item of textContent.items) {
        if (!("str" in item)) continue;
        const textItem = item as { str: string; transform?: number[] };
        const y = textItem.transform?.[5] ?? null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
          pageChunks.push("\n");
        } else if (pageChunks.length > 0 && !pageChunks[pageChunks.length - 1]!.endsWith("\n")) {
          pageChunks.push(" ");
        }
        pageChunks.push(textItem.str);
        lastY = y;
      }

      const pageText = pageChunks
        .join("")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      totalChars += pageText.length;
      if (pageText) {
        const firstLine = pageText.split("\n")[0]?.trim() ?? "";
        const heading =
          firstLine.length >= 3 && firstLine.length <= 90 && !/[.?!]$/.test(firstLine)
            ? firstLine
            : `Page ${pageNum}`;
        units.push({
          unitNumber: pageNum,
          sourceRef: `Page ${pageNum}`,
          title: heading,
          text: pageText,
        });
      }

      options?.onProgress?.(
        15 + Math.round((pageNum / totalPages) * 75),
        `Extracted page ${pageNum} of ${totalPages}...`,
      );
    }
  } finally {
    await loadingTask.destroy();
  }

  if (totalChars < Math.max(15, totalPages * 8) || units.length === 0) {
    throw new Error(
      `"${fileName}" (${totalPages} page${totalPages === 1 ? "" : "s"}) appears to be a scanned or image-only PDF without selectable text. Upload a text-based PDF, DOCX, PPTX, or TXT/MD file—or copy the OCR text into a Markdown/TXT upload.`,
    );
  }

  const rawText = units.map((u) => `[${u.sourceRef}]\n${u.text}`).join("\n\n");
  return {
    title: units[0]?.title || sanitizeMaterialTitle(fileName),
    rawText,
    units,
    pageOrSlideCount: totalPages,
    wordCount: countWords(rawText),
  };
}

export async function extractStudyMaterialFile(
  file: File,
  extension: MaterialFileExtension,
  options?: ExtractOptions,
): Promise<DocumentExtractionResult> {
  throwIfAborted(options?.signal);
  options?.onProgress?.(10, "Reading file...");

  if (extension === "txt" || extension === "md") {
    const text = await file.text();
    options?.onProgress?.(90, "Parsing document structure...");
    return extractTextDocument(text, extension, file.name);
  }

  const buffer = await file.arrayBuffer();
  if (extension === "pptx") {
    return extractPptxBuffer(buffer, file.name, options);
  }
  if (extension === "docx") {
    return extractDocxBuffer(buffer, file.name, options);
  }
  return extractPdfBuffer(buffer, file.name, options);
}
