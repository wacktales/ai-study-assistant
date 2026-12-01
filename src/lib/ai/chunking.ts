export interface ChunkedSectionInput {
  sourceRef: string;
  title: string;
  text: string;
}

export interface DocumentChunk {
  chunkIndex: number;
  sourceRefs: string[];
  combinedText: string;
}

/**
 * Splits large documents into token-safe chunks while keeping section & page/slide
 * references intact so large files never exceed model context limits in one call.
 */
export function chunkDocumentSections(
  sections: ChunkedSectionInput[],
  maxCharsPerChunk = 14000,
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let currentRefs: string[] = [];
  let currentParts: string[] = [];
  let currentLen = 0;

  for (const sec of sections) {
    const formatted = `[${sec.sourceRef}] ${sec.title}\n${sec.text}`.trim();
    if (currentLen + formatted.length > maxCharsPerChunk && currentParts.length > 0) {
      chunks.push({
        chunkIndex: chunks.length,
        sourceRefs: currentRefs,
        combinedText: currentParts.join("\n\n---\n\n"),
      });
      currentRefs = [];
      currentParts = [];
      currentLen = 0;
    }

    // Cap single oversized section gracefully
    const bounded =
      formatted.length > maxCharsPerChunk
        ? `${formatted.slice(0, maxCharsPerChunk)}\n[truncated chunk boundary]`
        : formatted;
    currentRefs.push(sec.sourceRef);
    currentParts.push(bounded);
    currentLen += bounded.length;
  }

  if (currentParts.length > 0) {
    chunks.push({
      chunkIndex: chunks.length,
      sourceRefs: currentRefs,
      combinedText: currentParts.join("\n\n---\n\n"),
    });
  }

  return chunks;
}
