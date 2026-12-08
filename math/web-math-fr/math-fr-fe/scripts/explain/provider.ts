// the call to the provider: Responses API, answer asked as a JSON object (text.format json_object)

import { RESPONSES_URL, modelName } from "./settings.ts";

type OutputPart = { type: string; text?: string };
type OutputItem = { type: string; content?: OutputPart[] };
type ResponseBody = { status?: string; output?: OutputItem[]; error?: { message?: string } | null };

export async function callModel(prompt: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const res = await fetch(RESPONSES_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: modelName(), input: prompt, text: { format: { type: "json_object" } } }),
  });
  if (!res.ok) throw new Error(`model request failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as ResponseBody;
  if (body.status && body.status !== "completed") throw new Error(`response status ${body.status}: ${body.error?.message ?? ""}`);
  const parts = (body.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
  const text = parts.filter((p) => p.type === "output_text").map((p) => p.text ?? "").join("");
  if (text === "") throw new Error("the response holds no output text");
  return text;
}
