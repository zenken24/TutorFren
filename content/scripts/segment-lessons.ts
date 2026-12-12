// Splits each chapter of a textbook into lessons (title in English + Bangla, page range, slug) with Gemini.
// Input : content/generated/extract/g<N>/{en,bn}/pNNN.json (extract-pages.ts) and chapters.json (build_books.py chapters)
// Output: content/generated/extract/g<N>/lessons.json   { "<chapter>": [{ title_en, title_bn, slug, printed_from, printed_to }] }
// Textbook content is public curriculum, not personal data, so GEMINI_API_KEY_DEV is fine.
// Usage: deno run -A --config supabase/functions/deno.json --env-file=supabase/functions/.env content/scripts/segment-lessons.ts <grade>
import { generateJson } from "../../supabase/functions/_shared/llm.ts";

const grade = Number(Deno.args[0]);
if (![3, 4, 6].includes(grade)) { console.error("usage: segment-lessons.ts <3|4|6>"); Deno.exit(1); }
const dir = new URL(`../generated/extract/g${grade}/`, import.meta.url);
type Page = { pdf_page: number; printed_page: number; page_kind: string; headings: string[]; summary: string; items: { kind: string; number: number; label: string }[] };
type Chapter = { number: number; title_en: string; title_bn: string; pdf_from: number; pdf_to: number; printed_from: number; printed_to: number };
const info = JSON.parse(await Deno.readTextFile(new URL("chapters.json", dir)));
const chapters: Chapter[] = info.chapters;
async function pagesOf(lang: string): Promise<Map<number, Page>> {
  const m = new Map<number, Page>();
  for await (const e of Deno.readDir(new URL(`${lang}/`, dir))) if (/^p\d+\.json$/.test(e.name)) { const p = JSON.parse(await Deno.readTextFile(new URL(`${lang}/${e.name}`, dir))); m.set(p.pdf_page, p); }
  return m;
}
const en = await pagesOf("en"), bn = await pagesOf("bn");

const SCHEMA = {
  type: "object",
  properties: {
    lessons: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title_en: { type: "string" }, title_bn: { type: "string" }, slug: { type: "string" },
          printed_from: { type: "integer" }, printed_to: { type: "integer" },
        },
        required: ["title_en", "title_bn", "slug", "printed_from", "printed_to"],
      },
    },
  },
  required: ["lessons"],
};
const SYSTEM = `You split ONE chapter of a Bangladeshi primary mathematics textbook (Class ${grade}) into lessons for children.
You get the chapter's pages in order, each with its printed page number, the headings printed on it, a short summary, and the Bangla headings/summary of the same page.
Return the lessons in order:
- Each lesson teaches ONE skill or idea a child can learn in one sitting (usually 1-4 pages). Use 2-8 lessons for the chapter.
- printed_from/printed_to are printed page numbers from the input. The first lesson starts at the chapter's first page; the last ends at its last page; each next lesson starts on the page where the previous one ends or the page right after it (no gaps).
- Pages that only hold practice or review belong to the lesson they practise (the one before).
- title_en: 3-8 plain words that name the skill, e.g. "Adding three-digit numbers with carrying". Prefer a heading printed in the book when it fits.
- title_bn: the same title in natural Bangla for a child. Reuse the Bangla heading of the page when one matches; otherwise translate. Bangla script and Bangla digits only, no English letters.
- slug: 2-4 lowercase English words joined by hyphens, unique in the chapter (e.g. "add-three-digit").`;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextSlot = 0;
async function gate() { const at = Math.max(Date.now(), nextSlot); nextSlot = at + 4600; const w = at - Date.now(); if (w > 0) await wait(w); }

function valid(ls: { printed_from: number; printed_to: number }[], c: Chapter): boolean {
  if (!ls.length || ls.length > 12) return false;
  if (ls[0].printed_from !== c.printed_from || ls[ls.length - 1].printed_to !== c.printed_to) return false;
  for (let i = 0; i < ls.length; i++) {
    if (ls[i].printed_from > ls[i].printed_to) return false;
    if (i && (ls[i].printed_from < ls[i - 1].printed_to || ls[i].printed_from > ls[i - 1].printed_to + 1)) return false;
  }
  return true;
}

const out: Record<string, unknown[]> = {};
const outPath = new URL("lessons.json", dir);
try { Object.assign(out, JSON.parse(await Deno.readTextFile(outPath))); } catch { /* first run */ }
for (const c of chapters) {
  if (out[String(c.number)]) continue; // resumable
  const rows = [];
  for (let pdf = c.pdf_from; pdf <= c.pdf_to; pdf++) {
    const e = en.get(pdf), b = bn.get(pdf + (info.offset_bn - info.offset_en)); // same printed page in the Bangla book
    if (!e) continue;
    rows.push({
      printed_page: e.printed_page || pdf - info.offset_en, kind: e.page_kind, headings: e.headings, summary: (e.summary ?? "").slice(0, 260),
      practice: e.items.map((i) => `${i.kind} ${i.number || ""} ${i.label}`.trim()).slice(0, 6),
      bn_headings: b?.headings ?? [], bn_summary: (b?.summary ?? "").slice(0, 160),
    });
  }
  const input = JSON.stringify({ chapter: { number: c.number, title_en: c.title_en, title_bn: c.title_bn, printed_from: c.printed_from, printed_to: c.printed_to }, pages: rows });
  type Lesson = { title_en: string; title_bn: string; slug: string; printed_from: number; printed_to: number };
  let lessons: Lesson[] | null = null;
  for (let attempt = 0; attempt < 4 && !lessons; attempt++) {
    try {
      await gate();
      const r = await generateJson<{ lessons: Lesson[] }>(SCHEMA, SYSTEM, input, 2500);
      if (valid(r.lessons, c)) lessons = r.lessons; else console.error(`  chapter ${c.number}: invalid split, retrying`);
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      if (m.includes("429")) { console.error("  rate limited, waiting 65 s"); await wait(65_000); attempt--; } else await wait(1500);
    }
  }
  if (!lessons) { // fall back to one lesson = the whole chapter (flagged so it is reviewed)
    console.error(`  chapter ${c.number}: using ONE lesson (split failed)`);
    lessons = [{ title_en: c.title_en, title_bn: c.title_bn, slug: "whole-chapter", printed_from: c.printed_from, printed_to: c.printed_to }];
  }
  out[String(c.number)] = lessons;
  await Deno.writeTextFile(outPath, JSON.stringify(out, null, 1));
  console.log(`chapter ${c.number} ${c.title_en}: ${lessons.length} lessons`);
}
console.log(`wrote ${outPath.pathname}`);
