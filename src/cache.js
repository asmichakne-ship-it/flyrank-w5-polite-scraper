import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  CACHE_DIR,
  MIN_REQUEST_GAP_MS,
  REQUEST_TIMEOUT_MS,
  USER_AGENT
} from "./config.js";

const metrics = { pagesFetched: 0, cacheHits: 0 };
let lastNetworkRequestAt = 0;

function cachePathFor(url) {
  const key = createHash("sha256").update(url).digest("hex");
  return path.join(CACHE_DIR, `${key}.html`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForPoliteGap() {
  const elapsed = Date.now() - lastNetworkRequestAt;
  const remaining = MIN_REQUEST_GAP_MS - elapsed;
  if (lastNetworkRequestAt > 0 && remaining > 0) await sleep(remaining);
}

export function getFetchMetrics() {
  return { ...metrics };
}

export async function fetchHtml(url, { useCache = true } = {}) {
  const filePath = cachePathFor(url);

  if (useCache) {
    try {
      const html = await fs.readFile(filePath, "utf8");
      metrics.cacheHits += 1;
      return { html, fromCache: true };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await waitForPoliteGap();
    lastNetworkRequestAt = Date.now();

    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if (response.status !== 200) {
        const error = new Error(`HTTP ${response.status} for ${url}`);
        error.status = response.status;
        if (response.status >= 500 && response.status <= 599 && attempt === 1) {
          lastError = error;
          await sleep(1_000);
          continue;
        }
        throw error;
      }

      const html = await response.text();
      await fs.mkdir(CACHE_DIR, { recursive: true });
      await fs.writeFile(filePath, html, "utf8");
      metrics.pagesFetched += 1;
      return { html, fromCache: false };
    } catch (error) {
      lastError = error;
      const isHttpError = Number.isInteger(error.status);
      const isRetryable = !isHttpError || (error.status >= 500 && error.status <= 599);
      if (attempt === 1 && isRetryable) {
        await sleep(1_000);
        continue;
      }
      throw error;
    }
  }

  throw lastError ?? new Error(`Could not fetch ${url}`);
}
