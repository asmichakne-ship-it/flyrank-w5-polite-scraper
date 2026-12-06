import * as cheerio from "cheerio";
import { BASE_URL, CATALOGUE_PAGE_LIMIT, FIRST_CATALOGUE_URL } from "./config.js";
import { fetchHtml } from "./cache.js";
import { bookSchema, normalizePrice } from "./schema.js";

function cleanText(value) {
  return value?.replace(/\\s+/g, " ").trim() ?? "";
}

export async function discoverBooks() {
  const discovered = new Map();
  let catalogueUrl = FIRST_CATALOGUE_URL;
  let cataloguePages = 0;

  while (catalogueUrl && cataloguePages < CATALOGUE_PAGE_LIMIT) {
    const { html } = await fetchHtml(catalogueUrl);
    const $ = cheerio.load(html);
    cataloguePages += 1;

    $("article.product_pod h3 a").each((_, element) => {
      const href = $(element).attr("href");
      if (!href) return;
      const productUrl = new URL(href, catalogueUrl).href;
      if (!discovered.has(productUrl)) discovered.set(productUrl, catalogueUrl);
    });

    const nextHref = $("li.next a").attr("href");
    catalogueUrl = nextHref ? new URL(nextHref, catalogueUrl).href : null;
  }

  return {
    cataloguePages,
    books: [...discovered.entries()].map(([url, sourcePage]) => ({ url, sourcePage }))
  };
}

function extractRating($) {
  const classes = ($("p.star-rating").attr("class") || "").split(/\\s+/);
  return classes.find((name) => ["One", "Two", "Three", "Four", "Five"].includes(name)) || "";
}

export function extractRawBook(html, productUrl, sourcePage) {
  const $ = cheerio.load(html);
  const title = cleanText($(".product_main h1").first().text());
  const priceText = cleanText($(".product_main .price_color").first().text());
  const availabilityText = cleanText($(".product_main .availability").first().text());
  const ratingText = extractRating($);
  const descriptionText = cleanText($("#product_description").next("p").text());

  return {
    title,
    product_url: productUrl,
    price_text: priceText,
    availability_text: availabilityText,
    rating_text: ratingText,
    description: descriptionText || null,
    source_page: sourcePage,
    fetched_at: new Date().toISOString()
  };
}

export async function scrapeBook(book) {
  const { html } = await fetchHtml(book.url);
  const raw = extractRawBook(html, book.url, book.sourcePage);
  let priceGbp;
  try {
    priceGbp = normalizePrice(raw.price_text);
  } catch (error) {
    error.invalidRecord = raw;
    throw error;
  }

  const normalized = { ...raw, price_gbp: priceGbp };
  try {
    return bookSchema.parse(normalized);
  } catch (error) {
    error.invalidRecord = normalized;
    throw error;
  }
}

export function addBrokenTestUrl(books) {
  return [...books, {
    url: new URL("this-book-does-not-exist-for-the-assignment-test.html", BASE_URL).href,
    sourcePage: FIRST_CATALOGUE_URL
  }];
}
