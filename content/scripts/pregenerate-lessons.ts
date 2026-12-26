// Writes the Learn step (with pictures in every step) for EVERY lesson of every class, in both languages, ahead of time,
// so no child waits for a lesson to be made. Safe to stop and run again: lessons that are already current are skipped.
// Textbook content is not personal data. Run: npm run content:lessons   (optional: -- --grade 5 --limit 20)
import { createClient } from "@supabase/supabase-js";
import { generateLesson, LESSON_VERSION } from "../../supabase/functions/_shared/lessonGen.ts";
import { lessonsOf, SUPPORTED_GRADES, bookFor, findLesson } from "../../supabase/functions/_shared/textbook/books.ts";

const arg = (k: string) => { const i = Deno.args.indexOf(`--${k}`); return i >= 0 ? Deno.args[i + 1] : undefined; };
const only = arg("grade") ? [Number(arg("grade"))] : SUPPORTED_GRADES;
const limit = Number(arg("limit") ?? Infinity);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const { data: saved } = await sb.from("lesson_content").select("lesson_id,language,content");
const current = new Set((saved ?? []).filter((r) => Number((r.content as { visual_v?: number }).visual_v ?? 0) >= LESSON_VERSION).map((r) => `${r.lesson_id}:${r.language}`));

let done = 0, failed = 0;
for (const g of only) for (const l of lessonsOf(bookFor(g))) for (const lang of ["en", "bn"] as const) {
  if (done >= limit) break;
  if (current.has(`${l.id}:${lang}`)) continue;
  try { await generateLesson(sb, findLesson(l.id)!, lang); done++; console.log(`ok   ${l.id} ${lang}`); }
  catch { failed++; console.log(`FAIL ${l.id} ${lang}`); }
  await new Promise((r) => setTimeout(r, 6000)); // stay inside the free-tier rate limit
}
console.log(`written ${done}, failed ${failed}, already current ${current.size}`);
