import { assertEquals } from "jsr:@std/assert@1";
import { gradeAnswer, quickCheck } from "./grade.ts";

const none = () => Promise.resolve([] as string[]);

Deno.test("code decides clear number answers", () => {
  assertEquals(quickCheck("১,২০০", "1200"), true);
  assertEquals(quickCheck("2.50", "2.5"), true);
  assertEquals(quickCheck("13", "12"), false);
  assertEquals(quickCheck("12 rem 2", "12 r 2"), true);
});
Deno.test("different wording or form is left to the model", () => {
  assertEquals(quickCheck("twelve", "12"), null);
  assertEquals(quickCheck("2 1/2", "21/2"), null);
  assertEquals(quickCheck("4/8", "1/2"), null);
});
Deno.test("model verdict is used, and failure means not accepted", async () => {
  const q = { prompt: "3 x 4?", expected: "12", given: "twelve" };
  const yes = (() => Promise.resolve({ correct: true })) as never;
  const down = (() => Promise.reject(new Error("down"))) as never;
  assertEquals(await gradeAnswer(q, none, yes), true);
  assertEquals(await gradeAnswer(q, none, down), false);
});
