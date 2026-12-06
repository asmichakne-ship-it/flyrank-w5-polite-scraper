import OpenAI from "openai";

if (!process.env.LLM_API_KEY) {
  throw new Error("Set LLM_API_KEY in w7-llm-api/.env before running the OpenRouter check.");
}

const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.LLM_API_KEY,
  timeout: 30000,
  maxRetries: 0
});

const response = await client.chat.completions.create({
  model: process.env.LLM_MODEL || "openrouter/free",
  messages: [{ role: "user", content: "Reply with exactly the word: ready" }],
  temperature: 0
});

console.log(response.choices?.[0]?.message?.content?.trim() ?? "(empty response)");
