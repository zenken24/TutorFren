// Writes the Learn step of a lesson (pictures in every step) and its practice problems, from that lesson's textbook pages.
// Used by the lesson-content function (on demand) and by content/scripts/pregenerate-lessons.ts (all lessons ahead of time).
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateJson } from "./llm.ts";
import { inLanguage, languageRule } from "./language.ts";
import { ensurePictures, missingPictures, type Step } from "./lessonVisuals.ts";
import type { findLesson } from "./textbook/books.ts";

/** bump when the lesson format improves: older saved lessons are written again the next time they are opened */
export const LESSON_VERSION = 2;
export class ContentUnavailable extends Error {}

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


export async function generateLesson(admin: SupabaseClient, found: NonNullable<ReturnType<typeof findLesson>>, language: "bn" | "en") {
  const { lesson, grade } = found;
  const { data: chunks } = await admin.from("curriculum_chunks").select("content,page_ref").eq("approved", true).eq("lesson_id", lesson.id).order("pdf_page").limit(6);
  const input = JSON.stringify({
    output_language: language === "bn" ? "Bangla" : "English",
    lesson_title: language === "bn" ? lesson.title_bn : lesson.title_en,
    textbook_pages: (chunks ?? []).map((c) => ({ page: c.page_ref, text: c.content })),
  });
  // the language rule goes LAST; a result in the wrong language, or with blank steps, is written again (best of 3)
  let best: Content | null = null, bestMissing = Infinity;
  for (let attempt = 0; attempt < 3 && bestMissing > 0; attempt++) {
    let o: Content;
    try { o = await generateJson<Content>(SCHEMA, `${policy(grade)}\n\n${languageRule(language)}`, input, 6000); }
    catch { throw new ContentUnavailable(); }
    const visibleText = JSON.stringify([o.intro, o.steps, o.examples, o.easy_problem, o.practice, o.check])
      .replace(/"(title|text|visual|type|groups|op|result|numerator|denominator|item|crossed|ball|mango|apple|banana|star|flower|coin|pencil|balloon|candy|start|jumps|value|lines|problem|answer|steps|prompt|hints|difficulty|counters|equation|fraction|pie|numberline|place|column|none)"/g, "");
    if (!inLanguage(visibleText, language)) continue; // never save content in the wrong language
    const m = missingPictures({ steps: o.steps as Step[], examples: o.examples as { steps?: Step[] }[] });
    if (m < bestMissing) { best = o; bestMissing = m; }
  }
  if (!best) throw new ContentUnavailable();
  const fixed = ensurePictures({ steps: (best.steps ?? []).slice(0, 6) as Step[], examples: (best.examples ?? []).slice(0, 2) as { steps?: Step[] }[] });
  if (!fixed.steps.length) throw new ContentUnavailable();
  const clean = { intro: best.intro, steps: fixed.steps, examples: fixed.examples, source_pages: lesson.printed_pages, visual_v: LESSON_VERSION };

  // problems go to the items table (answers stay server-side); only top up concepts that have few items
  const { count } = await admin.from("items").select("id", { count: "exact", head: true }).eq("concept_id", lesson.concept_id).eq("language", language);
  if ((count ?? 0) < 4) {
    const src = `ai:lesson-content:${lesson.id}`;
    const rows = [
      { ...best.easy_problem, difficulty: 1 },
      ...(best.practice ?? []).slice(0, 3).map((p) => ({ ...p, difficulty: Math.min(3, Math.max(1, Math.round(p.difficulty || 2))) })),
      { ...best.check, difficulty: 3 },
    ].filter((p) => p?.prompt && p?.answer)
      .map((p) => ({ concept_id: lesson.concept_id, language, difficulty: p.difficulty, prompt: p.prompt.slice(0, 500), answer: String(p.answer).slice(0, 60), hints: (p.hints ?? []).slice(0, 3), source_ref: src }));
    if (rows.length) await admin.from("items").insert(rows);
  }
  await admin.from("lesson_content").upsert({ lesson_id: lesson.id, language, content: clean, model: Deno.env.get("GEMINI_MODEL") ?? null });
  return clean;
}
