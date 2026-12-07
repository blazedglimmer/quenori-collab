// Local PostgreSQL for development and integration tests — no Docker needed.
// Usage: npm run db:local   (keeps running; Ctrl+C to stop)
// Production uses Neon; see docs/SETUP.md.
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.LOCAL_PG_PORT ?? 54329);
const DIR = process.env.LOCAL_PG_DIR ?? ".data/pg";
const DATABASES = ["quenori_collab", "quenori_collab_test"];

const pg = new EmbeddedPostgres({
  databaseDir: DIR,
  port: PORT,
  user: "postgres",
  password: "postgres",
  persistent: true,
  onLog: () => {},
  onError: (e) => console.error("[postgres]", e),
});

if (!existsSync(`${DIR}/PG_VERSION`)) {
  console.log(`Initialising cluster in ${DIR} …`);
  await pg.initialise();
}
await pg.start();
for (const name of DATABASES) {
  try {
    await pg.createDatabase(name);
    console.log(`Created database ${name}`);
  } catch {
    // already exists
  }
}
console.log(`READY postgresql://postgres:postgres@localhost:${PORT}/quenori_collab`);

const shutdown = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
setInterval(() => {}, 1 << 30);
