import "server-only";
import type { RateLimitResult } from "./rate-limit";

/** JSON response that is never cached by browsers or CDNs. */
export function jsonNoStore(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}): Response {
  return Response.json(body, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "private, no-store", ...init.headers },
  });
}

export function tooManyRequests(result: RateLimitResult, message: string): Response {
  return jsonNoStore({ error: message }, { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } });
}

/**
 * Reads a request body up to `maxBytes`, returning null when it is larger.
 * Route handlers have no built-in body limit; this keeps memory bounded on
 * self-hosted deployments (Vercel also caps bodies at 4.5 MB).
 */
export async function readBodyCapped(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
