// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("OpenRouter provider", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("OPENROUTER_API_KEY", "router-key");
    vi.stubEnv("OPENROUTER_MARKET_RESEARCH_MODEL", "openai/gpt-5-mini");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("researches market prices through OpenRouter web search", async () => {
    const checkedAt = new Date().toISOString();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                results: [
                  {
                    itemId: "item-1",
                    supplierName: "Supplier",
                    productName: "Safety Boots",
                    priceCents: 79900,
                    currency: "ZAR",
                    productUrl: "https://example.com/boots",
                    checkedAt,
                    recommendationStatus: "recommended"
                  }
                ]
              })
            }
          }
        ]
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    const { createOpenRouterProvider } = await import("@/lib/ai/providers/openrouter");
    const provider = createOpenRouterProvider();
    const result = await provider.researchPrices?.({ query: "itemId: item-1 Safety boots" });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://openrouter.ai/api/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer router-key" })
      })
    );
    expect(body.tools).toEqual([
      expect.objectContaining({
        type: "openrouter:web_search",
        search_context_size: "medium",
        max_total_results: 20
      })
    ]);
    expect(result?.[0]).toMatchObject({
      itemId: "item-1",
      supplierName: "Supplier",
      recommendationStatus: "recommended"
    });
  });
});
