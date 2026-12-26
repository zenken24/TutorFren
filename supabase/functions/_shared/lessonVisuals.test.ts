import { assert, assertEquals } from "jsr:@std/assert@1";
import { ensurePictures, fallbackVisual, missingPictures, visualOk } from "./lessonVisuals.ts";

Deno.test("a picture is ok only when it has what its type needs", () => {
  assert(visualOk({ type: "counters", groups: [3, 4], op: "+", item: "mango" }));
  assert(!visualOk({ type: "counters", groups: [3, 4], op: "+" }), "counters need a real item");
  assert(!visualOk({ type: "counters", groups: [30], item: "ball" }), "at most 20 in a group");
  assert(visualOk({ type: "pie", numerator: 3, denominator: 4 }));
  assert(!visualOk({ type: "pie", numerator: 3 }));
  assert(visualOk({ type: "numberline", start: 5, jumps: [3, -2] }));
  assert(visualOk({ type: "place", value: 347 }));
  assert(!visualOk({ type: "place", value: 12000 }));
  assert(!visualOk({ type: "none" }));
  assert(!visualOk(null));
});
Deno.test("blank steps are found and then repaired, in lessons and examples", () => {
  const c = {
    steps: [{ title: "Put 3 and 4 together", text: "Count all 7.", visual: { type: "none" } }, { title: "Look", text: "x", visual: { type: "counters", groups: [2], item: "apple" } }],
    examples: [{ steps: [{ title: "Add the ones", text: "5 + 8", visual: null }] }],
  };
  assertEquals(missingPictures(c), 2);
  const fixed = ensurePictures(c);
  assertEquals(missingPictures(fixed), 0);
  assertEquals(fixed.steps[1].visual, c.steps[1].visual, "a working picture is left alone");
});
Deno.test("the fallback picture comes from the step's own numbers, in Bangla digits too", () => {
  assertEquals(fallbackVisual({ title: "৩ আর ৪ যোগ করো", text: "" }), { type: "counters", groups: [3, 4], op: "+", item: "ball" });
  assertEquals(fallbackVisual({ title: "The number", text: "Read 347" }), { type: "place", value: 347 });
  assertEquals(fallbackVisual({ title: "Think", text: "" }).type, "equation");
});
