import crypto from "node:crypto";
import pino from "pino";

const EMAIL_RE = /([a-zA-Z0-9._%+-]{2})[a-zA-Z0-9._%+-]*(@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
const TR_PHONE_RE = /(?:\+?90|0)?\s*5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g;
const TR_IBAN_RE = /\bTR\d{2}[\s]?(?:\d{4}[\s]?){5}\d{2}\b/gi;

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "authorization",
  "cookie",
  "set-cookie",
  "iban",
  "phone",
  "telefon",
  "tckn",
  "s3_secret_access_key",
]);

export function maskPiiString(input: string): string {
  return input
    .replace(TR_IBAN_RE, "TR**[REDACTED_IBAN]")
    .replace(EMAIL_RE, "$1***$2")
    .replace(TR_PHONE_RE, "+905*******");
}

export function sanitizeForLog(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return maskPiiString(value);
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      out[key] = "[REDACTED]";
    } else {
      out[key] = sanitizeForLog(val, depth + 1);
    }
  }
  return out;
}

export function createReferenceCode(): string {
  return `DRT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "drotar" },
  redact: {
    paths: [
      "password",
      "*.password",
      "token",
      "*.token",
      "secret",
      "*.secret",
      "authorization",
      "headers.authorization",
      "headers.cookie",
      "iban",
      "*.iban",
      "phone",
      "*.phone",
    ],
    censor: "[REDACTED]",
  },
  formatters: {
    log(obj) {
      return sanitizeForLog(obj) as Record<string, unknown>;
    },
  },
});

export function createRequestLogger(requestId?: string) {
  return logger.child({
    requestId: requestId ?? crypto.randomUUID(),
  });
}
