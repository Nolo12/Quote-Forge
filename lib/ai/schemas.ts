import { z } from "zod";

export const extractedLetterheadSchema = z.object({
  company_name: z.string().optional(),
  reg_no: z.string().optional(),
  csd_number: z.string().optional(),
  vat_number: z.string().optional(),
  address: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  website: z.string().url().optional(),
  banking_details: z.record(z.string(), z.string()).default({})
});

export const extractedScopeSchema = z.object({
  client_name: z.string().optional(),
  client_email: z.string().email().optional(),
  client_phone: z.string().optional(),
  client_address: z.string().optional(),
  rfq_number: z.string().optional(),
  items: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.number().positive().default(1),
        unit: z.string().default("each")
      })
    )
    .default([])
});

export const marketResearchResultSchema = z.object({
  itemId: z.string().optional(),
  manufacturerName: z.string().nullable().default(null),
  supplierName: z.string().min(1),
  productName: z.string().min(1),
  priceCents: z.number().int().min(0),
  currency: z.string().default("ZAR"),
  productUrl: z.string().url(),
  vatIncluded: z.boolean().nullable().default(null),
  availability: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  bestOptionReason: z.string().nullable().default(null),
  checkedAt: z.string().datetime(),
  recommendationStatus: z
    .preprocess((value) => {
      if (typeof value !== "string") return value;
      const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
      if (["not_recommended", "notrecommended", "avoid", "poor", "reject"].includes(normalized)) return "not_recommended";
      if (["recommended", "exact", "best", "preferred", "primary", "top", "strong_match"].includes(normalized)) return "recommended";
      if (["possible", "alternative", "alternate", "acceptable", "ok", "secondary", "partial", "similar"].includes(normalized)) return "possible";
      return "possible";
    }, z.enum(["recommended", "possible", "not_recommended"]))
    .default("possible")
});

export const emailDraftSchema = z.object({
  recipient: z.string().email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  senderAddress: z.string().email().optional()
});

export type ExtractedLetterhead = z.infer<typeof extractedLetterheadSchema>;
export type ExtractedScope = z.infer<typeof extractedScopeSchema>;
export type MarketResearchResult = z.infer<typeof marketResearchResultSchema>;
export type EmailDraft = z.infer<typeof emailDraftSchema>;
