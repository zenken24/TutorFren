// Every lesson step and worked-example step must have a real picture. This checks what the model returned and
// repairs what is missing, so a lesson is never saved with a blank step. Pure functions (unit tested).
export type Vis = { type?: string; groups?: number[]; op?: string; result?: string; numerator?: number; denominator?: number; item?: string; crossed?: number; start?: number; jumps?: number[]; value?: number; lines?: string[] };
export type Step = { title?: string; text?: string; visual?: Vis | null };
export const ITEM_NAMES = ["ball", "mango", "apple", "banana", "star", "flower", "coin", "pencil", "balloon", "candy"];
const int = (n: unknown) => typeof n === "number" && Number.isFinite(n);

/** does this picture have what its type needs to be drawn? */
export function visualOk(v: Vis | null | undefined): boolean {
  if (!v || !v.type || v.type === "none") return false;
  switch (v.type) {
    case "counters": return !!v.groups?.length && v.groups.every((g) => int(g) && g >= 0 && g <= 20) && v.groups.some((g) => g > 0) && !!v.item && ITEM_NAMES.includes(v.item);
    case "fraction": case "pie": return int(v.denominator) && v.denominator! >= 1 && v.denominator! <= 12 && int(v.numerator);
    case "numberline": return int(v.start) && !!v.jumps?.length && v.jumps.every(int);
    case "place": return int(v.value) && v.value! >= 0 && v.value! <= 9999;
    case "column": case "equation": return !!v.lines?.some((l) => String(l).trim());
    default: return false;
  }
}
const asciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
/** a simple picture made from the numbers in the step's own words (used only when the model gave none that works) */
export function fallbackVisual(step: Step): Vis {
  const nums = (asciiDigits(`${step.title ?? ""} ${step.text ?? ""}`).match(/\d+/g) ?? []).map(Number);
  const small = nums.filter((n) => n > 0 && n <= 20);
  if (small.length >= 1 && nums.every((n) => n <= 20)) return { type: "counters", groups: small.slice(0, 3), op: small.length > 1 ? "+" : "", item: "ball" };
  if (nums.some((n) => n >= 10 && n <= 9999)) return { type: "place", value: nums.find((n) => n >= 10 && n <= 9999)! };
  return { type: "equation", lines: [String(step.title ?? step.text ?? "").slice(0, 40) || "?"] };
}
/** how many steps (lesson steps + example steps) have no working picture */
export function missingPictures(c: { steps?: Step[]; examples?: { steps?: Step[] }[] }): number {
  const all = [...(c.steps ?? []), ...(c.examples ?? []).flatMap((e) => e.steps ?? [])];
  return all.filter((s) => !visualOk(s.visual)).length;
}
/** give every step a working picture */
export function ensurePictures<T extends { steps?: Step[]; examples?: { steps?: Step[] }[] }>(c: T): T {
  const fix = (s: Step): Step => (visualOk(s.visual) ? s : { ...s, visual: fallbackVisual(s) });
  return { ...c, steps: (c.steps ?? []).map(fix), examples: (c.examples ?? []).map((e) => ({ ...e, steps: (e.steps ?? []).map(fix) })) };
}
