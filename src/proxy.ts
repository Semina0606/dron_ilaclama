import { NextResponse, type NextRequest } from "next/server";

const NOINDEX_PREFIXES = [
  "/dashboard",
  "/portal",
  "/login",
  "/kayit",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/davet",
];
const PROTECTED_PREFIXES = ["/dashboard", "/portal"];
const MAINTENANCE_ALLOW_PREFIXES = [
  "/bakim",
  "/login",
  "/dashboard",
  "/api/auth",
  "/api/health",
  "/api/cron",
];
const SESSION_COOKIE_NAMES = [
  "__Secure-drotar.session_token",
  "drotar.session_token",
];

function buildCsp(nonce: string, isProd: boolean): string {
  const directives = [
    "default-src 'self'",
    isProd
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com`
      : `script-src 'self' 'nonce-${nonce}' 'unsafe-eval' https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    "connect-src 'self' https://challenges.cloudflare.com",
    "worker-src 'self'",
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isProd) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((cookieName) => {
    const value = request.cookies.get(cookieName)?.value;
    return typeof value === "string" && value.trim().length > 0;
  });
}

function applySecurityHeaders(
  response: NextResponse,
  cspHeader: string,
  requestId: string,
  pathname: string,
): NextResponse {
  response.headers.set("Content-Security-Policy", cspHeader);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload",
  );
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Request-Id", requestId);

  if (matchesPrefix(pathname, NOINDEX_PREFIXES)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const isProd = process.env.NODE_ENV === "production";
  const cspHeader = buildCsp(nonce, isProd);
  const { pathname, search } = request.nextUrl;

  if (
    process.env.MAINTENANCE_MODE === "true" &&
    !matchesPrefix(pathname, MAINTENANCE_ALLOW_PREFIXES)
  ) {
    const maintenanceUrl = new URL("/bakim", request.url);
    const maintResponse = NextResponse.redirect(maintenanceUrl);
    maintResponse.headers.set("Cache-Control", "no-store");
    maintResponse.headers.set("Retry-After", "600");
    return applySecurityHeaders(maintResponse, cspHeader, requestId, pathname);
  }

  if (matchesPrefix(pathname, PROTECTED_PREFIXES) && !hasSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath.startsWith("/") && !nextPath.startsWith("//")) {
      loginUrl.searchParams.set("next", nextPath);
    }
    const redirectResponse = NextResponse.redirect(loginUrl);
    redirectResponse.headers.set("Cache-Control", "no-store");
    return applySecurityHeaders(redirectResponse, cspHeader, requestId, pathname);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return applySecurityHeaders(response, cspHeader, requestId, pathname);
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.json|sw.js|robots.txt|sitemap.xml|brand/|icons/|fonts/|.*\\.(?:svg|png|jpg|jpeg|webp|ico|css|js|map|woff2?|ttf)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
