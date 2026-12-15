export const PWA_STATIC_CACHE_NAME = "drotar-static-v1";

const FORBIDDEN_PREFIXES = [
  "/api/",
  "/dashboard",
  "/portal",
  "/login",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/davet",
] as const;

const ALLOWED_STATIC_PREFIXES = [
  "/_next/static/",
  "/brand/",
  "/icons/",
  "/fonts/",
] as const;

const ALLOWED_STATIC_EXACT = [
  "/manifest.json",
  "/favicon.ico",
  "/icon.svg",
] as const;

const ALLOWED_STATIC_EXTENSIONS = [
  ".css",
  ".js",
  ".woff",
  ".woff2",
  ".ttf",
  ".svg",
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".ico",
] as const;

export interface CachePolicyInput {
  method: string;
  pathname: string;
  sameOrigin: boolean;
  destination?: string;
  hasAuthHeader?: boolean;
  cacheControl?: string | null;
}

/**
 * Yalnızca statik varlıkların (JS/CSS/font/ikon/manifest) önbelleklenmesine izin verir.
 * Oturumlu sayfalar, HTML belgeleri, finansal veriler ve API yanıtları ASLA cache'lenmez.
 */
export function shouldCachePwaRequest(input: CachePolicyInput): boolean {
  if (!input.sameOrigin) return false;
  if (input.method.toUpperCase() !== "GET") return false;
  if (input.hasAuthHeader) return false;

  const cc = (input.cacheControl ?? "").toLowerCase();
  if (cc.includes("no-store") || cc.includes("private")) {
    return false;
  }

  if (input.destination === "document" || input.destination === "iframe") {
    return false;
  }

  const path = input.pathname;
  if (
    FORBIDDEN_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}`),
    )
  ) {
    return false;
  }

  if (ALLOWED_STATIC_EXACT.includes(path as (typeof ALLOWED_STATIC_EXACT)[number])) {
    return true;
  }

  if (ALLOWED_STATIC_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return true;
  }

  const lower = path.toLowerCase();
  return ALLOWED_STATIC_EXTENSIONS.some((ext) => lower.endsWith(ext));
}
