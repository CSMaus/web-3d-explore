// npm run explain:models: asks the provider which models the key can use and
// says whether the default model is among them

import { loadEnv } from "./env.ts";
import { DEFAULT_MODEL } from "./settings.ts";

const MODELS_URL = "https://api.openai.com/v1/models";
const PREFIX = "gpt-6";

export async function listModels(): Promise<string[]> {
  loadEnv();
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const res = await fetch(MODELS_URL, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`models request failed: ${res.status}`);
  const body = (await res.json()) as { data?: { id: string }[] };
  return (body.data ?? []).map((m) => m.id).sort();
}

async function main(): Promise<void> {
  const ids = await listModels();
  const wanted = process.argv[2] ?? DEFAULT_MODEL;
  console.log(`models in the list: ${ids.length}`);
  console.log(`${wanted} in the list: ${ids.includes(wanted) ? "yes" : "no"}`);
  console.log(`names beginning with ${PREFIX}: ${ids.filter((id) => id.startsWith(PREFIX)).join(", ") || "none"}`);
  process.exitCode = ids.includes(wanted) ? 0 : 1;
}

await main();
