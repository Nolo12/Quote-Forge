// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("market research routing", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("BROWSER_USE_API_KEY", "browser-key");
    vi.stubEnv("BROWSER_USE_MODEL", "bu-mini");
    vi.stubEnv("BROWSER_USE_MAX_COST_USD", "0.10");
    vi.stubEnv("BROWSER_USE_PROXY_COUNTRY", "za");
    vi.stubEnv("AI_MARKET_RESEARCH_PROVIDER_ORDER", "browser_use,openrouter,openai,gemini");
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

  it("uses OpenRouter when Browser Use settings are unavailable and no env key exists", async () => {
    delete process.env.BROWSER_USE_API_KEY;
    vi.stubEnv("OPENROUTER_API_KEY", "router-key");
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
                    supplierName: "Fallback Supplier",
                    productName: "Safety Boots",
                    priceCents: 89900,
                    currency: "ZAR",
                    productUrl: "https://example.com/fallback-boots",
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
    const result = await researchPrices({ query: "1. itemId: item-1; description: Safety boots" }, { supabase, userId: "user-1" });

    expect(result.provider).toBe("openrouter");
    expect(fetchMock).toHaveBeenCalledWith("https://openrouter.ai/api/v1/chat/completions", expect.any(Object));
  });

  it("uses OpenRouter when saved Browser Use settings cannot be decrypted", async () => {
    delete process.env.BROWSER_USE_API_KEY;
    vi.stubEnv("OPENROUTER_API_KEY", "router-key");
    vi.stubEnv("AI_SETTINGS_ENCRYPTION_KEY", "test-encryption-key");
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
                    supplierName: "Fallback Supplier",
                    productName: "Safety Boots",
                    priceCents: 89900,
                    currency: "ZAR",
                    productUrl: "https://example.com/fallback-boots",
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
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  encrypted_api_key: "not-encrypted",
                  enabled: true,
                  model: "bu-mini",
                  max_cost_usd: 0.1,
                  proxy_country_code: "za"
                },
                error: null
              })
            })
          })
        }),
        insert: async () => ({ error: null })
      })
    };

    const { researchPrices } = await import("@/lib/ai");
    const result = await researchPrices({ query: "1. itemId: item-1; description: Safety boots" }, { supabase, userId: "user-1" });

    expect(result.provider).toBe("openrouter");
  });

  it("falls back to OpenRouter web search when Browser Use fails", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "router-key");
    const checkedAt = new Date().toISOString();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({})
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  results: [
                    {
                      itemId: "item-1",
                      supplierName: "Fallback Supplier",
                      productName: "Safety Boots",
                      priceCents: 89900,
                      currency: "ZAR",
                      productUrl: "https://example.com/fallback-boots",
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

    const { researchPrices } = await import("@/lib/ai");
    const result = await researchPrices({ query: "1. itemId: item-1; description: Safety boots" });

    expect(result.provider).toBe("openrouter");
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.browser-use.com/api/v3/sessions", expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://openrouter.ai/api/v1/chat/completions", expect.any(Object));
  });

  it("falls back to another provider when Browser Use returns no matched supplier options", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "router-key");
    const checkedAt = new Date().toISOString();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: "session-1",
          status: "finished",
          isTaskSuccessful: true,
          output: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  results: [
                    {
                      itemId: "item-1",
                      supplierName: "Deep Search Supplier",
                      productName: "Safety Boots",
                      priceCents: 99900,
                      currency: "ZAR",
                      productUrl: "https://example.com/deep-boots",
                      checkedAt,
                      recommendationStatus: "possible"
                    }
                  ]
                })
              }
            }
          ]
        })
      });
    vi.stubGlobal("fetch", fetchMock);

    const { researchPrices } = await import("@/lib/ai");
    const result = await researchPrices({ query: "1. itemId: item-1; description: Safety boots" });
    const data = result.data as Array<{ itemId?: string; supplierName?: string }>;

    expect(result.provider).toBe("openrouter");
    expect(data[0]).toMatchObject({
      itemId: "item-1",
      supplierName: "Deep Search Supplier"
    });
  });
});
