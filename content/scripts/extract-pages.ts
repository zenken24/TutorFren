// Reads rendered textbook pages with Gemini vision and writes ONE structured JSON per page:
//   printed page number, chapter/section headings, a short summary, and the numbered exercise items with their questions.
// build-books.py turns these into content/textbook/g{N}/index.json (and the Class 5 pattern: chapters -> lessons -> blocks -> questions).
// The textbook is public curriculum, not personal data, so GEMINI_API_KEY_DEV is fine (never real children's data).
//
// Resumable: pages that already have an output file are skipped. Failed pages are listed at the end; re-run to retry them.
// Usage: deno run -A --config supabase/functions/deno.json --env-file=supabase/functions/.env \
//          content/scripts/extract-pages.ts <grade> <bn|en> [fromPdfPage] [toPdfPage] [--concurrency=4]
import { readImageJson } from "../../supabase/functions/_shared/llm.ts";

const args = Deno.args.filter((a) => !a.startsWith("--"));
const conc = Number(Deno.args.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ?? 4);
const [gradeArg, lang, fromArg, toArg] = args;
const grade = Number(gradeArg);
if (![3, 4, 5, 6].includes(grade) || !["bn", "en"].includes(lang)) { console.error("usage: extract-pages.ts <3|4|5|6> <bn|en> [from] [to]"); Deno.exit(1); }

const root = new URL("../../", import.meta.url);
const pagesDir = new URL(grade === 5 ? `content/generated/pages/${lang}/` : `content/generated/pages/g${grade}/${lang}/`, root);
const outDir = new URL(`content/generated/extract/g${grade}/${lang}/`, root);
await Deno.mkdir(outDir, { recursive: true });
const all: number[] = [];
for await (const e of Deno.readDir(pagesDir)) { const m = /^p(\d+)\.webp$/.exec(e.name); if (m) all.push(Number(m[1])); }
all.sort((a, b) => a - b);
const from = Number(fromArg ?? all[0]), to = Number(toArg ?? all[all.length - 1]);
const todo = all.filter((p) => p >= from && p <= to);

const ITEM_KINDS = ["exercise", "let_us_do", "task", "let_us_try", "activity", "example"];
const SCHEMA = {
  type: "object",
  properties: {
    printed_page: { type: "integer", description: "page number printed on the page, Western digits; 0 if none" },
    page_kind: { type: "string", enum: ["cover", "front_matter", "contents", "chapter_opener", "lesson", "review", "back_cover", "blank"] },
    chapter_number: { type: "integer", description: "ONLY when a new chapter's title starts on this page: its number, else 0" },
    chapter_title: { type: "string", description: "the chapter title exactly as printed, else empty" },
    headings: { type: "array", items: { type: "string" }, description: "section / topic headings printed on the page, in order, exactly as printed" },
    summary: { type: "string", description: "3-5 plain sentences: what this page teaches: the key rule, definition or method, in the page's own language. Empty for covers/blank pages." },
    worked_example: { type: "string", description: "one worked example shown on the page, with its actual numbers and steps, in the page's language; empty if none" },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ITEM_KINDS },
          number: { type: "integer", description: "the item's printed number, 0 if none" },
          label: { type: "string", description: "the printed label such as 'Exercise 2' or 'Let us do' or 'Let us add', empty if none" },
          questions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                number: { type: "integer", description: "question number inside the item, 1 if the item is one single question" },
                text: { type: "string" },
                sub_items: { type: "array", items: { type: "object", properties: { label: { type: "string" }, text: { type: "string" } }, required: ["label", "text"] } },
              },
              required: ["number", "text", "sub_items"],
            },
          },
        },
        required: ["kind", "number", "label", "questions"],
      },
    },
  },
  required: ["printed_page", "page_kind", "chapter_number", "chapter_title", "headings", "summary", "worked_example", "items"],
};

const SYSTEM = `You read one page of a Bangladeshi primary mathematics textbook (NCTB, Class ${grade}, ${lang === "bn" ? "Bangla" : "English"} version) and return structured data.
Rules:
- Copy text exactly as printed in the page's own language and digits; do not translate. Write fractions as a/b and mixed numbers as "w a/b"; write boxes/blanks as "___". Do NOT solve anything.
- printed_page: the page number printed at the bottom/top of the page, converted to Western digits (0 if none, e.g. covers).
- chapter_number/chapter_title: only when a NEW chapter's title/opener is on this page.
- items: the numbered practice items the child is asked to DO. Items are numbered badges/icons with a short instruction (for example "1  Let us add", "Exercise 3", "Let us do", "Task"). Each item lists its questions, numbered (1) (2) ... or (a) (b) ...; sub-parts of one question go in sub_items.
  Use kind: exercise = numbered exercise items; let_us_do = a "Let us do / নিজে করি" practice set; task = a "Task / কাজ" item; let_us_try = a "Let us try / চেষ্টা করি" set; activity = a hands-on activity; example = a worked example shown for teaching (list its text as one question).
  Do not list teaching text as questions. If the page has no practice items, items is [].
- Ignore page decoration, running headers/footers and watermarks such as "2026".
- summary: what the page teaches (rule, definition or method), in the page's language, 3-5 plain sentences. worked_example: one example from the page with its real numbers and steps.`;

// Free tier allows 15 requests/minute per model: space requests out globally (all workers share one gate).
const INTERVAL_MS = Number(Deno.env.get("EXTRACT_INTERVAL_MS") ?? 4600);
let nextSlot = 0;
async function gate() { const at = Math.max(Date.now(), nextSlot); nextSlot = at + INTERVAL_MS; const wait = at - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); }
let rateWaits = 0; // consecutive 429 waits: a real daily cap never clears, so stop after a few

async function one(p: number): Promise<boolean> {
  const name = `p${String(p).padStart(3, "0")}`;
  const outPath = new URL(`${name}.json`, outDir);
  try { await Deno.stat(outPath); return true; } catch { /* not done yet */ }
  const bytes = await Deno.readFile(new URL(`${name}.webp`, pagesDir));
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await gate();
      const out = await readImageJson<Record<string, unknown>>(b64, "image/webp", SYSTEM, `Extract this page (PDF page ${p}).`, SCHEMA, 6000);
      await Deno.writeTextFile(outPath, JSON.stringify({ pdf_page: p, ...out }));
      rateWaits = 0;
      return true;
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      if (msg.includes("llm_error_429")) {
        if (++rateWaits > Number(Deno.env.get("EXTRACT_MAX_429") ?? 4)) { console.error(`  ${name}: quota still exhausted after waiting - stopping`); throw e; }
        console.error(`  ${name}: rate limited, waiting 65 s`);
        await new Promise((r) => setTimeout(r, 65_000));
        attempt--; continue;
      }
      console.error(`  ${name}: attempt ${attempt + 1} failed: ${msg.slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  return false;
}

const failed: number[] = [];
let done = 0, quota = false;
const queue = [...todo];
async function worker() {
  while (queue.length && !quota) {
    const p = queue.shift()!;
    try {
      if (!(await one(p))) failed.push(p);
    } catch { quota = true; failed.push(p); break; }
    if (++done % 10 === 0) console.log(`g${grade} ${lang}: ${done}/${todo.length}`);
  }
}
await Promise.all(Array.from({ length: conc }, worker));
console.log(`g${grade} ${lang}: ${done}/${todo.length} processed${failed.length ? `; FAILED/unprocessed: ${failed.sort((a, b) => a - b).join(",")}` : ""}${quota ? " (quota reached: re-run later)" : ""}`);
