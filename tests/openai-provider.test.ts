// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("OpenAI provider", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("OPENAI_TEXT_MODEL", "gpt-5-mini");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("extracts pasted scope JSON through OpenAI without a real network call", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        output_text: JSON.stringify({
          client_name: "Client",
          rfq_number: "RFQ-1",
          items: [{ description: "Work", quantity: 2, unit: "each" }]
        })
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    const { createOpenAiProvider } = await import("@/lib/ai/providers/openai");
    const provider = createOpenAiProvider();
    const result = await provider.extractScope?.({ content: "Client RFQ for 2 work items" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.openai.com/v1/responses",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-key"
        })
      })
    );
    expect(result).toMatchObject({
      client_name: "Client",
      rfq_number: "RFQ-1",
      items: [{ description: "Work", quantity: 2, unit: "each" }]
    });
  });
});
