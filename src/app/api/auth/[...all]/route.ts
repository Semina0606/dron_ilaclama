import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

function withNoStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function GET(request: Request): Promise<Response> {
  const handler = toNextJsHandler(getAuth());
  const response = await handler.GET(request);
  return withNoStore(response);
}

export async function POST(request: Request): Promise<Response> {
  const handler = toNextJsHandler(getAuth());
  const response = await handler.POST(request);
  return withNoStore(response);
}
