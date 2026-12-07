import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside the React server condition; tests run in plain Node.
      "server-only": fileURLToPath(new URL("./tests/support/empty.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Migrates the integration-test database when TEST_DATABASE_URL is set.
    globalSetup: ["tests/support/integration-setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
