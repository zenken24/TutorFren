// The textbook structure (chapters, lessons, exercise blocks) is bundled with the app; it is not personal data.
// One book per class. Class 5 keeps its original ids; the other classes prefix lesson/concept ids (g3-c1-l1, g3m-...).
import { useQuery } from "@tanstack/react-query";
import raw3 from "../content/textbook-index.g3.json";
import raw4 from "../content/textbook-index.g4.json";
import raw5 from "../content/textbook-index.json";
import raw6 from "../content/textbook-index.g6.json";
import type { Lang } from "../i18n";
import { useStudent } from "./session";

export interface TBQuestion { number: number; printed_page: number; pdf_page: number; text_en: string | null; text_bn: string | null; sub_items: { label: string; text_en: string | null; text_bn: string | null }[] }
export interface TBBlock { id: string; kind: "let_us_do" | "exercise" | "task" | "let_us_try"; number: number | null; chapter: number; lesson_id: string | null; label_en: string; label_bn: string; printed_pages: number[]; pdf_pages: number[]; questions: TBQuestion[] }
export interface TBLesson { id: string; number: number; title_en: string; title_bn: string; concept_id: string; printed_pages: [number, number]; pdf_pages: [number, number]; block_ids: string[] }
export interface TBChapter { number: number; title_en: string; title_bn: string; printed_pages: [number, number]; lessons: TBLesson[]; let_us_do_block_ids: string[]; let_us_try_block_ids: string[] }
interface RawIndex { book: { source_label_en: string; source_label_bn: string; page_map?: { ranges: { printed_to: number }[] } }; chapters: TBChapter[]; blocks: TBBlock[] }

export const SUPPORTED_GRADES = [3, 4, 5, 6] as const;
export const DEFAULT_GRADE = 5;

function makeBook(index: RawIndex) {
  const chapters = index.chapters;
  const blocks = index.blocks;
  const allLessons = chapters.flatMap((c) => c.lessons.map((l) => ({ ...l, chapter: c.number })));
  return {
    chapters, blocks, allLessons,
    lastPage: index.book.page_map?.ranges?.[0]?.printed_to ?? 175, // last printed page of this class's book
    firstLessonId: allLessons[0]?.id ?? "",
    blockById: (id: string) => blocks.find((b) => b.id === id),
    lessonById: (id: string) => allLessons.find((l) => l.id === id),
    lessonByConcept: (c: string) => allLessons.find((l) => l.concept_id === c),
    sourceLabel: (l: Lang, chapter: number, page: number, n: (x: number) => string) =>
      `${l === "bn" ? index.book.source_label_bn : index.book.source_label_en} · ${l === "bn" ? "অধ্যায়" : "Ch"} ${n(chapter)} · ${l === "bn" ? "পৃ." : "p."} ${n(page)}`,
  };
}
export type Book = ReturnType<typeof makeBook>;

const BOOKS: Record<number, Book> = {
  3: makeBook(raw3 as unknown as RawIndex),
  4: makeBook(raw4 as unknown as RawIndex),
  5: makeBook(raw5 as unknown as RawIndex),
  6: makeBook(raw6 as unknown as RawIndex),
};
/** the book for a class; an unknown class falls back to Class 5 */
export const bookFor = (grade: number | null | undefined): Book => BOOKS[grade ?? DEFAULT_GRADE] ?? BOOKS[DEFAULT_GRADE];

/** The signed-in child's class, read from their own profile row (RLS: id = auth.uid()). */
export function useGrade(): number | null {
  const { client, child } = useStudent();
  const q = useQuery({
    queryKey: ["grade", child.id], staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      try { return ((await client.from("students").select("grade").eq("id", child.id).maybeSingle()).data?.grade as number | undefined) ?? DEFAULT_GRADE; }
      catch { return DEFAULT_GRADE; } // offline: Class 5 until the next refresh rather than a blank screen
    },
  });
  return q.data ?? null;
}
/** Lesson ids say their class: "g3-c1-l1" is Class 3, anything else is Class 5. Lets a lesson screen open without waiting. */
export const bookForLesson = (id: string): Book => bookFor(Number(/^g(\d+)-/.exec(id)?.[1] ?? DEFAULT_GRADE));
/** The active child's book. Until the class is known this is Class 5 (nothing is cached across children). */
export function useBook(): Book { return bookFor(useGrade()); }

export const title = (o: { title_en: string; title_bn: string }, l: Lang) => (l === "bn" ? o.title_bn : o.title_en);
export const label = (o: { label_en: string; label_bn: string }, l: Lang) => (l === "bn" ? o.label_bn : o.label_en);
/** "Class 3" / "তৃতীয় শ্রেণি" */
const BN_ORDINAL: Record<number, string> = { 3: "তৃতীয়", 4: "চতুর্থ", 5: "পঞ্চম", 6: "ষষ্ঠ" };
export const gradeLabel = (g: number, l: Lang) => (l === "bn" ? `${BN_ORDINAL[g] ?? g} শ্রেণি` : `Class ${g}`);
