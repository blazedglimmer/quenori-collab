import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeKey, type StorageDriver } from "./index";

/**
 * Development storage on the local filesystem. Not for production: serverless
 * filesystems are ephemeral. The directory is outside /public, so files are only
 * reachable through the authorising media route.
 */
export function createLocalStorage(dir: string): StorageDriver {
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), dir);

  function resolve(key: string): string {
    const full = path.resolve(root, assertSafeKey(key));
    if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }

  return {
    async put(key, body) {
      const file = resolve(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(resolve(key)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async delete(key) {
      await rm(resolve(key), { force: true });
    },
  };
}
