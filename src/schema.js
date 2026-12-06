import { z } from "zod";

export const bookSchema = z.object({
  title: z.string().min(1),
  product_url: z.string().url().startsWith("https://"),
  price_text: z.string().min(1),
  availability_text: z.string().min(1),
  rating_text: z.string().min(1),
  description: z.string().nullable(),
  source_page: z.string().url().startsWith("https://"),
  fetched_at: z.string().datetime(),
  price_gbp: z.number().nonnegative()
});

export function normalizePrice(priceText) {
  const cleaned = priceText.replace(/[£,\s]/g, "");
  const price = Number(cleaned);
  if (!Number.isFinite(price)) throw new Error(`Could not normalize price: ${priceText}`);
  return price;
}
