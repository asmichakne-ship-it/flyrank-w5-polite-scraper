import fs from "node:fs/promises";
import path from "node:path";
import { OUTPUT_DIR } from "./config.js";
import { getFetchMetrics } from "./cache.js";
import { addBrokenTestUrl, discoverBooks, scrapeBook } from "./scraper.js";

async function writeJson(fileName, value) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(path.join(OUTPUT_DIR, fileName), `${JSON.stringify(value, null, 2)}\\n`, "utf8");
}

async function main() {
  const startedAt = new Date();
  const startMs = Date.now();
  console.log("Starting polite Books to Scrape run...");

  const { cataloguePages, books: discoveredBooks } = await discoverBooks();
  const uniqueBooks = [...new Map(discoveredBooks.map((book) => [book.url, book])).values()];
  console.log(`catalogue_pages=${cataloguePages}`);
  console.log(`discovered=${discoveredBooks.length}`);
  console.log(`unique_urls=${uniqueBooks.length}`);

  const booksToProcess = process.env.INJECT_BROKEN_URL === "true"
    ? addBrokenTestUrl(uniqueBooks)
    : uniqueBooks;

  const validRecords = [];
  const invalidRecords = [];
  const failedPages = [];

  for (const book of booksToProcess) {
    try {
      validRecords.push(await scrapeBook(book));
    } catch (error) {
      const failure = {
        product_url: book.url,
        source_page: book.sourcePage,
        reason: error.message,
        failed_at: new Date().toISOString()
      };

      if (error.name === "ZodError" || error.invalidRecord) {
        invalidRecords.push({ record: error.invalidRecord ?? null, ...failure });
        console.error(`INVALID ${book.url}: ${error.message}`);
      } else {
        failedPages.push(failure);
        console.error(`SKIPPED ${book.url}: ${error.message}`);
      }
    }
  }

  const uniqueValidRecords = [
    ...new Map(validRecords.map((record) => [record.product_url, record])).values()
  ];

  await writeJson("books.json", uniqueValidRecords);
  await writeJson("errors.json", invalidRecords);
  await writeJson("failed-pages.json", failedPages);

  const metrics = getFetchMetrics();
  const report = {
    started_at: startedAt.toISOString(),
    finished_at: new Date().toISOString(),
    duration_ms: Date.now() - startMs,
    catalogue_pages: cataloguePages,
    discovered_urls: discoveredBooks.length,
    unique_urls: uniqueBooks.length,
    detail_pages_attempted: booksToProcess.length,
    pages_fetched: metrics.pagesFetched,
    cache_hits: metrics.cacheHits,
    valid_records: uniqueValidRecords.length,
    invalid_records: invalidRecords.length,
    failed_pages: failedPages.length
  };

  await writeJson("run-report.json", report);
  console.log(`detail_pages=${uniqueBooks.length}`);
  console.log(`valid_records=${uniqueValidRecords.length}`);
  console.log(`invalid_records=${invalidRecords.length}`);
  console.log(`failed_pages=${failedPages.length}`);
  console.log("First record:");
  console.log(JSON.stringify(uniqueValidRecords[0] ?? null, null, 2));
  console.log("Run report:");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error("Scraper stopped because a required pipeline step failed:", error.message);
  process.exitCode = 1;
});
