import { execFileSync } from "node:child_process";
import path from "node:path";
import { testDatabaseUrl } from "./test-db";

/**
 * Vitest global setup: brings the integration-test database up to the current
 * schema. Does nothing when TEST_DATABASE_URL isn't set.
 */
export default function setup(): void {
  const url = testDatabaseUrl();
  if (!url) return;
  const cli = path.resolve("node_modules/prisma/build/index.js");
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: "inherit",
  });
}
