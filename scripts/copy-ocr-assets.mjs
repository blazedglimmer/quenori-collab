// Copies the tesseract.js worker, its WebAssembly core and the English model into
// public/ocr, so screenshot OCR runs entirely from our own origin: no third-party
// CDN at runtime, and a CSP that only allows 'self'.
// Runs on postinstall and before builds; safe to run repeatedly.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
const out = join(root, "public", "ocr");

function packageDir(name, from = require) {
  return dirname(from.resolve(`${name}/package.json`));
}

const tesseractDir = packageDir("tesseract.js");
const coreDir = packageDir("tesseract.js-core", createRequire(join(tesseractDir, "package.json")));
const engDir = packageDir("@tesseract.js-data/eng");

// LSTM-only cores (the default engine). The worker picks one at runtime based on
// WebAssembly SIMD support; each embeds its .wasm, so only one file is downloaded.
const files = [
  [join(tesseractDir, "dist", "worker.min.js"), "worker.min.js"],
  [join(coreDir, "tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  [join(coreDir, "tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [join(coreDir, "tesseract-core-relaxedsimd-lstm.wasm.js"), "tesseract-core-relaxedsimd-lstm.wasm.js"],
  [join(engDir, "4.0.0_best_int", "eng.traineddata.gz"), "eng.traineddata.gz"],
];

mkdirSync(out, { recursive: true });
let copied = 0;
for (const [from, name] of files) {
  if (!existsSync(from)) {
    console.error(`[ocr] missing ${from}; run npm install`);
    process.exit(1);
  }
  const to = join(out, name);
  if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
  copyFileSync(from, to);
  copied += 1;
}
console.log(`[ocr] assets ready in public/ocr (${copied} updated)`);
