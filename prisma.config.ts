import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Migrations should use a direct (non-pooled) connection. On Neon set DIRECT_URL to
 * the direct host and DATABASE_URL to the pooled host used by the app at runtime.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // The seed reuses the app's server modules, which are marked server-only.
    seed: "tsx --conditions=react-server prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
