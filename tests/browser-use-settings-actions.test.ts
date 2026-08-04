// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upsertMock = vi.fn();
const maybeSingleMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn()
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  })
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1" } }, error: null })
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: maybeSingleMock
          })
        })
      }),
      upsert: upsertMock,
      update: () => ({ eq: () => ({}) }),
      insert: () => ({ select: () => ({ single: async () => ({ data: { id: "doc-1" }, error: null }) }) })
    })
  })
}));

describe("Browser Use settings actions", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("AI_SETTINGS_ENCRYPTION_KEY", "test-encryption-key-for-browser-use-settings");
    upsertMock.mockResolvedValue({ error: null });
    maybeSingleMock.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("stores Browser Use API keys encrypted and user-owned", async () => {
    const formData = new FormData();
    formData.set("api_key", "bu_test_browser_secret_key_123456");
    formData.set("enabled", "on");
    formData.set("model", "bu-mini");
    formData.set("max_cost_usd", "0.10");
    formData.set("proxy_country_code", "za");

    const { saveBrowserUseSettings } = await import("@/app/app/actions");

    await expect(saveBrowserUseSettings(formData)).rejects.toThrow("NEXT_REDIRECT:/app/settings?success=");
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        provider_key: "browser_use",
        enabled: true,
        model: "bu-mini",
        max_cost_usd: 0.1,
        proxy_country_code: "za",
        encrypted_api_key: expect.stringMatching(/^v1:/)
      }),
      { onConflict: "user_id,provider_key" }
    );
    expect(JSON.stringify(upsertMock.mock.calls[0][0])).not.toContain("bu_test_browser_secret_key_123456");
  }, 15000);
});
