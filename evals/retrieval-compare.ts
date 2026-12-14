// Before/after retrieval eval, in memory (no database). Class 5, synthetic queries from retrieval.jsonl.
// page = one chunk per page (old) · lesson = lesson-boundary chunks · contextual = lesson chunks + context
//   deno run --config supabase/functions/deno.json --allow-read --allow-write --allow-env --allow-net --env-file=supabase/functions/.env evals/retrieval-compare.ts
import { embed } from "../supabase/functions/_shared/llm.ts";
import { BOOKS, chunkBook, loadBook } from "../content/scripts/chunks.mjs";

type Doc = { lesson_id: string | null; text: string };
const cfg = BOOKS.find((b) => b.grade === 5)!;
const book = loadBook(cfg);
const contexts = JSON.parse(await Deno.readTextFile(new URL("../content/textbook/contexts.json", import.meta.url)));
const lessonTitle = new Map(book.ix.chapters.flatMap((c: { lessons: { id: string; title_en: string }[] }) => c.lessons).map((l: { id: string; title_en: string }) => [l.id, l.title_en] as const));
const lessonChunks = chunkBook(cfg, book);
const variants: Record<string, Doc[]> = {
  page: book.pages.filter((p: Record<string, unknown>) => p.printed_page && p.summary_verified).map((p: Record<string, string>) => {
    const t = lessonTitle.get(p.lesson_id);
    return { lesson_id: p.lesson_id ?? null, text: [`${t ?? p.kind}`, t ? `${t}.` : "", p.summary, p.worked_example ? `Worked example: ${p.worked_example}` : ""].filter(Boolean).join("\n") };
  }),
  lesson: lessonChunks.map((c) => ({ lesson_id: c.lesson_id, text: `${c.topic}\n${c.content}` })),
  contextual: lessonChunks.map((c) => ({ lesson_id: c.lesson_id, text: [contexts[c.key], c.topic, c.content].join("\n") })),
};
const pause = () => new Promise((r) => setTimeout(r, 14_000)); // free-tier rate limit (100 texts a minute)
async function embedAll(texts: string[], type: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY") {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 20) {
    out.push(...await embed(texts.slice(i, i + 20), type));
    await pause();
  }
  return out;
}
const queries = (await Deno.readTextFile(new URL("retrieval.jsonl", import.meta.url))).trim().split("\n").map((l) => JSON.parse(l));
const qv = await embedAll(queries.map((q) => q.query), "RETRIEVAL_QUERY");
const results: Record<string, unknown> = {};
for (const [name, docs] of Object.entries(variants)) {
  const dv = await embedAll(docs.map((d) => d.text), "RETRIEVAL_DOCUMENT");
  let hit1 = 0, hit4 = 0, mrr = 0;
  queries.forEach((q, i) => {
    const ranked = dv.map((v, j) => ({ j, s: v.reduce((a, x, k) => a + x * qv[i][k], 0) })).sort((a, b) => b.s - a.s).slice(0, 4);
    const rank = ranked.findIndex((r) => docs[r.j].lesson_id === q.expected_lesson_id);
    if (rank === 0) hit1++;
    if (rank >= 0) { hit4++; mrr += 1 / (rank + 1); }
  });
  results[name] = { chunks: docs.length, "recall@1": +(hit1 / queries.length).toFixed(3), "recall@4": +(hit4 / queries.length).toFixed(3), "mrr@4": +(mrr / queries.length).toFixed(3) };
}
console.log(queries.length, "queries", results);
await Deno.writeTextFile(new URL("retrieval-results.json", import.meta.url), JSON.stringify({ queries: queries.length, grade: 5, results }, null, 2) + "\n");
