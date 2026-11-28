export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ValidatedFileMeta {
  ext: "pdf" | "png" | "jpg" | "webp";
  mimeType: string;
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  // "%PDF-"
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function hasPngSignature(bytes: Uint8Array): boolean {
  // 89 50 4E 47 0D 0A 1A 0A
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function hasJpegSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function hasWebpSignature(bytes: Uint8Array): boolean {
  // "RIFF" .... "WEBP"
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

/**
 * Validates that a buffer is a non-empty PDF <= 5 MB using magic bytes.
 */
export function validatePdfBuffer(buffer: Buffer): ValidatedFileMeta {
  if (buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("PDF file exceeds the 5 MB upload limit.");
  }
  const bytes = new Uint8Array(buffer.subarray(0, 12));
  if (!hasPdfSignature(bytes)) {
    throw new Error("Invalid file signature. Only PDF files are allowed.");
  }
  return { ext: "pdf", mimeType: "application/pdf" };
}

/**
 * Validates that a certificate buffer is a PDF, PNG, JPEG, or WebP <= 5 MB using magic bytes.
 */
export function validateCertificateBuffer(buffer: Buffer): ValidatedFileMeta {
  if (buffer.length === 0) {
    throw new Error("Uploaded certificate file is empty.");
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error("Certificate file exceeds the 5 MB upload limit.");
  }
  const bytes = new Uint8Array(buffer.subarray(0, 12));
  if (hasPdfSignature(bytes)) {
    return { ext: "pdf", mimeType: "application/pdf" };
  }
  if (hasPngSignature(bytes)) {
    return { ext: "png", mimeType: "image/png" };
  }
  if (hasJpegSignature(bytes)) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }
  if (hasWebpSignature(bytes)) {
    return { ext: "webp", mimeType: "image/webp" };
  }
  throw new Error(
    "Unsupported certificate format. Upload a valid PDF, PNG, JPEG, or WebP file."
  );
}
