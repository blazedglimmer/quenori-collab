/**
 * Classifies database failures so callers can degrade gracefully when the
 * database is unreachable, without hiding real bugs (schema drift, bad queries),
 * which must still surface through the error boundary.
 */

/** Connection-level failures: the database is down, unreachable, or saturated. */
const UNAVAILABLE_CODES = new Set([
  // Prisma
  "P1001", // can't reach database server
  "P1002", // database server timed out
  "P1008", // operation timed out
  "P1017", // server closed the connection
  "P2024", // timed out fetching a connection from the pool
  "P2037", // too many database connections
  // Node / pg (Prisma's driver adapters pass these through as the error code)
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  // Postgres SQLSTATE
  "57P01", // admin shutdown (e.g. a Neon compute suspending)
  "57P03", // cannot connect now (starting up / recovering)
  "53300", // too many connections
  "08000", // connection exception
  "08001", // unable to establish connection
  "08003", // connection does not exist
  "08006", // connection failure
]);

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  errorCode?: unknown;
  meta?: unknown;
  cause?: unknown;
  message?: unknown;
}

function chain(error: unknown): ErrorLike[] {
  const out: ErrorLike[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth++) {
    out.push(current as ErrorLike);
    current = (current as ErrorLike).cause;
  }
  return out;
}

function codeOf(e: ErrorLike): string | null {
  for (const v of [e.code, e.errorCode]) if (typeof v === "string" && v) return v;
  return null;
}

const UNAVAILABLE_NAME = "DatabaseUnavailableError";

/**
 * An outage, classified where the original error is still intact. Errors thrown
 * out of a `"use cache"` function reach the caller re-created as a plain Error
 * that keeps only `name` and `message` (Prisma's `code` and `meta` are dropped),
 * so cached loaders convert outages to this before they cross that boundary.
 */
export class DatabaseUnavailableError extends Error {
  override name = UNAVAILABLE_NAME;
  constructor(code: string | null, model: string | null, options?: { cause?: unknown }) {
    super(`Database unavailable${code ? `: ${code}` : ""}${model ? ` (${model})` : ""}`, options);
  }
}

/** True when the error means "the database can't be reached right now". */
export function isDatabaseUnavailable(error: unknown): boolean {
  return chain(error).some((e) => {
    if (e.name === UNAVAILABLE_NAME) return true;
    const code = codeOf(e);
    if (code && UNAVAILABLE_CODES.has(code)) return true;
    // Raised before any query runs when the client can't connect at all.
    return e.name === "PrismaClientInitializationError";
  });
}

/** Rethrows an outage as a DatabaseUnavailableError, and any other error unchanged. */
export function rethrowDatabaseError(error: unknown): never {
  if (isDatabaseUnavailable(error) && !(error instanceof DatabaseUnavailableError)) {
    const { code, model } = describeDatabaseError(error);
    throw new DatabaseUnavailableError(code, model, { cause: error });
  }
  throw error;
}

const URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`]+/gi;

/**
 * A log-safe summary: error class, code, model and the last line of the message,
 * with any connection string removed. Never includes credentials.
 */
export function describeDatabaseError(error: unknown): { name: string; code: string | null; model: string | null; message: string } {
  const [top = {}] = chain(error);
  const code = chain(error).map(codeOf).find(Boolean) ?? null;
  const meta = top.meta && typeof top.meta === "object" ? (top.meta as Record<string, unknown>) : null;
  const lines = typeof top.message === "string" ? top.message.trim().split("\n").filter((l) => l.trim()) : [];
  return {
    name: typeof top.name === "string" ? top.name : "Error",
    code,
    model: typeof meta?.modelName === "string" ? meta.modelName : null,
    message: (lines.at(-1) ?? "").replace(URL_PATTERN, "<redacted-url>").slice(0, 300),
  };
}
