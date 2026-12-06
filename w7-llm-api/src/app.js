import express from "express";
import { inputSchema, fallbackResult } from "./llm/schema.js";
import { enrichBook } from "./llm/enrich.js";

export const app = express();
app.use(express.json({ limit: "16kb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.post("/enrich", async (req, res) => {
  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return res.status(400).json({
      error: "invalid_input",
      field: first.path.join(".") || "body",
      message: first.message
    });
  }

  if (process.env.LLM_ENABLED === "false") {
    return res.json({ ...fallbackResult, mode: "disabled" });
  }

  try {
    const result = await enrichBook(parsed.data);
    return res.json(result);
  } catch (error) {
    if (error.code === "LLM_OUTPUT_INVALID") {
      return res.status(422).json({ error: "model_output_invalid", message: "The model response did not match the required schema." });
    }
    if (error.name === "APIConnectionTimeoutError" || error.code === "ETIMEDOUT") {
      return res.status(504).json({ error: "provider_timeout", message: "The model provider did not respond within 30 seconds." });
    }
    const status = error.status === 401 || error.status === 403 ? 502 : 503;
    return res.status(status).json({ error: "provider_error", message: "The model provider request failed." });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "invalid_json", message: "Request body must be valid JSON." });
  }
  return res.status(500).json({ error: "internal_error", message: "Unexpected server error." });
});
