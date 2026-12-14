// Contextual Retrieval (Anthropic's method): for each chunk, a model that sees the whole chapter writes a short
// context sentence. It is embedded with the chunk (never shown to children) and stored in contexts.json.
// Textbook text only (public, no personal data), so the dev key is fine. Resumable: finished chunks are skipped.
//   deno run --config supabase/functions/deno.json --allow-read --allow-write --allow-env --allow-net --env-file=supabase/functions/.env content/scripts/contextualize.ts
import { generateJson } from "../../supabase/functions/_shared/llm.ts";
import { BOOKS, chunkBook, loadBook } from "./chunks.mjs";

const OUT = new URL("../textbook/contexts.json", import.meta.url);
const done: Record<string, string> = await Deno.readTextFile(OUT).then(JSON.parse).catch(() => ({}));
const SCHEMA = {
  type: "object",
  properties: { contexts: { type: "array", items: { type: "object", properties: { key: { type: "string" }, context: { type: "string" } }, required: ["key", "context"] } } },
  required: ["contexts"],
};
const SYSTEM = `You prepare textbook passages for search. You get one chapter of a school maths textbook as a list of chunks.
For each requested key, write one or two sentences (max 50 words) that situate that chunk within the chapter:
the chapter topic, what the chunk teaches, what it builds on, and words a child might use to ask about it.
Use only facts from the chapter given. Do not repeat the chunk text.`;

for (const cfg of BOOKS) {
  const book = loadBook(cfg);
  const chunks = chunkBook(cfg, book);
  for (const ch of book.ix.chapters) {
    const mine = chunks.filter((c) => c.chapter === ch.number);
    const todo = mine.filter((c) => !done[c.key]).map((c) => c.key);
    if (!todo.length) continue;
    try {
      const out = await generateJson<{ contexts: { key: string; context: string }[] }>(SCHEMA, SYSTEM, JSON.stringify({
        grade: cfg.grade, chapter_title: ch.title_en, lessons: ch.lessons.map((l: { title_en: string }) => l.title_en),
        chunks: mine.map((c) => ({ key: c.key, text: c.content })), requested_keys: todo,
      }), 8000);
      for (const { key, context } of out.contexts) if (todo.includes(key)) done[key] = context.trim();
      await Deno.writeTextFile(OUT, JSON.stringify(done, null, 1) + "\n");
      console.log(`class ${cfg.grade} chapter ${ch.number}: ${todo.filter((k) => done[k]).length}/${todo.length}`);
    } catch (e) {
      console.log(`class ${cfg.grade} chapter ${ch.number}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 5000)); // free-tier rate limit
  }
}
const all = BOOKS.flatMap((cfg) => chunkBook(cfg, loadBook(cfg)));
console.log(`contexts: ${all.filter((c) => done[c.key]).length}/${all.length}`);
