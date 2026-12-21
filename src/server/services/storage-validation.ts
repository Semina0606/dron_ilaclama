import sharp from "sharp";
import { AppError } from "@/server/action";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export interface DetectedFileType {
  mime: AllowedMime;
  ext: "jpg" | "png" | "webp" | "pdf";
}

export interface SanitizedUpload {
  buffer: Buffer;
  mime: AllowedMime;
  ext: "jpg" | "png" | "webp" | "pdf";
  size: number;
}

export function detectMagicBytes(buffer: Buffer): DetectedFileType | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { mime: "application/pdf", ext: "pdf" };
  }

  return null;
}

export async function validateAndSanitizeUpload(
  rawBuffer: Buffer,
): Promise<SanitizedUpload> {
  if (rawBuffer.length === 0) {
    throw new AppError("VALIDATION", "Boş dosya yüklenemez.");
  }

  if (rawBuffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError(
      "VALIDATION",
      "Dosya boyutu en fazla 5 MB olabilir.",
    );
  }

  const detected = detectMagicBytes(rawBuffer);
  if (!detected) {
    throw new AppError(
      "VALIDATION",
      "Desteklenmeyen veya geçersiz dosya formatı. Yalnız JPEG, PNG, WebP veya PDF kabul edilir.",
    );
  }

  if (detected.mime === "application/pdf") {
    return {
      buffer: rawBuffer,
      mime: detected.mime,
      ext: detected.ext,
      size: rawBuffer.length,
    };
  }

  try {
    const pipeline = sharp(rawBuffer, { failOn: "error" }).rotate();
    let cleaned: Buffer;

    if (detected.mime === "image/jpeg") {
      cleaned = await pipeline.jpeg({ quality: 88 }).toBuffer();
    } else if (detected.mime === "image/png") {
      cleaned = await pipeline.png().toBuffer();
    } else {
      cleaned = await pipeline.webp({ quality: 88 }).toBuffer();
    }

    if (cleaned.length > MAX_UPLOAD_BYTES) {
      throw new AppError(
        "VALIDATION",
        "İşlenen görsel boyutu 5 MB sınırını aşıyor.",
      );
    }

    return {
      buffer: cleaned,
      mime: detected.mime,
      ext: detected.ext,
      size: cleaned.length,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      "VALIDATION",
      "Görsel dosyası bozuk veya işlenemedi.",
    );
  }
}
