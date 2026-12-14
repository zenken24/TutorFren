// Teach-it-back: judge a child's explanation against the concept rubric (meaning, not vocabulary).
import { z } from "zod";
import { adminClient, body, HttpError, json, rateLimit, requireUser, serve } from "../_shared/http.ts";
import { generateJson, SAFE_REPLY } from "../_shared/llm.ts";
import { userRef } from "../_shared/log.ts";
import { redact } from "../_shared/redact.ts";
import { applyEvidence, studentInfo } from "../_shared/learner.ts";
import { decideNextAction, type Verdict } from "../_shared/mastery.ts";
import { policy, SCHEMA } from "../_shared/judge.ts";
import rubricsRaw from "../_shared/rubrics.json" with { type: "json" };

const rubrics = rubricsRaw as Record<string, unknown>;
const Body = z.strictObject({ concept_id: z.string().max(80), text: z.string().trim().min(1).max(1500), language: z.enum(["bn", "en"]), is_follow_up: z.boolean().optional() });
serve("explanation-check", async (req, ctx) => {
  const admin = adminClient();
  const user = await requireUser(req, admin, ["student"]);
  ctx.setUser(user.id);
  await rateLimit(admin, `explain:${user.id}`, 40, 3600);
  const b = await body(req, Body);
  const st = await studentInfo(admin, user.id);
  if (!st) throw new HttpError(403, "account_inactive");
  const { data: concept } = await admin.from("concepts").select("id,title_en,title_bn,prerequisite_concept_id").eq("id", b.concept_id).maybeSingle();
  if (!concept) throw new HttpError(404, "unknown_concept");
  const text = redact(b.text);
  let rubric = rubrics[concept.id];
  if (!rubric) { // no teacher rubric yet: fall back to the approved curriculum summaries for this concept
    const { data: chunks } = await admin.from("curriculum_chunks").select("content").eq("concept_id", concept.id).eq("approved", true).limit(4);
    rubric = { concept_id: concept.id, title: { en: concept.title_en, bn: concept.title_bn }, key_ideas_from_textbook: (chunks ?? []).map((c) => c.content) };
  }
  type Out = { verdict: Verdict; matched_key_ideas: string[]; misconception_id?: string | null; follow_up_question?: string | null; feedback_for_child: string };
  let out: Out;
  let degraded = false;
  try {
    out = await generateJson<Out>(SCHEMA, `${policy(st.grade)}\n\nRUBRIC (JSON):\n${JSON.stringify(rubric)}`,
      JSON.stringify({ learner_ref: await userRef(user.id), grade: st.grade, reply_language: b.language, may_ask_follow_up: !b.is_follow_up, child_explanation: text }), 500);
    if (b.is_follow_up && out.verdict === "unsure") out.follow_up_question = null; // only one follow-up
  } catch {
    degraded = true;
    const fu = (rubric as { follow_up_questions?: { en: string; bn: string }[] }).follow_up_questions?.[0];
    out = { verdict: "unsure", matched_key_ideas: [], misconception_id: null, follow_up_question: b.is_follow_up ? null : fu?.[b.language] ?? null,
      feedback_for_child: b.language === "bn" ? "ধন্যবাদ! আমি এখন ঠিক নিশ্চিত নই। তোমার শিক্ষককে জিজ্ঞেস করতে পারো, অথবা আরেকবার বলো।" : "Thank you! I'm not sure right now. You can ask your teacher, or tell me once more." };
  }
  if (!out.feedback_for_child) out.feedback_for_child = SAFE_REPLY[b.language];
  await admin.from("explanations").insert({ student_id: user.id, concept_id: concept.id, text, verdict: out });
  const m = await applyEvidence(admin, user.id, concept.id, { kind: "explanation", verdict: out.verdict, misconception_id: out.misconception_id }, "teach_back");
  return json({ ...out, degraded, next: decideNextAction(m) });
});
