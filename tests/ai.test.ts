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
        name: "groq",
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
      provider: "groq",
      data: { recipient: "client@example.com", subject: "Quotation", body: "Please review." }
    });
    expect(attempts).toMatchObject([
      { provider: "gemini", successful: false, errorCode: "quota_or_rate_limit" },
      { provider: "groq", successful: true }
    ]);
  });
});
