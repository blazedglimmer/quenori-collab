import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

function createClient() {
  const adapter = new PrismaPg({
    connectionString: env.databaseUrl(),
    // Serverless instances each hold a small pool; Neon's pooler fans in.
    max: env.isProduction ? 5 : 10,
    idleTimeoutMillis: 10_000,
  });
  return new PrismaClient({
    adapter,
    log: env.isProduction ? ["error"] : ["warn", "error"],
  });
}

export type Db = ReturnType<typeof createClient>;

const globalForDb = globalThis as unknown as { __quenoriDb?: Db };

/** The shared client, created on first use so that builds without a database still succeed. */
export function getDb(): Db {
  if (!globalForDb.__quenoriDb) globalForDb.__quenoriDb = createClient();
  return globalForDb.__quenoriDb;
}

export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
