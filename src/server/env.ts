import "server-only";
import { z } from "zod";

/**
 * Server environment, validated lazily so unrelated code (and builds of pages
 * that don't need a variable) never fail on import. Each accessor throws a clear
 * error the first time a required value is missing.
 */

const isProduction = process.env.NODE_ENV === "production";

const schema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  NEXT_PUBLIC_APP_URL: z.url().optional(),
  AUTH_SECRET: z.string().min(32).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
  STORAGE_DRIVER: z.enum(["local", "r2"]).optional(),
  LOCAL_STORAGE_DIR: z.string().min(1).optional(),
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  AI_EXTRACTION_MODEL: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  ADMIN_EMAILS: z.string().optional(),
});

type Env = z.infer<typeof schema>;
let cached: Env | null = null;

function read(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(
    Object.fromEntries(Object.keys(schema.shape).map((k) => [k, emptyToUndefined(process.env[k])])),
  );
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

function emptyToUndefined(v: string | undefined) {
  return v === undefined || v.trim() === "" ? undefined : v;
}

function required<K extends keyof Env>(key: K, hint: string): NonNullable<Env[K]> {
  const value = read()[key];
  if (value === undefined || value === null) throw new Error(`Missing ${String(key)}. ${hint}`);
  return value as NonNullable<Env[K]>;
}

const DEV_AUTH_SECRET = "dev-only-secret-not-for-production-use-0000";

export const env = {
  isProduction,
  appUrl(): string {
    return (read().NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  },
  databaseUrl(): string {
    return required("DATABASE_URL", "Set it to your Postgres (Neon) connection string.");
  },
  authSecret(): string {
    const value = read().AUTH_SECRET;
    if (value) return value;
    if (isProduction) throw new Error("Missing AUTH_SECRET. Generate one with `openssl rand -base64 48`.");
    return DEV_AUTH_SECRET;
  },
  email(): { apiKey: string | null; from: string } {
    const e = read();
    return { apiKey: e.RESEND_API_KEY ?? null, from: e.EMAIL_FROM ?? "Quenori Collab <collab@quenori.com>" };
  },
  storage():
    | { driver: "local"; dir: string }
    | { driver: "r2"; accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string } {
    const e = read();
    const driver = e.STORAGE_DRIVER ?? (isProduction ? "r2" : "local");
    if (driver === "local") return { driver, dir: e.LOCAL_STORAGE_DIR ?? ".data/storage" };
    return {
      driver,
      accountId: required("R2_ACCOUNT_ID", "Needed for Cloudflare R2 storage."),
      accessKeyId: required("R2_ACCESS_KEY_ID", "Needed for Cloudflare R2 storage."),
      secretAccessKey: required("R2_SECRET_ACCESS_KEY", "Needed for Cloudflare R2 storage."),
      bucket: required("R2_BUCKET", "Needed for Cloudflare R2 storage."),
    };
  },
  ai(): { apiKey: string; model: string } | null {
    const e = read();
    return e.ANTHROPIC_API_KEY ? { apiKey: e.ANTHROPIC_API_KEY, model: e.AI_EXTRACTION_MODEL ?? "claude-opus-5-5" } : null;
  },
  cronSecret(): string | null {
    return read().CRON_SECRET ?? null;
  },
  adminEmails(): string[] {
    return (read().ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  },
};
