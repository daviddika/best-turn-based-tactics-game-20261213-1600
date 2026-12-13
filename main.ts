// Thornbanner: Ashes of the Vale — entry packager.
// Copies game/ and screenshots/ beside this file into the output
// directory and writes dossier.json via the vendored make.fun builder.
// Node 22 standard library only; deterministic (no clocks, no randomness).
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
function copyTree(name: string) {
  const src = join(here, name);
  mkdirSync(join(outputDir, name), { recursive: true });
  if (existsSync(src)) cpSync(src, join(outputDir, name), { recursive: true, force: true });
}
function main() {
  mkdirSync(outputDir, { recursive: true });
  copyTree("game");
  copyTree("screenshots");
  writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));
}
try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error("DossierError: " + err.message);
    process.exitCode = 1;
  } else throw err;
}
