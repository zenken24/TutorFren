import { asksRemainder, isArithmetic, matchesAnswer } from "../lib/answerMatch";

describe("worked-example answer check", () => {
  it("matches the same number in either script", () => {
    expect(matchesAnswer("১২", "12")).toBe(true);
    expect(matchesAnswer(" 1,200 ", "1200")).toBe(true);
  });
  it("ignores a unit the child left out", () => {
    expect(matchesAnswer("12", "12 cm")).toBe(true);
  });
  it("rejects a different number or a missing remainder", () => {
    expect(matchesAnswer("13", "12 cm")).toBe(false);
    expect(matchesAnswer("12", "12 r 2")).toBe(false);
    expect(matchesAnswer("", "12")).toBe(false);
  });
  it("picks the number keyboard only for arithmetic prompts", () => {
    expect(isArithmetic("Multiply: 3407 × 1406")).toBe(true);
    expect(isArithmetic("What is a prime number?")).toBe(false);
    expect(asksRemainder("84 ÷ 4")).toBe(true);
  });
});
