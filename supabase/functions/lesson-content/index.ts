// lesson-content: the Learn step of a lesson, shown one step at a time.
//   * steps:    the idea broken into small steps, each with a simple picture (counters, equation, fraction bar, pie, number line, place-value blocks,
//               vertical sum) - e.g. adding: take two numbers -> put them together -> count.
//   * examples: 2 worked examples, each also step by step.
// Generated ONCE per lesson + language from that lesson's textbook pages and cached in lesson_content
// (curriculum only, no personal data). Generating it also adds an easy "Try" problem, practice problems and a
// mastery-check problem for the lesson's concept to the items table; their ANSWERS stay on the server.
import { z } from "zod";
import { adminClient, body, HttpError, json, rateLimit, requireUser, serve } from "../_shared/http.ts";
import { generateJson } from "../_shared/llm.ts";
import { studentInfo } from "../_shared/learner.ts";
import { inLanguage, languageRule } from "../_shared/language.ts";
import { findLesson } from "../_shared/textbook/books.ts";

const Body = z.strictObject({ lesson_id: z.string().max(40), language: z.enum(["bn", "en"]) });

const VISUAL = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["counters", "equation", "fraction", "pie", "numberline", "place", "column", "none"] },
    item: { type: "string", enum: ["ball", "mango", "apple", "banana", "star", "flower", "coin", "pencil", "balloon", "candy"], description: "counters: the real thing drawn for each count (match the story)" },
    crossed: { type: "integer", description: "counters: how many things of the FIRST group are crossed out (taking away)" },
    groups: { type: "array", items: { type: "integer" }, description: "counters: size of each group (each 0-20)" },
    op: { type: "string", enum: ["+", "-", "×", "÷", ""], description: "counters: how the groups are combined" },
    result: { type: "string", description: "counters/equation: the result to show" },
    numerator: { type: "integer" }, denominator: { type: "integer" },
    start: { type: "integer", description: "numberline: the number to start at (0-1000)" },
    jumps: { type: "array", items: { type: "integer" }, description: "numberline: up to 5 jumps, positive to go right (add), negative to go left (subtract)" },
    value: { type: "integer", description: "place: a whole number 0-9999 drawn as thousands, hundreds, tens and ones blocks" },
    lines: { type: "array", items: { type: "string" }, description: "equation: 1-3 short lines; column: the rows of a vertical sum, last row is the answer" },
  },
  required: ["type"],
};
const STEP = { type: "object", properties: { title: { type: "string" }, text: { type: "string" }, visual: VISUAL }, required: ["title", "text", "visual"] };
const PROBLEM = { type: "object", properties: { prompt: { type: "string" }, answer: { type: "string" }, hints: { type: "array", items: { type: "string" } } }, required: ["prompt", "answer", "hints"] };
const SCHEMA = {
  type: "object",
  properties: {
    intro: { type: "string" },
    steps: { type: "array", items: STEP },
    examples: { type: "array", items: { type: "object", properties: { problem: { type: "string" }, steps: { type: "array", items: STEP }, answer: { type: "string" } }, required: ["problem", "steps", "answer"] } },
    easy_problem: PROBLEM,
    practice: { type: "array", items: { ...PROBLEM, properties: { ...PROBLEM.properties, difficulty: { type: "integer" } }, required: [...PROBLEM.required, "difficulty"] } },
    check: PROBLEM,
  },
  required: ["intro", "steps", "examples", "easy_problem", "practice", "check"],
};
const policy = (grade: number) => `You write the "Learn" step of a maths lesson for Grade ${grade} children in Bangladesh (NCTB Class ${grade} Mathematics).
Use ONLY the TEXTBOOK PAGES given; do not invent facts or methods that are not there.
- steps: 3-6 small steps that build the idea from the very start, like a teacher at the board. Example for adding:
  1) here are two numbers (counters 3 and 4), 2) put them together (counters 3 + 4), 3) count all of them (result 7),
  4) write it as a number sentence (equation "3 + 4 = 7"). Each step: a short title, 1-2 short sentences, and a visual.
- visual types: counters (small numbers only, each group <= 20; op joins them; result optional), equation (1-3 lines),
  fraction (numerator/denominator), column (rows of a vertical sum or product, last row = answer), none.
  Also: fraction (a bar), pie (a round pie cut in equal slices, numerator shaded, denominator 2-12), numberline (start + jumps: right to add,
  left to subtract), place (value 0-9999 drawn as thousands/hundreds/tens/ones blocks).
  PICTURES OF REAL THINGS: counters always set "item" to a real object that matches the story (mango, apple, banana, ball, balloon, flower,
  pencil, candy, star, or coin for taka). Say the object in the words too ("3 mangoes and 4 mangoes."). For taking away, set "crossed" to how
  many things of the first group are crossed out. For sharing or equal groups, give several groups of the same size. Reuse the objects and
  numbers of the examples that are printed on the textbook pages whenever they fit, so the lesson matches the child's book.
  VERY VISUAL: EVERY step and EVERY worked-example step must have a real picture, never "none". Pick the picture that shows the idea:
  adding/subtracting small numbers = counters or numberline; big numbers or place value = place; sharing/grouping = counters;
  fractions = pie or fraction; long sums = column. The picture carries the idea; the words only say what to look at ("Look at the 3 blue dots.").
  Never put more than 20 in one counters group: use place, numberline or column instead.
- examples: exactly 2 worked examples, each with 2-4 steps (same visual types) and the final answer.
- easy_problem: one EASY problem on the same idea (smaller numbers than the examples), answer as a short value only
  (e.g. "7", "3/4", "12 r 2"), 2 hints that guide without giving the answer.
- practice: 3 problems, difficulty 1, 2 and 3. check: one new problem at medium-hard level. Short answers, 1-2 hints each.
- Write EVERYTHING (titles, text, examples, problems, answers, hints, visual lines) in the requested language only.
  Bangla: Bangla script and Bangla digits (০-৯), simple words a child of this class uses, no English words or Latin letters.
  The textbook pages are in English: translate them, never copy English text into Bangla content. English: English only.
- KID LEVEL (very important): write for a child who has just learned to read. Use words a 7-8 year old knows, sentences of at most 10 words,
  one idea per step. Start from something familiar (mangoes, marbles, taka, sweets, a school bag), then move to numbers. If you must use a
  maths word (numerator, remainder), say what it means in plain words the first time. Speak to the child as "you". No long explanations.
  Hints must be tiny nudges ("Start with the ones."), not rules. Worked examples show each small move on its own line.
- Plain style: no exclamation marks, no emoji, no filler.`;

type Problem = { prompt: string; answer: string; hints: string[] };
type Content = { intro: string; steps: unknown[]; examples: unknown[]; easy_problem: Problem; practice: (Problem & { difficulty: number })[]; check: Problem };

serve("lesson-content", async (req, ctx) => {
  const admin = adminClient();
  const user = await requireUser(req, admin, ["student"]);
  ctx.setUser(user.id);
  const b = await body(req, Body);
  const found = findLesson(b.lesson_id); // lesson ids are unique across classes
  if (!found) throw new HttpError(404, "not_found");
  const { lesson, grade } = found;

  const { data: cached } = await admin.from("lesson_content").select("content").eq("lesson_id", lesson.id).eq("language", b.language).maybeSingle();
  if (cached) return json({ lesson_id: lesson.id, ...(cached.content as Record<string, unknown>) });

  await rateLimit(admin, `lesson-content:${user.id}`, 30, 3600); // generation only (cached reads are free)
  if (!(await studentInfo(admin, user.id))) throw new HttpError(403, "account_inactive");
  const { data: chunks } = await admin.from("curriculum_chunks").select("content,page_ref").eq("approved", true).eq("lesson_id", lesson.id).order("pdf_page").limit(6);
  let out: Content | null = null;
  const input = JSON.stringify({
    output_language: b.language === "bn" ? "Bangla" : "English",
    lesson_title: b.language === "bn" ? lesson.title_bn : lesson.title_en,
    textbook_pages: (chunks ?? []).map((c) => ({ page: c.page_ref, text: c.content })),
  });
  // the language rule goes LAST; the result is checked and regenerated once if it came back in the wrong language
  for (let attempt = 0; attempt < 2 && !out; attempt++) {
    let o: Content;
    try { o = await generateJson<Content>(SCHEMA, `${policy(grade)}\n\n${languageRule(b.language)}`, input, 6000); }
    catch { throw new HttpError(503, "content_unavailable"); }
    const visibleText = JSON.stringify([o.intro, o.steps, o.examples, o.easy_problem, o.practice, o.check])
      .replace(/"(title|text|visual|type|groups|op|result|numerator|denominator|item|crossed|ball|mango|apple|banana|star|flower|coin|pencil|balloon|candy|start|jumps|value|lines|problem|answer|steps|prompt|hints|difficulty|counters|equation|fraction|pie|numberline|place|column|none)"/g, "");
    if (inLanguage(visibleText, b.language)) out = o;
  }
  if (!out) throw new HttpError(503, "content_unavailable"); // never save content in the wrong language
  const clean = { intro: out.intro, steps: (out.steps ?? []).slice(0, 6), examples: (out.examples ?? []).slice(0, 2), source_pages: lesson.printed_pages };
  if (!clean.steps.length) throw new HttpError(503, "content_unavailable");

  // problems go to the items table (answers stay server-side); only top up concepts that have few items
  const { count } = await admin.from("items").select("id", { count: "exact", head: true }).eq("concept_id", lesson.concept_id).eq("language", b.language);
  if ((count ?? 0) < 4) {
    const src = `ai:lesson-content:${lesson.id}`;
    const rows = [
      { ...out.easy_problem, difficulty: 1 },
      ...(out.practice ?? []).slice(0, 3).map((p) => ({ ...p, difficulty: Math.min(3, Math.max(1, Math.round(p.difficulty || 2))) })),
      { ...out.check, difficulty: 3 },
    ].filter((p) => p?.prompt && p?.answer)
      .map((p) => ({ concept_id: lesson.concept_id, language: b.language, difficulty: p.difficulty, prompt: p.prompt.slice(0, 500), answer: String(p.answer).slice(0, 60), hints: (p.hints ?? []).slice(0, 3), source_ref: src }));
    if (rows.length) await admin.from("items").insert(rows);
  }
  await admin.from("lesson_content").upsert({ lesson_id: lesson.id, language: b.language, content: clean, model: Deno.env.get("GEMINI_MODEL") ?? null });
  return json({ lesson_id: lesson.id, ...clean });
});
