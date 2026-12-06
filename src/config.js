import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);
export const projectRoot = path.resolve(currentDir, "..");

export const BASE_URL = "https://books.toscrape.com/";
export const FIRST_CATALOGUE_URL = BASE_URL;
export const CATALOGUE_PAGE_LIMIT = 3;
export const MIN_REQUEST_GAP_MS = 500;
export const REQUEST_TIMEOUT_MS = 10_000;

export const USER_AGENT =
  process.env.SCRAPER_USER_AGENT ||
  "FlyRankInternship-A9/1.0 (+https://github.com/asmichakne-ship-it/flyrank-w5-polite-scraper)";

export const CACHE_DIR = path.join(projectRoot, "cache");
export const OUTPUT_DIR = path.join(projectRoot, "output");
