// How wrong is a wrong practice answer, and what kind of mistake is it? Pure code, no model, no network.
// Used by tutor-turn after grading says "not correct": the band feeds mastery, the tag picks the hint.
// Only arithmetic items (two numbers and a sign in the prompt) and plain fractions are diagnosed;
// anything else is { band: "wrong", tag: "unclear" } and falls back to the item's own hints.
export type Band = "almost" | "partial" | "wrong";
export type Tag =
  | "power_of_ten" | "digits_swapped" | "one_digit_off" | "sign_error" | "small_slip" | "most_digits_right"
  | "wrong_operation" | "divided_wrong_way" | "forgot_carry" | "forgot_borrow" | "no_place_value"
  | "remainder_missing" | "remainder_wrong" | "remainder_too_big"
  | "different_form" | "flipped_fraction" | "unclear";
export interface Diagnosis { band: Band; tag: Tag }

const ascii = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/(\d),(?=\d)/g, "$1").replace(/−/g, "-").trim();

interface Ans { q: number; r: number | null }
/** "1,200", "২.৫", "12 r 2", "12 remainder 2", "১২ ভাগশেষ ২" */
function parseAns(s: string): Ans | null {
  const m = ascii(s).replace(/ভাগশেষ|remainder|rem\b/g, "r").match(/^(-?\d+(?:\.\d+)?)\s*(?:r\s*(\d+))?$/);
  return m ? { q: Number(m[1]), r: m[2] === undefined ? null : Number(m[2]) } : null;
}
const parseFrac = (s: string) => {
  const m = ascii(s).match(/^(\d+)\s*\/\s*(\d+)$/);
  return m ? { n: Number(m[1]), d: Number(m[2]) } : null;
};
/** "Multiply: 93462 × 3652" -> { a, op, b }. Not for fractions: a number touching "/" is skipped. */
function parseOp(prompt: string) {
  const m = ascii(prompt).match(/(?<![\d./])(\d+(?:\.\d+)?)\s*([×÷+\-x*])\s*(\d+(?:\.\d+)?)(?![\d./])/);
  return m ? { a: Number(m[1]), op: m[2] === "x" || m[2] === "*" ? "×" : m[2], b: Number(m[3]) } : null;
}
const apply = (a: number, op: string, b: number) => op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : b === 0 ? NaN : a / b;
const close = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
const isInt = Number.isInteger;
const digitSum = (n: number) => [...String(n)].reduce((s, c) => s + Number(c), 0);
/** combine two whole numbers column by column, ignoring carries and borrows */
function columnwise(a: number, b: number, f: (x: number, y: number) => number): number {
  const sa = String(a), sb = String(b), n = Math.max(sa.length, sb.length);
  const pa = sa.padStart(n, "0"), pb = sb.padStart(n, "0");
  let out = "";
  for (let i = 0; i < n; i++) out += String(f(Number(pa[i]), Number(pb[i])));
  return Number(out);
}

export function diagnose(q: { prompt: string; expected: string; given: string }): Diagnosis {
  const unclear: Diagnosis = { band: "wrong", tag: "unclear" };
  const ef = parseFrac(q.expected), gf = parseFrac(q.given);
  if (ef) {
    if (!gf || gf.d === 0) return unclear;
    if (gf.n * ef.d === ef.n * gf.d) return { band: "almost", tag: "different_form" };
    if (gf.n === ef.d && gf.d === ef.n) return { band: "partial", tag: "flipped_fraction" };
    return unclear;
  }
  const e = parseAns(q.expected), g = parseAns(q.given);
  if (!e || !g) return unclear;
  const o = parseOp(q.prompt);

  // division with a remainder: "12 r 2"
  if (o?.op === "÷" && e.r !== null) {
    if (g.r !== null && g.r >= o.b) return { band: "partial", tag: "remainder_too_big" };
    if (g.q === e.q && g.r === null) return { band: "almost", tag: "remainder_missing" };
    if (g.q === e.q && g.r !== e.r) return { band: "almost", tag: "remainder_wrong" };
  }

  const a = e.q, x = g.q;
  if (a !== 0 && x === -a) return { band: "almost", tag: "sign_error" };
  if (a !== 0 && x !== 0 && x !== a) {
    const ratio = x / a;
    for (const k of [-3, -2, -1, 1, 2, 3]) if (close(ratio, 10 ** k)) return { band: "almost", tag: "power_of_ten" };
  }
  if (o) {
    if (o.op === "÷" && close(x, apply(o.b, "÷", o.a))) return { band: "wrong", tag: "divided_wrong_way" };
    for (const other of ["+", "-", "×", "÷"]) {
      if (other !== o.op && close(x, apply(o.a, other, o.b))) return { band: "wrong", tag: "wrong_operation" };
    }
    if (isInt(o.a) && isInt(o.b) && isInt(x)) {
      if (o.op === "+" && x === columnwise(o.a, o.b, (p, r) => (p + r) % 10)) return { band: "partial", tag: "forgot_carry" };
      if (o.op === "-" && x === columnwise(o.a, o.b, (p, r) => Math.abs(p - r))) return { band: "partial", tag: "forgot_borrow" };
      if (o.op === "×" && ((o.b >= 10 && x === o.a * digitSum(o.b)) || (o.a >= 10 && x === o.b * digitSum(o.a)))) return { band: "partial", tag: "no_place_value" };
    }
  }
  if (isInt(a) && isInt(x) && a >= 0 && x >= 0) {
    const sa = String(a), sx = String(x);
    if (sa.length === sx.length) {
      const diff = [...sa].map((c, i) => i).filter((i) => sa[i] !== sx[i]);
      if (diff.length === 1) return { band: "almost", tag: "one_digit_off" };
      if (diff.length === 2 && diff[1] === diff[0] + 1 && sa[diff[0]] === sx[diff[1]] && sa[diff[1]] === sx[diff[0]]) return { band: "almost", tag: "digits_swapped" };
    }
  }
  if (a !== 0 && Math.abs(x - a) <= 0.01 * Math.abs(a)) return { band: "almost", tag: "small_slip" };
  if (isInt(a) && isInt(x) && a >= 0 && x >= 0) {
    const sa = String(a), sx = String(x);
    if (sa.length === sx.length && sa.length >= 3 && [...sa].filter((c, i) => c === sx[i]).length >= Math.ceil(sa.length * 0.6)) return { band: "partial", tag: "most_digits_right" };
  }
  return unclear;
}
