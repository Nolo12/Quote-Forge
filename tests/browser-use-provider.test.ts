// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Browser Use provider", () => {
  beforeEach(() => {
    vi.stubEnv("BROWSER_USE_POLL_INTERVAL_MS", "1");
    vi.stubEnv("BROWSER_USE_POLL_TIMEOUT_MS", "1000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("creates a low-cost South African market research session and polls for output", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "session-1", status: "running", output: null })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: "session-1",
          status: "finished",
          isTaskSuccessful: true,
          totalInputTokens: 42,
          totalOutputTokens: 24,
          totalCostUsd: "0.03",
          output: [
            {
              itemId: "item-1",
              supplierName: "Supplier",
              productName: "Safety Boots",
              priceCents: 79900,
              currency: "ZAR",
              productUrl: "https://example.com/boots",
              checkedAt: new Date().toISOString(),
              recommendationStatus: "exact"
            }
          ]
        })
      });
    vi.stubGlobal("fetch", fetchMock);

    const { createBrowserUseProvider } = await import("@/lib/ai/providers/browser-use");
    const provider = createBrowserUseProvider({
      apiKey: "browser-key",
      model: "bu-mini",
      maxCostUsd: "0.10",
      proxyCountryCode: "za"
    });

    const result = await provider.researchPrices?.({ query: "1. itemId: item-1; description: Safety boots; quantity: 1; unit: pair" });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.browser-use.com/api/v3/sessions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "X-Browser-Use-API-Key": "browser-key" })
      })
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({
      model: "bu-mini",
      maxCostUsd: "0.10",
      proxyCountryCode: "za",
      keepAlive: false,
      enableRecording: false
    });
    expect(body.outputSchema).toMatchObject({ type: "array" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://api.browser-use.com/api/v3/sessions/session-1", expect.any(Object));
    expect(result?.[0]).toMatchObject({
      itemId: "item-1",
      recommendationStatus: "recommended"
    });
    expect((result as typeof result & { __usage?: { providerSessionId?: string; totalCostUsd?: number } })?.__usage).toMatchObject({
      providerSessionId: "session-1",
      totalCostUsd: 0.03
    });
  });

  it("returns a friendly auth error for invalid Browser Use keys", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({})
      })
    );

    const { createBrowserUseProvider } = await import("@/lib/ai/providers/browser-use");
    const provider = createBrowserUseProvider({
      apiKey: "bad-key",
      model: "bu-mini",
      maxCostUsd: "0.10",
      proxyCountryCode: "za"
    });

    await expect(provider.researchPrices?.({ query: "Safety boots" })).rejects.toThrow("Browser Use authentication failed");
  });
});
