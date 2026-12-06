# W5 A9 — The polite scraper

A JavaScript scraping pipeline for the **Books to Scrape** practice sandbox. It discovers books from the first three catalogue pages, visits their detail pages, extracts and normalizes data, validates records, caches HTML, and writes JSON output plus a run report.

## Target classification

- **Target:** https://books.toscrape.com/
- **Why this target:** Books to Scrape is a public practice sandbox for scraping exercises.
- **Scope:** The first three catalogue pages and the book detail pages linked from them (expected: 60 unique books).
- **Data collected:** title, product URL, displayed price, availability, star rating, description when present, source catalogue URL, and fetch timestamp.
- **Robots check:** Record the actual result you observed at https://books.toscrape.com/robots.txt before running. Do not claim permission from a missing robots file.
- **Classification:** This is a purpose-built public practice sandbox, and the scraper is limited to the assignment's three-page scope.

I will not reuse this code on another site without checking its rules and terms first.

## Requirements

- Node.js 20+
- npm
- Internet connection for the initial uncached run

## Install and run

```bash
npm install
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set `SCRAPER_USER_AGENT` to identify your public GitHub repository. Then run:

```bash
npm start
```

The script writes `output/books.json`, `output/errors.json`, `output/failed-pages.json`, and `output/run-report.json`. Downloaded HTML is cached in `cache/`. A subsequent run should reuse the cache and still produce 60 unique book records.

## Record schema

| Field | Type | Meaning |
|---|---|---|
| `title` | string | Book title |
| `product_url` | absolute HTTPS URL | Detail-page URL |
| `price_text` | string | Original displayed price |
| `availability_text` | string | Original availability text |
| `rating_text` | string | Star-rating word |
| `description` | string or null | Description when present |
| `source_page` | absolute HTTPS URL | Catalogue page that linked to the book |
| `fetched_at` | ISO timestamp | Extraction time |
| `price_gbp` | number | Normalized numeric price |

Zod validates each normalized record. Invalid records go to `errors.json`; fetch failures go to `failed-pages.json`.

## Politeness and failure handling

- Sends an identifying User-Agent.
- Uses a 10-second request timeout.
- Waits at least 500 ms between real network requests.
- Checks HTTP status before parsing and accepts only status 200.
- Caches HTML locally.
- Retries a timeout/network failure or HTTP 5xx once; does not retry 403 or 404.
- Processes detail pages independently so one broken page does not stop the run.
- Deduplicates by product URL.

## Failure-handling test

Temporarily set `INJECT_BROKEN_URL=true` in `.env`, run `npm start`, and verify that the process finishes with the 60 good records and one failed page. Then set it back to `false` and run normally.

## Actual run evidence

After running locally, paste the real contents of `output/run-report.json` here. Do not invent the values.

```json
PASTE YOUR REAL RUN-REPORT.JSON HERE
```

## Why no browser was needed

The required book data is present in the HTML returned by the server. A browser would add overhead without providing additional data for this assignment.

## Limitations

The scraper depends on the current Books to Scrape HTML selectors. If the markup changes, selectors may need updating. Cached HTML may become stale until deleted.

## Ethics note

Use an official API when one exists. Never bypass logins, paywalls, or blocks. Collect only the data needed for the stated purpose, respect site rules, identify the scraper honestly, and keep request rates low.

## Example output

A successful normal run should produce 60 unique records in `output/books.json`. Commit one sample output and the real run report, not cached HTML.
