// Connects to the textbook MCP server as a real client over stdio and calls each tool.
//   deno run --config supabase/functions/deno.json --allow-run --allow-read --allow-env tools/mcp-textbook/smoke.ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { assert } from "@std/assert";

const client = new Client({ name: "smoke", version: "1.0.0" });
await client.connect(new StdioClientTransport({
  command: Deno.execPath(),
  args: ["run", "--no-prompt", "--config", "supabase/functions/deno.json", "--allow-read=.", "tools/mcp-textbook/server.ts"],
}));
const tools = (await client.listTools()).tools.map((t: { name: string }) => t.name).sort();
assert(tools.join() === "find_question,get_lesson,list_chapters", tools.join());
const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
assert(JSON.parse((await call("list_chapters", { grade: 3 })).content[0].text).length > 0);
assert(JSON.parse((await call("get_lesson", { lesson_id: "c1-l1" })).content[0].text).blocks.length > 0);
assert((await call("get_lesson", { lesson_id: "nope" })).isError);
assert(JSON.parse((await call("find_question", { query: "exercise 5 question 3" })).content[0].text).status !== "not_found");
console.log(`ok: ${tools.join(", ")}`);
await client.close();
