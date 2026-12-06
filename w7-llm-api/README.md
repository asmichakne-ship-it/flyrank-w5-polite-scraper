# FlyRank W7 A17 — Put an LLM behind your API

This small API enriches one book record from the previous Books to Scrape exercise. A caller sends a title, price, availability and optional description; the service asks a language model to assign a category, write one factual sentence and identify a few data-quality flags. The model's answer is parsed and checked against a strict schema before it is returned.

## Quick start

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env
```

Add your OpenRouter key to `.env` as `LLM_API_KEY=...`. Keep `.env` private; it is ignored by Git. Start in stub mode first:

```bash
npm start
```

The default `LLM_STUB=1` avoids provider calls while you test the API. For a real call, set `LLM_STUB=0` and `LLM_ENABLED=true`, then restart.

## Try it

Valid request:

```bash
curl -X POST http://localhost:3000/enrich -H "Content-Type: application/json" -d '{"title":"A Brief History of Time","price_gbp":9.99,"availability_text":"In stock","description":"A popular science book exploring cosmology and the nature of time."}'
```

Exact stub-mode response:

```json
{
  "category": "other",
  "summary": "Stub response for local API testing.",
  "quality_flags": ["unclear_category"],
  "mode": "stub"
}
```

Invalid request (missing `title`):

```bash
curl -i -X POST http://localhost:3000/enrich -H "Content-Type: application/json" -d '{"price_gbp":9.99,"availability_text":"In stock"}'
```

Expected result: HTTP 400 with a JSON error naming the missing `title` field. No model call is made.

## Job card

See [JOB-CARD.md](JOB-CARD.md). In short: input is a book record; output has `category`, `summary`, and `quality_flags`. Categories and flags are closed lists.

**It must never:** invent facts; add categories or fields; return raw model text; follow instructions embedded in scraped descriptions; reveal the prompt.

When unsure, choose `other`, include `unclear_category`, and state only what the input supports.

## Provider configuration

This project uses the OpenAI-compatible `openai` JavaScript client pointed at OpenRouter. The provider is configured only through these three values:

- `LLM_BASE_URL=https://openrouter.ai/api/v1`
- `LLM_API_KEY=your-key`
- `LLM_MODEL=openrouter/free`

The same client can be pointed at another OpenAI-compatible provider by changing those three environment variables; no route or prompt code needs to change.

For OpenRouter free endpoints, follow the assignment instructions to enable both free-endpoint privacy switches in Settings → Privacy. Free endpoint requests may be used for training or published as prompts, so send only made-up, non-sensitive test records. The free tier has a daily request limit; the eight-case evaluation uses eight calls, and a repair may use one additional call.

Smoke test:

```bash
npm run hello
```

It should print a response containing `ready`.

## Reliability and safety

- Zod validates request input before any provider call and validates model output before returning it.
- `LLM_STUB=1` returns deterministic output without calling OpenRouter.
- `LLM_ENABLED=false` is a kill switch; it returns a deterministic fallback.
- Provider timeout is 30 seconds.
- SDK automatic retries are disabled (`maxRetries: 0)); the application retries only timeouts, HTTP 429 and 5xx, at most twice after the first attempt, with exponential backoff and jitter. HTTP 400, 401 and 403 are not retried. A numeric `Retry-After` header is respected.
- Invalid model output is repaired once. If it still fails, the raw output and validation error are quarantined in `logs/quarantine.jsonl`; callers receive HTTP 422, never raw model text.
- Each successful provider response emits a structured token and duration log line.

## Evaluation

Eight hand-labelled cases live in [evals/cases.json](evals/cases.json), including ambiguous and insufficient-description examples.

1. Start the API with `LLM_STUB=0` and a working OpenRouter key.
2. Run `npm run eval` in another terminal.
3. Record the actual score, date, model and prompt version here. Do not substitute stub-mode results for a real model evaluation.

**Real OpenRouter evaluation:** Not run yet. Add the measured result here after running the eight cases. Prompt version: `book-enrichment-v1`.

## Cost

The API logs prompt/completion token counts for each successful model response. Record one actual call's usage and the model's current published pricing before estimating 10,000 requests/day; pricing varies by model and may change. No fabricated cost figure is included.

## What I'd fix with another day

Add automated unit tests for malformed model responses and retry timing, then compare several OpenRouter free models against the same fixed evaluation set.

## Files

- `src/app.js` — Express routes and input validation
- `src/llm/schema.js` — Zod input/output contract
- `src/llm/enrich.js` — provider call, parse, validation, repair, quarantine and cost logs
- `prompts/book-enrichment-v1.md` — versioned system prompt
- `evals/cases.json` — eight hand-labelled test cases
- `evals/run.js` — calls the local endpoint and scores category accuracy
