// lesson-complete: the app reports that a child finished a lesson. The server only believes it if the child really
// answered questions of that lesson's concept (at least 4 attempts: Try + Practice + Show what you know).
import { z } from "zod";
import { adminClient, body, HttpError, json, rateLimit, requireUser, serve } from "../_shared/http.ts";
import { findLesson } from "../_shared/textbook/books.ts";
import { studentInfo } from "../_shared/learner.ts";

const Body = z.strictObject({ lesson_id: z.string().max(40) });
const MIN_ATTEMPTS = 4;
serve("lesson-complete", async (req, ctx) => {
  const admin = adminClient();
  const user = await requireUser(req, admin, ["student"]);
  ctx.setUser(user.id);
  await rateLimit(admin, `lesson-complete:${user.id}`, 60, 3600);
  const b = await body(req, Body);
  const found = findLesson(b.lesson_id);
  if (!found) throw new HttpError(404, "not_found");
  if (!(await studentInfo(admin, user.id))) throw new HttpError(403, "account_inactive");
  const { count } = await admin.from("attempts").select("id", { count: "exact", head: true }).eq("student_id", user.id).eq("concept_id", found.lesson.concept_id);
  if ((count ?? 0) < MIN_ATTEMPTS) throw new HttpError(409, "not_finished");
  const { error } = await admin.from("lesson_progress").upsert({ student_id: user.id, lesson_id: found.lesson.id }, { onConflict: "student_id,lesson_id", ignoreDuplicates: true });
  if (error) throw new HttpError(500, "internal");
  return json({ completed: true });
});
