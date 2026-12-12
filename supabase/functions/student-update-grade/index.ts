// Guardian changes the class (grade) of a child. The child's lessons, practice and questions switch to that
// class's textbook; progress already recorded for another class is kept and comes back if the class is changed back.
// Risky action: primary guardian + a real sign-in within the last 5 minutes (server-checked).
import { z } from "zod";
import { adminClient, audit, body, HttpError, json, rateLimit, requireGuardianOf, requireRecentAuth, requireUser, serve } from "../_shared/http.ts";
import { SUPPORTED_GRADES } from "../_shared/textbook/books.ts";
const Body = z.strictObject({ student_id: z.uuid(), grade: z.number().int() });
serve("student-update-grade", async (req, ctx) => {
  const admin = adminClient();
  const user = await requireUser(req, admin, ["guardian"]);
  ctx.setUser(user.id);
  requireRecentAuth(user.token);
  await rateLimit(admin, `grade:${user.id}`, 20, 3600);
  const b = await body(req, Body);
  if (!SUPPORTED_GRADES.includes(b.grade)) throw new HttpError(400, "invalid_request");
  await requireGuardianOf(admin, user.id, b.student_id, { primary: true, allowPending: true });
  const { error } = await admin.from("students").update({ grade: b.grade }).eq("id", b.student_id);
  if (error) throw new HttpError(500, "internal");
  await audit(admin, user.id, "student_grade_changed", b.student_id);
  return json({ ok: true, grade: b.grade });
});
