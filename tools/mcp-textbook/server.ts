// TutorFren textbook MCP server (stdio). Read-only access to the public NCTB textbook index for agents used while
// building TutorFren. It reads JSON files only: no database, no network, no environment variables, no child data.
// It is NOT part of the app or the Edge Functions (the product LLM still gets no tools).
//   run:  deno run --no-prompt --config supabase/functions/deno.json --allow-read=. tools/mcp-textbook/server.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { bookFor, lessonsOf } from "../../supabase/functions/_shared/textbook/books.ts";
import { createResolver, parseReference } from "../../supabase/functions/_shared/textbook/resolver.ts";

const grade = z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6)]).default(5).describe("Class: 3, 4, 5 or 6");
const reply = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });
const fail = (message: string) => ({ ...reply({ error: message }), isError: true });
const readOnly = { readOnlyHint: true, openWorldHint: false };

const server = new McpServer({ name: "tutorfren-textbook", version: "1.0.0" });

server.registerTool("list_chapters", {
  description: "List the chapters and lessons of one class's NCTB Mathematics textbook.",
  inputSchema: { grade }, annotations: readOnly,
}, ({ grade }: { grade: number }) => reply(bookFor(grade).chapters.map((c) => ({
  chapter: c.number, title_en: c.title_en, title_bn: c.title_bn, printed_pages: c.printed_pages,
  lessons: c.lessons.map((l) => ({ id: l.id, title_en: l.title_en, title_bn: l.title_bn })),
}))));

server.registerTool("get_lesson", {
  description: "Get one lesson: titles, concept id, pages and its exercise blocks with question text (OCR text may be unverified).",
  inputSchema: { grade, lesson_id: z.string().max(40).describe("e.g. c1-l1, or g3-c1-l1 for class 3") }, annotations: readOnly,
}, ({ grade, lesson_id }: { grade: number; lesson_id: string }) => {
  const index = bookFor(grade);
  const lesson = lessonsOf(index).find((l) => l.id === lesson_id);
  if (!lesson) return fail("unknown_lesson");
  return reply({ ...lesson, blocks: index.blocks.filter((b) => b.lesson_id === lesson_id) });
});

server.registerTool("find_question", {
  description: "Resolve a textbook reference such as 'exercise 5 question 3' (English, Bangla or Banglish) to its page and text.",
  inputSchema: { grade, query: z.string().min(1).max(200), language: z.enum(["en", "bn"]).default("en"), chapter: z.number().int().min(1).max(20).optional() },
  annotations: readOnly,
}, ({ grade, query, language, chapter }: { grade: number; query: string; language: "en" | "bn"; chapter?: number }) => reply(createResolver(bookFor(grade)).resolve(parseReference(query), language, { chapter })));

await server.connect(new StdioServerTransport());
