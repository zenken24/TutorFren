// Reads the table-of-contents page(s) of a textbook with Gemini vision -> content/generated/extract/g<N>/toc.<lang>.json
// Chapter numbers, titles and START pages come from here (the per-page chapter flags are unreliable).
// Usage: deno run -A --config supabase/functions/deno.json --env-file=supabase/functions/.env content/scripts/extract-toc.ts <grade> <bn|en>
import { readImageJson } from "../../supabase/functions/_shared/llm.ts";
const [g, lang] = Deno.args;
const grade = Number(g);
if (![3, 4, 6].includes(grade) || !["bn", "en"].includes(lang)) { console.error("usage: extract-toc.ts <3|4|6> <bn|en>"); Deno.exit(1); }
const base = new URL(`../generated/`, import.meta.url);
const exDir = new URL(`extract/g${grade}/${lang}/`, base);
const pagesDir = new URL(`pages/g${grade}/${lang}/`, base);
const tocPages: number[] = [];
for await (const e of Deno.readDir(exDir)) {
  if (!/^p\d+\.json$/.test(e.name)) continue;
  const p = JSON.parse(await Deno.readTextFile(new URL(e.name, exDir)));
  if (p.page_kind === "contents") tocPages.push(p.pdf_page);
}
tocPages.sort((a, b) => a - b);
const SCHEMA = { type: "object", properties: { chapters: { type: "array", items: { type: "object", properties: {
  number: { type: "integer" }, title: { type: "string" }, page: { type: "integer", description: "printed start page, Western digits" } }, required: ["number", "title", "page"] } } }, required: ["chapters"] };
const SYSTEM = `This is a table-of-contents page of a Bangladeshi primary mathematics textbook (${lang === "bn" ? "Bangla" : "English"}). List every CHAPTER row: its number (Western digits), its title exactly as printed (same language), and its start page (Western digits). Skip headings, sub-sections and non-chapter rows. If the page has no chapter rows return an empty list.`;
const all: { number: number; title: string; page: number }[] = [];
for (const p of tocPages) {
  const bytes = await Deno.readFile(new URL(`p${String(p).padStart(3, "0")}.webp`, pagesDir));
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  for (let a = 0; a < 5; a++) {
    try { all.push(...(await readImageJson<{ chapters: typeof all }>(btoa(bin), "image/webp", SYSTEM, "List the chapters.", SCHEMA, 3000)).chapters); break; }
    catch (e) { if (String(e).includes("429")) await new Promise((r) => setTimeout(r, 65_000)); else await new Promise((r) => setTimeout(r, 2000)); }
  }
}
await Deno.writeTextFile(new URL(`extract/g${grade}/toc.${lang}.json`, base), JSON.stringify({ toc_pdf_pages: tocPages, chapters: all }, null, 1));
console.log(`g${grade} ${lang}: TOC pages ${tocPages.join(",")} -> ${all.length} chapters`);
