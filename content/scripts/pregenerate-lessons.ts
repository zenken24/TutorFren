// Writes the Learn step (with pictures in every step) for EVERY lesson of every class, in both languages, ahead of time,
// so no child waits for a lesson to be made. Safe to stop and run again: lessons that are already current are skipped.
// Textbook content is not personal data. Run: npm run content:lessons   (optional: -- --grade 5 --limit 20 --workers 4)
import { createClient } from "@supabase/supabase-js";
import { generateLesson, LESSON_VERSION } from "../../supabase/functions/_shared/lessonGen.ts";
import { lessonsOf, SUPPORTED_GRADES, bookFor, findLesson } from "../../supabase/functions/_shared/textbook/books.ts";

const arg = (k: string) => { const i = Deno.args.indexOf(`--${k}`); return i >= 0 ? Deno.args[i + 1] : undefined; };
const only = arg("grade") ? [Number(arg("grade"))] : SUPPORTED_GRADES;
const limit = Number(arg("limit") ?? Infinity);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const { data: saved } = await sb.from("lesson_content").select("lesson_id,language,content");
const current = new Set((saved ?? []).filter((r) => Number((r.content as { visual_v?: number }).visual_v ?? 0) >= LESSON_VERSION).map((r) => `${r.lesson_id}:${r.language}`));

// every lesson that still needs writing, then a few workers take them in turn (a lesson takes ~30-60 s, so one at a time is slow)
const todo = only.flatMap((g) => lessonsOf(bookFor(g)).flatMap((l) => (["en", "bn"] as const).map((lang) => ({ id: l.id, lang }))))
  .filter((t) => !current.has(`${t.id}:${t.lang}`)).slice(0, limit);
const workers = Number(arg("workers") ?? 4);
let done = 0, failed = 0, next = 0;
console.log(`${todo.length} to write, ${workers} at a time`);
await Promise.all(Array.from({ length: workers }, async () => {
  while (next < todo.length) {
    const t = todo[next++];
    try { await generateLesson(sb, findLesson(t.id)!, t.lang); done++; console.log(`ok   ${t.id} ${t.lang}  (${done + failed}/${todo.length})`); }
    catch { failed++; console.log(`FAIL ${t.id} ${t.lang}`); }
    await new Promise((r) => setTimeout(r, 1500));
  }
}));
console.log(`written ${done}, failed ${failed}, already current ${current.size}`);
