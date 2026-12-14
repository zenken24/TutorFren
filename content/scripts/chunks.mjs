// Lesson-boundary (variable-size) chunking, shared by build-seed.mjs, contextualize.mjs and the retrieval eval.
// Consecutive verified pages of one lesson form one chunk; a long lesson is split at a page boundary.
// Pages outside any lesson (unit openers, chapter-end sets) stay one page per chunk.
import { readFileSync } from "node:fs";
const root = new URL("../../", import.meta.url);
export const MAX_CHARS = 900;
export const BOOKS = [
  { grade: 5, index: "content/textbook/index.json", pages: "content/textbook/pages.en.json", chunkKey: (p) => `chunk-en-${p.pdf_page}`, items: true },
  ...[3, 4, 6].map((g) => ({ grade: g, index: `content/textbook/g${g}/index.json`, pages: `content/textbook/g${g}/pages.en.json`, chunkKey: (p) => `chunk-g${g}-en-${p.pdf_page}`, items: false })),
];
export const loadBook = (cfg) => ({
  ix: JSON.parse(readFileSync(new URL(cfg.index, root), "utf8")),
  pages: JSON.parse(readFileSync(new URL(cfg.pages, root), "utf8")).pages,
});
const pageText = (p) => [p.summary, p.worked_example ? `Worked example: ${p.worked_example}` : ""].filter(Boolean).join(" ");

export function chunkBook(cfg, { ix, pages }) {
  const lessons = new Map(ix.chapters.flatMap((c) => c.lessons).map((l) => [l.id, l]));
  const chunks = [];
  let open = null;
  for (const p of pages) {
    if (!p.printed_page || !p.summary_verified) continue;
    const text = pageText(p);
    if (open && p.lesson_id && open.lesson_id === p.lesson_id && open.text.length + text.length <= MAX_CHARS) {
      open.text += ` ${text}`;
      open.pdf_pages.push(p.pdf_page);
      continue;
    }
    const lesson = p.lesson_id ? lessons.get(p.lesson_id) : null;
    open = {
      key: cfg.chunkKey(p), grade: cfg.grade, chapter: p.chapter, lesson_id: p.lesson_id ?? null, concept_id: p.concept_id ?? null,
      topic: lesson?.title_en ?? p.kind, kind: p.kind === "lesson" ? "explanation" : "exercise",
      page_ref: p.printed_page, pdf_page: p.pdf_page, pdf_pages: [p.pdf_page], text, content: "",
    };
    chunks.push(open);
  }
  for (const c of chunks) c.content = c.lesson_id ? `${c.topic}. ${c.text}` : c.text;
  return chunks;
}
