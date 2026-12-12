// One textbook index per class. Class 5 keeps its original ids; the other classes prefix lesson and concept ids
// (lesson "g3-c1-l1", concept "g3m-c1-...") so lessons, chunks, items and cached content never collide in the database.
import type { TextbookIndex } from "./types.ts";
import g3 from "./index.g3.json" with { type: "json" };
import g4 from "./index.g4.json" with { type: "json" };
import g5 from "./index.json" with { type: "json" };
import g6 from "./index.g6.json" with { type: "json" };

export const SUPPORTED_GRADES: number[] = [3, 4, 5, 6];
export const DEFAULT_GRADE = 5;
const BOOKS: Record<number, TextbookIndex> = {
  3: g3 as unknown as TextbookIndex,
  4: g4 as unknown as TextbookIndex,
  5: g5 as unknown as TextbookIndex,
  6: g6 as unknown as TextbookIndex,
};
/** the book for a class (an unknown class falls back to Class 5) */
export const bookFor = (grade: number | null | undefined): TextbookIndex => BOOKS[grade ?? DEFAULT_GRADE] ?? BOOKS[DEFAULT_GRADE];
export const lessonsOf = (index: TextbookIndex) => index.chapters.flatMap((c) => c.lessons.map((l) => ({ ...l, chapter: c.number })));

/** find a lesson by id in any class's book (ids are unique across classes) */
export function findLesson(id: string) {
  for (const g of SUPPORTED_GRADES) {
    const l = lessonsOf(BOOKS[g]).find((x) => x.id === id);
    if (l) return { lesson: l, grade: g, index: BOOKS[g] };
  }
  return null;
}
/** storage prefix of a class's page images (Class 5 was uploaded first, without a prefix) */
export const pagePrefix = (grade: number) => (grade === DEFAULT_GRADE ? "" : `g${grade}/`);
/** printed - pdf of the English book (negative; Class 5: -7, so pdf = printed + 7) */
export const printedOffset = (index: TextbookIndex) => index.book.page_map.ranges[0].offset;

/** age wording for prompts */
export const AGE: Record<number, string> = { 3: "about 8-9 years old", 4: "about 9-10 years old", 5: "about 10-11 years old", 6: "about 11-12 years old" };
export const bookName = (grade: number) => `NCTB Class ${grade} Mathematics textbook`;
/** Bangla-book pdf page shift relative to the English book (0 when both books share page numbers). */
// null = the Bangla book is not page-aligned with the English one (Class 6): use each question's bn_pdf_page instead
export const bnPdfDelta = (index: TextbookIndex): number | null => {
  const d = (index.book.page_map as { bn_pdf_delta?: number | null }).bn_pdf_delta;
  return d === null ? null : Number(d ?? 0);
};
