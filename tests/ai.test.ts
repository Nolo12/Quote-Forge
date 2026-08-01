import { describe, expect, it } from "vitest";
import { runWithFallback } from "@/lib/ai/fallback";
import { extractedLetterheadSchema, marketResearchResultSchema } from "@/lib/ai/schemas";
import type { AiProvider } from "@/lib/ai/types";

describe("AI validation and fallback", () => {
  it("rejects invented or malformed market URLs", () => {
    expect(() =>
      marketResearchResultSchema.parse({
        supplierName: "Supplier",
        productName: "Widget",
        priceCents: 1000,
        currency: "ZAR",
        productUrl: "not-a-url",
        checkedAt: new Date().toISOString(),
        recommendationStatus: "possible"
      })
    ).toThrow();
  });

  it("accepts item-mapped market research results with manufacturer guidance", () => {
    expect(
      marketResearchResultSchema.parse({
        itemId: "item-1",
        manufacturerName: "Maker",
        supplierName: "Supplier",
        productName: "Safety Boots",
        priceCents: 79900,
        currency: "ZAR",
        productUrl: "https://example.com/boots",
        vatIncluded: true,
        availability: "In stock",
        notes: "Confirm sizes.",
        bestOptionReason: "Best price with visible stock.",
        checkedAt: new Date().toISOString(),
        recommendationStatus: "recommended"
      })
    ).toMatchObject({
      itemId: "item-1",
      manufacturerName: "Maker",
      bestOptionReason: "Best price with visible stock."
    });
  });

  it("normalizes market recommendation status casing from AI providers", () => {
    expect(
      marketResearchResultSchema.parse({
        supplierName: "Supplier",
        productName: "Safety Gloves",
        priceCents: 12900,
        currency: "ZAR",
        productUrl: "https://example.com/gloves",
        checkedAt: new Date().toISOString(),
        recommendationStatus: "Recommended"
      }).recommendationStatus
    ).toBe("recommended");
  });

  it("normalizes market recommendation status synonyms from AI providers", () => {
    const baseResult = {
      supplierName: "Supplier",
      productName: "Safety Gloves",
      priceCents: 12900,
      currency: "ZAR",
      productUrl: "https://example.com/gloves",
      checkedAt: new Date().toISOString()
    };

    expect(marketResearchResultSchema.parse({ ...baseResult, recommendationStatus: "exact" }).recommendationStatus).toBe("recommended");
    expect(marketResearchResultSchema.parse({ ...baseResult, recommendationStatus: "alternative" }).recommendationStatus).toBe("possible");
    expect(marketResearchResultSchema.parse({ ...baseResult, recommendationStatus: "avoid" }).recommendationStatus).toBe("not_recommended");
    expect(marketResearchResultSchema.parse({ ...baseResult, recommendationStatus: "backup option" }).recommendationStatus).toBe("possible");
  });

  it("accepts partial letterhead extraction for user review", () => {
    expect(extractedLetterheadSchema.parse({ company_name: "ACME Contractors" })).toEqual({
      company_name: "ACME Contractors",
      banking_details: {}
    });
  });

  it("falls back to the next provider when one fails", async () => {
    const attempts: Array<{ provider: string; successful: boolean; errorCode?: string }> = [];
    const providers: AiProvider[] = [
      { name: "gemini", generateEmail: async () => { throw new Error("quota"); } },
      {
        name: "openai",
        generateEmail: async () => ({
          recipient: "client@example.com",
          subject: "Quotation",
          body: "Please review."
        })
      }
    ];
    await expect(runWithFallback(providers, "generateEmail", {}, (attempt) => {
      attempts.push(attempt);
    })).resolves.toEqual({
      provider: "openai",
      data: { recipient: "client@example.com", subject: "Quotation", body: "Please review." }
    });
    expect(attempts).toMatchObject([
      { provider: "gemini", successful: false, errorCode: "quota_or_rate_limit" },
      { provider: "openai", successful: true }
    ]);
  });
});
