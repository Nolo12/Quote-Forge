// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const researchPricesMock = vi.fn();
let mockUser: { id: string } | null = { id: "user-1" };

vi.mock("@/lib/ai", () => ({
  researchPrices: researchPricesMock
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockUser } })
    },
    from: () => ({
      insert: async () => ({ error: null })
    })
  })
}));

describe("research prices route", () => {
  beforeEach(() => {
    mockUser = { id: "user-1" };
    researchPricesMock.mockReset();
  });

  it("rejects unauthenticated users", async () => {
    mockUser = null;
    const { POST } = await import("@/app/api/ai/research-prices/route");

    const response = await POST(new Request("http://test.local/api/ai/research-prices", { method: "POST", body: "{}" }));

    expect(response.status).toBe(401);
  });

  it("rejects empty query and items", async () => {
    const { POST } = await import("@/app/api/ai/research-prices/route");

    const response = await POST(new Request("http://test.local/api/ai/research-prices", { method: "POST", body: JSON.stringify({ items: [{ id: "1", description: "" }] }) }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("Search query");
  });

  it("accepts item list research payload", async () => {
    researchPricesMock.mockResolvedValue({
      provider: "gemini",
      data: [
        {
          itemId: "item-1",
          manufacturerName: "Maker",
          supplierName: "Supplier",
          productName: "Safety Boots",
          priceCents: 79900,
          currency: "ZAR",
          productUrl: "https://example.com/boots",
          vatIncluded: true,
          availability: "In stock",
          notes: "Confirm size availability.",
          bestOptionReason: "Best balance of price and availability.",
          checkedAt: new Date().toISOString(),
          recommendationStatus: "recommended"
        }
      ]
    });
    const { POST } = await import("@/app/api/ai/research-prices/route");

    const response = await POST(
      new Request("http://test.local/api/ai/research-prices", {
        method: "POST",
        body: JSON.stringify({ items: [{ id: "item-1", description: "Safety boots", quantity: 2, unit: "pair" }] })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(researchPricesMock).toHaveBeenCalledWith(
      { query: expect.stringContaining("itemId: item-1") },
      expect.objectContaining({ userId: "user-1" })
    );
    expect(body.data[0]).toMatchObject({
      itemId: "item-1",
      manufacturerName: "Maker",
      bestOptionReason: "Best balance of price and availability."
    });
  });

  it("returns a friendly manual fallback message when research providers fail", async () => {
    researchPricesMock.mockRejectedValue(new Error("Browser Use authentication failed. Check the API key in Settings."));
    const { POST } = await import("@/app/api/ai/research-prices/route");

    const response = await POST(
      new Request("http://test.local/api/ai/research-prices", {
        method: "POST",
        body: JSON.stringify({ items: [{ id: "item-1", description: "Safety boots" }] })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({
      error: "Browser Use is not configured correctly. Check the API key in Settings.",
      manualFallback: true
    });
  });
});
