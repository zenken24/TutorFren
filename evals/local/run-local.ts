// Offline evals: open-weight models on a LOCAL Ollama judge the SYNTHETIC explanation set with the product's
// judge prompt. Dev-only comparison (CLAUDE.md rule 11 exception): nothing here is used by the app or the
// Edge Functions, and no child data is ever involved. Talks to localhost only.
//   deno run --config supabase/functions/deno.json --allow-net=127.0.0.1:11434 --allow-read=. --allow-write=evals/local evals/local/run-local.ts [model ...]
import { policy, SCHEMA } from "../../supabase/functions/_shared/judge.ts";

const OLLAMA = "http://127.0.0.1:11434";
const models = Deno.args.length ? Deno.args : ["gemma3:4b", "qwen3:8b", "deepseek-r1:8b", "glm4:9b"];
const rubrics = JSON.parse(await Deno.readTextFile(new URL("../../supabase/functions/_shared/rubrics.json", import.meta.url)));
const cases = (await Deno.readTextFile(new URL("../explanations.jsonl", import.meta.url))).trim().split("\n").map((l) => JSON.parse(l));
const post = async (path: string, body: unknown) => {
  const r = await fetch(OLLAMA + path, { method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
  if (!r.ok) throw new Error(`ollama_${r.status}`);
  return r.json();
};

for (const model of models) {
  const info = (await post("/api/show", { model })).details;
  let ok = 0, invalid = 0, ms = 0;
  for (const c of cases) {
    const t0 = performance.now();
    try {
      const res = await post("/api/chat", {
        model, stream: false, format: SCHEMA, think: false, options: { temperature: 0, num_predict: 400 },
        messages: [
          { role: "system", content: `${policy(5)}\n\nRUBRIC (JSON):\n${JSON.stringify(rubrics[c.concept_id])}` },
          { role: "user", content: JSON.stringify({ learner_ref: "synthetic", grade: 5, reply_language: c.language, may_ask_follow_up: true, child_explanation: c.text }) },
        ],
      });
      if (c.expected.includes(JSON.parse(res.message.content).verdict)) ok++;
    } catch {
      invalid++;
    }
    ms += performance.now() - t0;
  }
  const row = { model, parameters: info.parameter_size, quantization: info.quantization_level, cases: cases.length, correct: ok, accuracy: +(ok / cases.length).toFixed(3), invalid, avg_seconds: +(ms / cases.length / 1000).toFixed(1) };
  console.log(JSON.stringify(row));
  await Deno.writeTextFile(new URL(`result-${model.replace(/[^a-z0-9.]+/gi, "-")}.json`, import.meta.url), JSON.stringify(row, null, 2) + "\n");
}
