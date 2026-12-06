import fs from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";
import { fileURLToPath } from "node:url";
import { outputSchema, fallbackResult } from "./schema.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const promptPath = path.resolve(here, "../../prompts/book-enrichment-v1.md");
const PROMPT_VERSION = "book-enrichment-v1";

const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.LLM_API_KEY || "stub-key",
  timeout: 30000,
  maxRetries: 0
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jitter = () => Math.floor(Math.random() * 250);

function parseObject(raw) {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object found in model output");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function isRetryable(error) {
  return error.name === "APIConnectionTimeoutError" ||
    error.status === 429 || (error.status >= 500 && error.status <= 599);
}

async function providerCall(messages) {
  const started = Date.now();
  let response;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await client.chat.completions.create({
        model: process.env.LLM_MODEL || "openrouter/free",
        messages,
        temperature: 0.1,
        response_format: { type: "json_object" }
      });
      break;
    } catch (error) {
      if (!isRetryable(error) || attempt === 2) throw error;
      const retryHeader = typeof error.headers?.get === "function" ? error.headers.get("retry-after") : error.headers?.["retry-after"];
      const retryAfter = Number(retryHeader);
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : (1000 * (2 ** attempt)) + jitter();
      await sleep(delay);
    }
  }

  const usage = response?.usage ?? {};
  console.log(JSON.stringify({
    event: "llm_call",
    prompt_version: PROMPT_VERSION,
    model: process.env.LLM_MODEL || "openrouter/free",
    input_tokens: usage.prompt_tokens ?? null,
    output_tokens: usage.completion_tokens ?? null,
    duration_ms: Date.now() - started,
    repair: messages.length > 2
  }));
  return response.choices?.[0]?.message?.content ?? "";
}

export async function enrichBook(book) {
  if (process.env.LLM_STUB === "1") {
    return { ...fallbackResult, category: "other", summary: "Stub response for local API testing.", quality_flags: ["unclear_category"] };
  }

  if (!process.env.LLM_API_KEY) throw new Error("LLM_API_KEY is missing; add it to .env");

  const systemPrompt = await fs.readFile(promptPath, "utf8");
  const userMessage = JSON.stringify(book);
  const firstRaw = await providerCall([
    { role: "system", content: systemPrompt },
    { role: "user", content: userMessage }
  ]);

  let parsed;
  let validation;
  try {
    parsed = parseObject(firstRaw);
    validation = outputSchema.safeParse(parsed);
  } catch (error) {
    validation = { success: false, error };
  }
  if (validation.success) return validation.data;

  const repairRaw = await providerCall([
    { role: "system", content: systemPrompt },
    { role: "user", content: userMessage },
    { role: "assistant", content: firstRaw },
    { role: "user", content: `Your previous answer was rejected: ${validation.error.message}. Return only corrected JSON matching the schema.` }
  ]);

  try {
    const repaired = outputSchema.safeParse(parseObject(repairRaw));
    if (repaired.success) return repaired.data;
    validation = repaired;
  } catch (error) {
    validation = { success: false, error };
  }

  await fs.mkdir(path.resolve(here, "../../logs"), { recursive: true });
  await fs.appendFile(path.resolve(here, "../../logs/quarantine.jsonl"), JSON.stringify({
    prompt_version: PROMPT_VERSION,
    input: book,
    raw_output: repairRaw,
    error: validation.error?.message || "Invalid model output",
    quarantined_at: new Date().toISOString()
  }) + "\n");
  const failure = new Error("Model output failed schema validation after one repair");
  failure.code = "LLM_OUTPUT_INVALID";
  throw failure;
}
