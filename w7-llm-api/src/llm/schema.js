import { z } from "zod";

export const categories = [
  "fiction", "mystery", "romance", "history", "science",
  "travel", "biography", "poetry", "children", "other"
];

export const qualityFlagValues = [
  "missing_description", "unusual_price", "unclear_category", "limited_availability"
];

export const inputSchema = z.object({
  title: z.string().trim().min(1, "title is required").max(200, "title must be at most 200 characters"),
  price_gbp: z.number().finite().nonnegative("price_gbp must be non-negative"),
  availability_text: z.string().trim().min(1, "availability_text is required").max(120),
  description: z.string().max(2000).nullable().optional()
}).strict();

export const outputSchema = z.object({
  category: z.enum(categories),
  summary: z.string().trim().min(1).max(240),
  quality_flags: z.array(z.enum(qualityFlagValues)).max(4)
}).strict();

export const fallbackResult = {
  category: "other",
  summary: "Enrichment is currently disabled; no model-generated summary is available.",
  quality_flags: ["unclear_category"]
};
