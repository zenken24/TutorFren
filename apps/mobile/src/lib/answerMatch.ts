// Lenient client-side check for the "try it first" step of a worked example. Only used for the
// worked example's own printed answer (public lesson text); real practice answers are graded on the server.
const BN = "০১২৩৪৫৬৭৮৯";
export const normalise = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).toLowerCase().replace(/[\s,]/g, "");
const numbers = (s: string) => normalise(s).match(/\d+(?:\.\d+)?/g) ?? [];
export function matchesAnswer(guess: string, answer: string): boolean {
  const g = normalise(guess);
  if (!g) return false;
  if (g === normalise(answer)) return true;
  const ng = numbers(guess), na = numbers(answer);
  return ng.length > 0 && ng.length === na.length && ng.every((x, i) => Number(x) === Number(na[i])); // "12" matches "12 cm"
}
// Does the prompt look like plain arithmetic? Then the number keyboard is shown first.
export const isArithmetic = (prompt: string) => /[\d০-৯]\s*[+\-−×x÷*/]\s*[\d০-৯]/.test(prompt);
export const asksRemainder = (prompt: string) => /÷|\/|divide|ভাগ/i.test(prompt);
