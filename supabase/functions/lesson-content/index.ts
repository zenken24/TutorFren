// lesson-content: the Learn step of a lesson, shown one step at a time.
//   * steps:    the idea broken into small steps, each with a simple picture (counters, equation, fraction bar, pie, number line, place-value blocks,
//               vertical sum) - e.g. adding: take two numbers -> put them together -> count.
//   * examples: 2 worked examples, each also step by step.
// Generated ONCE per lesson + language from that lesson's textbook pages and cached in lesson_content
// (curriculum only, no personal data). Generating it also adds an easy "Try" problem, practice problems and a
// mastery-check problem for the lesson's concept to the items table; their ANSWERS stay on the server.
import { z } from "zod";
import { adminClient, body, HttpError, json, rateLimit, requireUser, serve } from "../_shared/http.ts";
import { studentInfo } from "../_shared/learner.ts";
import { findLesson } from "../_shared/textbook/books.ts";
import { ContentUnavailable, generateLesson, LESSON_VERSION } from "../_shared/lessonGen.ts";

const Body = z.strictObject({ lesson_id: z.string().max(40), language: z.enum(["bn", "en"]) });

serve("lesson-content", async (req, ctx) => {
  const admin = adminClient();
  const user = await requireUser(req, admin, ["student"]);
  ctx.setUser(user.id);
  const b = await body(req, Body);
  const found = findLesson(b.lesson_id); // lesson ids are unique across classes
  if (!found) throw new HttpError(404, "not_found");
  const { lesson } = found;

  const { data: cached } = await admin.from("lesson_content").select("content").eq("lesson_id", lesson.id).eq("language", b.language).maybeSingle();
  const old = cached?.content as Record<string, unknown> | undefined;
  if (old && Number(old.visual_v ?? 0) >= LESSON_VERSION) return json({ lesson_id: lesson.id, ...old });

  await rateLimit(admin, `lesson-content:${user.id}`, 30, 3600); // generation only (current saved lessons are free to read)
  if (!(await studentInfo(admin, user.id))) throw new HttpError(403, "account_inactive");
  try { return json({ lesson_id: lesson.id, ...(await generateLesson(admin, found, b.language)) }); }
  catch (e) {
    if (e instanceof ContentUnavailable && old) return json({ lesson_id: lesson.id, ...old }); // an older saved lesson beats an error
    if (e instanceof ContentUnavailable) throw new HttpError(503, "content_unavailable");
    throw e;
  }
});
