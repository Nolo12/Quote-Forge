import "server-only";
import { z } from "zod";
import { decryptSecret } from "@/lib/security/encryption";

const browserUseSettingsSchema = z.object({
  encrypted_api_key: z.string().min(1).nullable().optional(),
  enabled: z.boolean().default(true),
  model: z.string().min(1).default("bu-mini"),
  max_cost_usd: z.coerce.number().min(0).default(0.1),
  proxy_country_code: z.string().trim().toLowerCase().min(2).max(2).default("za")
});

type SupabaseReader = {
  from: (table: "ai_provider_settings") => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => {
          maybeSingle: () => PromiseLike<{ data: unknown; error: { message: string } | null }>;
        };
      };
    };
  };
};

export type BrowserUseSettingsContext = {
  supabase?: SupabaseReader;
  userId?: string;
};

export type BrowserUseSettings = {
  apiKey: string;
  model: string;
  maxCostUsd: string;
  proxyCountryCode: string;
};

export async function getBrowserUseSettings(input?: BrowserUseSettingsContext): Promise<BrowserUseSettings | null> {
  if (input?.supabase && input.userId) {
    const { data, error } = await input.supabase
      .from("ai_provider_settings")
      .select("encrypted_api_key,enabled,model,max_cost_usd,proxy_country_code")
      .eq("user_id", input.userId)
      .eq("provider_key", "browser_use")
      .maybeSingle();
    if (error) {
      if (!process.env.BROWSER_USE_API_KEY) {
        throw new Error("Browser Use provider settings are not available. Apply the Supabase migration or set BROWSER_USE_API_KEY.");
      }
    }
    if (!error && data) {
      const parsed = browserUseSettingsSchema.parse(data);
      if (!parsed.enabled || !parsed.encrypted_api_key) {
        return null;
      }
      let apiKey = "";
      try {
        apiKey = decryptSecret(parsed.encrypted_api_key);
      } catch {
        throw new Error("Browser Use key cannot be decrypted. Check AI_SETTINGS_ENCRYPTION_KEY, then save a fresh Browser Use key in Settings.");
      }
      return {
        apiKey,
        model: parsed.model,
        maxCostUsd: parsed.max_cost_usd.toFixed(2),
        proxyCountryCode: parsed.proxy_country_code
      };
    }
  }

  if (process.env.BROWSER_USE_API_KEY) {
    return {
      apiKey: process.env.BROWSER_USE_API_KEY,
      model: process.env.BROWSER_USE_MODEL || "bu-mini",
      maxCostUsd: process.env.BROWSER_USE_MAX_COST_USD || "0.10",
      proxyCountryCode: (process.env.BROWSER_USE_PROXY_COUNTRY || "za").toLowerCase()
    };
  }

  return null;
}
