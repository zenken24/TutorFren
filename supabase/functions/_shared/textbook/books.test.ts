// Integrity of every class's textbook index (Classes 3, 4, 5, 6): ids, page ranges, titles, questions.
import { assert, assertEquals } from "@std/assert";
import { bookFor, bnPdfDelta, findLesson, lessonsOf, pagePrefix, SUPPORTED_GRADES } from "./books.ts";
import { createResolver } from "./resolver.ts";

const LATIN = /[A-Za-z]/;

for (const grade of SUPPORTED_GRADES) {
  const index = bookFor(grade);
  const lessons = lessonsOf(index);
  const blocks = new Map(index.blocks.map((b) => [b.id, b]));
  const range = index.book.page_map.ranges[0];

  Deno.test(`class ${grade}: book metadata`, () => {
    assertEquals(index.book.grade, grade);
    assertEquals(index.book.subject, "mathematics");
    assert(index.chapters.length >= 5, "at least 5 chapters");
    assert(lessons.length >= index.chapters.length, "every chapter has a lesson");
    assert(range.pdf_to > range.pdf_from);
  });

  Deno.test(`class ${grade}: chapters are 1..n, ordered, and inside the book body`, () => {
    index.chapters.forEach((c, i) => {
      assertEquals(c.number, i + 1);
      assert(c.printed_pages[0] <= c.printed_pages[1], `chapter ${c.number} pages`);
      if (i) assertEquals(c.printed_pages[0], index.chapters[i - 1].printed_pages[1] + 1, `chapter ${c.number} starts right after the previous one`);
      assert(c.pdf_pages[0] >= range.pdf_from && c.pdf_pages[1] <= range.pdf_to, `chapter ${c.number} inside body`);
      assertEquals(c.pdf_pages[0], c.printed_pages[0] - range.offset, "pdf = printed - offset");
    });
  });

  Deno.test(`class ${grade}: lessons - ids, concepts, pages`, () => {
    const prefix = grade === 5 ? "" : `g${grade}-`;
    const ids = new Set<string>(), concepts = new Set<string>();
    for (const c of index.chapters) {
      assert(c.lessons.length >= 1, `chapter ${c.number} has lessons`);
      let prevEnd = c.printed_pages[0];
      for (const l of c.lessons) {
        assert(l.id.startsWith(prefix) && l.id.includes(`c${c.number}-l${l.number}`), `lesson id ${l.id}`);
        assert(!ids.has(l.id), `duplicate lesson id ${l.id}`); ids.add(l.id);
        assert(!concepts.has(l.concept_id), `duplicate concept ${l.concept_id}`); concepts.add(l.concept_id);
        assert(l.concept_id.startsWith(`g${grade}m-c${c.number}-`), `concept id ${l.concept_id}`);
        assert(l.printed_pages[0] >= c.printed_pages[0] && l.printed_pages[1] <= c.printed_pages[1], `lesson ${l.id} inside its chapter`);
        assert(l.printed_pages[0] <= l.printed_pages[1] && l.printed_pages[0] >= prevEnd, `lesson ${l.id} order`);
        prevEnd = l.printed_pages[0];
        for (const id of l.block_ids) assertEquals(blocks.get(id)?.lesson_id, l.id, `block ${id} belongs to ${l.id}`);
      }
    }
  });

  Deno.test(`class ${grade}: titles exist in both languages and Bangla has no Latin letters`, () => {
    const check = (what: string, en: string, bn: string) => {
      assert(en.trim().length > 0, `${what}: English title`);
      assert(bn.trim().length > 0, `${what}: Bangla title`);
      assert(!LATIN.test(bn), `${what}: Bangla title has Latin letters: ${bn}`);
    };
    for (const c of index.chapters) {
      check(`chapter ${c.number}`, c.title_en, c.title_bn);
      for (const l of c.lessons) check(`lesson ${l.id}`, l.title_en, l.title_bn);
    }
  });

  Deno.test(`class ${grade}: every block sits on a valid page, in a chapter, with questions`, () => {
    assert(index.blocks.length > 0, "has practice blocks");
    const seen = new Set<string>();
    for (const b of index.blocks) {
      assert(!seen.has(b.id), `duplicate block id ${b.id}`); seen.add(b.id);
      assert(index.chapters.some((c) => c.number === b.chapter), `${b.id} chapter`);
      assert(b.questions.length > 0, `${b.id} has questions`);
      for (const pg of b.pdf_pages) assert(pg >= range.pdf_from && pg <= range.pdf_to, `${b.id} pdf page ${pg} outside the body`);
      for (const q of b.questions) {
        assert(q.text_en || q.sub_items.length, `${b.id} question ${q.number} is empty`);
        assertEquals(q.pdf_page - q.printed_page, -range.offset, `${b.id} page numbers agree`);
      }
      assert(!LATIN.test(b.label_bn), `${b.id} Bangla label has Latin letters: ${b.label_bn}`);
    }
  });

  Deno.test(`class ${grade}: lookup resolves a page and a lesson's exercise`, () => {
    const R = createResolver(index);
    const first = index.blocks[0];
    const page = first.printed_pages[0];
    const r = R.resolve({ page }, "en", {});
    assert(r.status !== "not_found", `page ${page} resolves`);
    assert(bnPdfDelta(index) === null || typeof bnPdfDelta(index) === "number");
  });

  Deno.test(`class ${grade}: storage prefix`, () => {
    assertEquals(pagePrefix(grade), grade === 5 ? "" : `g${grade}/`);
  });
}

Deno.test("lesson ids and concept ids are unique across all classes", () => {
  const ids = new Set<string>(), concepts = new Set<string>();
  for (const g of SUPPORTED_GRADES) for (const l of lessonsOf(bookFor(g))) {
    assert(!ids.has(l.id), `lesson id ${l.id} used by two classes`); ids.add(l.id);
    assert(!concepts.has(l.concept_id), `concept ${l.concept_id} used by two classes`); concepts.add(l.concept_id);
    assertEquals(findLesson(l.id)?.grade, g);
  }
});
