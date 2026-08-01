// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("market research routing", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("BROWSER_USE_API_KEY", "browser-key");
    vi.stubEnv("BROWSER_USE_MODEL", "bu-mini");
    vi.stubEnv("BROWSER_USE_MAX_COST_USD", "0.10");
    vi.stubEnv("BROWSER_USE_PROXY_COUNTRY", "za");
    vi.stubEnv("AI_MARKET_RESEARCH_PROVIDER_ORDER", "browser_use,gemini");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("uses Browser Use before Gemini when market research is configured", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "session-1",
        status: "finished",
        isTaskSuccessful: true,
        output: [
          {
            itemId: "item-1",
            supplierName: "Supplier",
            productName: "Safety Boots",
            priceCents: 79900,
            currency: "ZAR",
            productUrl: "https://example.com/boots",
            checkedAt: new Date().toISOString(),
            recommendationStatus: "recommended"
          }
        ]
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    const { researchPrices } = await import("@/lib/ai");
    const result = await researchPrices({ query: "1. itemId: item-1; description: Safety boots" });

    expect(result.provider).toBe("browser_use");
    expect(fetchMock).toHaveBeenCalledWith("https://api.browser-use.com/api/v3/sessions", expect.any(Object));
  });

  it("falls back to the Browser Use env key when provider settings table is unavailable", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "session-1",
        status: "finished",
        isTaskSuccessful: true,
        output: [
          {
            supplierName: "Supplier",
            productName: "Safety Gloves",
            priceCents: 12900,
            productUrl: "https://example.com/gloves",
            checkedAt: new Date().toISOString(),
            recommendationStatus: "recommended"
          }
        ]
      })
    });
    vi.stubGlobal("fetch", fetchMock);
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: { message: 'relation "ai_provider_settings" does not exist' } })
            })
          })
        }),
        insert: async () => ({ error: null })
      })
    };

    const { researchPrices } = await import("@/lib/ai");
    const result = await researchPrices({ query: "Safety gloves" }, { supabase, userId: "user-1" });

    expect(result.provider).toBe("browser_use");
  });
});
