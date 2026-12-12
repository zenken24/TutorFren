// Copies the generated textbook indexes to the places that bundle them (Edge Functions + mobile app).
// Class 5:      content/textbook/index.json            -> index.json / textbook-index.json
// Other classes: content/textbook/g{N}/index.json       -> index.g{N}.json / textbook-index.g{N}.json
// The files under content/textbook are the source of truth. `--check` exits 1 when a copy is stale.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const books = [
  { src: "content/textbook/index.json", targets: ["supabase/functions/_shared/textbook/index.json", "apps/mobile/src/content/textbook-index.json"] },
  ...[3, 4, 6].map((g) => ({ src: `content/textbook/g${g}/index.json`, targets: [`supabase/functions/_shared/textbook/index.g${g}.json`, `apps/mobile/src/content/textbook-index.g${g}.json`] })),
];
let stale = false;
for (const { src: srcPath, targets } of books) {
  const full = join(root, srcPath);
  if (!existsSync(full)) { console.error("missing source: " + srcPath); stale = true; continue; }
  const src = JSON.stringify(JSON.parse(readFileSync(full, "utf8")));
  for (const t of targets) {
    const p = join(root, t);
    if (process.argv.includes("--check")) {
      if (!existsSync(p) || readFileSync(p, "utf8") !== src) { console.error("stale: " + t); stale = true; }
    } else { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, src); console.log("wrote " + t); }
  }
}
if (stale) process.exit(1);
