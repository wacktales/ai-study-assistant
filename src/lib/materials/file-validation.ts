import type { MaterialFileExtension } from "@/types/study";

export const MAX_MATERIAL_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const SUPPORTED_MATERIAL_EXTENSIONS: readonly MaterialFileExtension[] = [
  "pdf",
  "docx",
  "pptx",
  "txt",
  "md",
] as const;

export interface FileValidationResult {
  valid: boolean;
  extension?: MaterialFileExtension;
  error?: string;
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] ?? "" : "";
}

export function sanitizeMaterialTitle(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return base || "Untitled Study Material";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function validateMaterialFile(
  file: Pick<File, "name" | "size" | "type" | "slice">,
): Promise<FileValidationResult> {
  const ext = getFileExtension(file.name);

  if (ext === "doc" || ext === "ppt") {
    return {
      valid: false,
      error: `Legacy binary .${ext} files cannot be parsed safely in the browser. Please save as .${ext}x or export to .pdf and re-upload.`,
    };
  }

  if (
    !SUPPORTED_MATERIAL_EXTENSIONS.includes(ext as MaterialFileExtension)
  ) {
    return {
      valid: false,
      error: `Unsupported file type ".${ext || "unknown"}". Supported formats: PDF (.pdf), Word (.docx), PowerPoint (.pptx), Text (.txt), and Markdown (.md).`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name}" is empty (0 bytes).`,
    };
  }

  if (file.size > MAX_MATERIAL_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" is too large (${formatFileSize(file.size)}). Maximum size is 25 MB.`,
    };
  }

  // Magic-byte signature checks to reject spoofed/corrupted files early
  try {
    const headerBuf = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);

    if (ext === "pdf") {
      const sig = String.fromCharCode(...bytes.slice(0, 5));
      if (sig !== "%PDF-") {
        return {
          valid: false,
          error: `"${file.name}" does not appear to be a valid PDF file (missing %PDF header).`,
        };
      }
    }

    if (ext === "docx" || ext === "pptx") {
      // Office Open XML files are ZIP archives starting with PK\x03\x04 (or PK\x05\x06)
      const isZip =
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05);
      if (!isZip) {
        return {
          valid: false,
          error: `"${file.name}" does not appear to be a valid .${ext} archive.`,
        };
      }
    }

    if (ext === "txt" || ext === "md") {
      // Reject binary files masquerading as text (check for NUL bytes)
      const hasNull = bytes.some((b) => b === 0);
      if (hasNull) {
        return {
          valid: false,
          error: `"${file.name}" appears to contain binary data rather than UTF-8 text.`,
        };
      }
    }
  } catch {
    // Allow validation to continue if slice isn't readable until extraction
  }

  return { valid: true, extension: ext as MaterialFileExtension };
}
