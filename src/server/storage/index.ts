import "server-only";
import { env } from "../env";

/** Object storage for uploaded media. Keys are generated server-side only. */
export interface StorageDriver {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

const KEY_PATTERN = /^[a-z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-z0-9]{2,5}$/;

export function assertSafeKey(key: string): string {
  if (!KEY_PATTERN.test(key) || key.length > 255) throw new Error("Invalid storage key");
  return key;
}

let driver: Promise<StorageDriver> | null = null;

export function storage(): Promise<StorageDriver> {
  if (!driver) {
    const config = env.storage();
    driver =
      config.driver === "local"
        ? import("./local").then((m) => m.createLocalStorage(config.dir))
        : import("./r2").then((m) => m.createR2Storage(config));
    // Don't cache a failed initialisation.
    driver.catch(() => {
      driver = null;
    });
  }
  return driver;
}
