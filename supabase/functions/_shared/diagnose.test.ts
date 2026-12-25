import { assertEquals, assert } from "jsr:@std/assert@1";
import { diagnose, type Tag } from "./diagnose.ts";
import { pickHint, TAG_HINTS } from "./hints.ts";
import { inLanguage } from "./language.ts";
import { EMPTY, updateMastery } from "./mastery.ts";

const d = (prompt: string, expected: string, given: string) => diagnose({ prompt, expected, given });
const is = (r: ReturnType<typeof d>, band: string, tag: Tag) => assertEquals(r, { band, tag } as never);

Deno.test("multiplication mistakes", () => {
  is(d("Multiply: 93 × 36", "3348", "33480"), "almost", "power_of_ten");
  is(d("Multiply: 93 × 36", "3348", "3438"), "almost", "digits_swapped");
  is(d("Multiply: 93 × 36", "3348", "3340"), "almost", "one_digit_off");
  is(d("Multiply: 93 × 36", "3348", "93"), "wrong", "unclear");
  is(d("Multiply: 93 × 36", "3348", "129"), "wrong", "wrong_operation"); // added
  is(d("Multiply: 93 × 36", "3348", "837"), "partial", "no_place_value"); // 93 × (3 + 6)
  is(d("Multiply: 93462 × 3652", "341336424", "341336000"), "almost", "small_slip");
});
Deno.test("addition and subtraction mistakes", () => {
  is(d("Add: 478 + 256", "734", "624"), "partial", "forgot_carry");
  is(d("Subtract: 523 - 278", "245", "355"), "partial", "forgot_borrow");
  is(d("Subtract: 523 - 278", "245", "801"), "wrong", "wrong_operation");
  is(d("Subtract: 523 - 278", "245", "-245"), "almost", "sign_error");
});
Deno.test("division mistakes", () => {
  is(d("Divide: 87 ÷ 4", "21 remainder 3", "21"), "almost", "remainder_missing");
  is(d("Divide: 87 ÷ 4", "21 remainder 3", "21 r 2"), "almost", "remainder_wrong");
  is(d("Divide: 87 ÷ 4", "21 remainder 3", "20 r 7"), "partial", "remainder_too_big");
  is(d("Divide: 84 ÷ 4", "21", "0.0476190476190476"), "wrong", "divided_wrong_way"); // 4 ÷ 84
  is(d("Divide: 4 ÷ 8", "0.5", "2"), "wrong", "divided_wrong_way");
  is(d("Divide: 84 ÷ 4", "21", "88"), "wrong", "wrong_operation");
});
Deno.test("Bangla digits, Bangla verbs and remainder words", () => {
  is(d("গুণ করো: ৯৩ × ৩৬", "৩৩৪৮", "৩৩৪৮০"), "almost", "power_of_ten");
  is(d("ভাগ করো: ৮৭ ÷ ৪", "২১ ভাগশেষ ৩", "২১"), "almost", "remainder_missing");
});
Deno.test("fractions", () => {
  is(d("Simplify 4/8", "1/2", "2/4"), "almost", "different_form");
  is(d("Simplify 3/4", "3/4", "4/3"), "partial", "flipped_fraction");
  is(d("Add 1/2 + 1/3", "5/6", "2/5"), "wrong", "unclear"); // a number touching "/" is not read as a sum
});
Deno.test("anything else is unclear and gets the item's own hints", () => {
  is(d("Name the shape", "circle", "square"), "wrong", "unclear");
  is(d("Multiply: 93 × 36", "3348", "banana"), "wrong", "unclear");
});
Deno.test("hint choice: first hint by mistake, later hints are the item's, budget unchanged", () => {
  const item = ["item hint 1", "item hint 2"];
  assertEquals(pickHint(item, 0, "power_of_ten", "en"), TAG_HINTS.power_of_ten!.en);
  assertEquals(pickHint(item, 0, "unclear", "en"), "item hint 1");
  assertEquals(pickHint(item, 0, null, "en"), "item hint 1");
  assertEquals(pickHint(item, 1, "power_of_ten", "en"), "item hint 2");
  assertEquals(pickHint(item, 2, "power_of_ten", "en"), null);
});
Deno.test("every hint exists in both languages, is in that language, and never shows an answer-sized number", () => {
  for (const [tag, t] of Object.entries(TAG_HINTS)) {
    assert(inLanguage(t!.en, "en"), `${tag} en`);
    assert(inLanguage(t!.bn, "bn"), `${tag} bn`);
    assert(!/[0-9০-৯]{3,}/.test(t!.en + t!.bn), `${tag} shows a number`);
    assert(!/!/.test(t!.en + t!.bn), `${tag} exclamation`);
  }
});
Deno.test("mastery: a near miss costs little, a wrong answer costs the most", () => {
  const m = { ...EMPTY, mastery: 0.5, evidence_count: 3 };
  const at = (band?: "almost" | "partial" | "wrong") => updateMastery(m, { kind: "attempt", correct: false, hints_used: 0, difficulty: 2, band });
  assertEquals(at("almost").mastery, 0.48);
  assertEquals(at("partial").mastery, 0.45);
  assertEquals(at("wrong").mastery, 0.4);
  assertEquals(at().mastery, 0.4);
  assertEquals(at("almost").recent_errors.length, 0); // not counted as an error
  assertEquals(at("wrong").recent_errors.length, 1);
});
