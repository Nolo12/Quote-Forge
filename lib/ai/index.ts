import "server-only";
import { runWithFallback } from "./fallback";
import { createGeminiProvider } from "./providers/gemini";
import { createGroqProvider } from "./providers/groq";
import { createOpenRouterProvider } from "./providers/openrouter";
import { createOpenAiProvider } from "./providers/openai";
import { createBrowserUseProvider } from "./providers/browser-use";
import { getBrowserUseSettings, type BrowserUseSettingsContext } from "./provider-settings";
import { logAiUsage } from "./usage";
import type { AiOperation, AiProvider } from "./types";

type AiContext = {
  supabase?: Parameters<typeof logAiUsage>[0]["supabase"] & BrowserUseSettingsContext["supabase"];
  userId?: string;
};

const providerFactories = {
  gemini: () => (process.env.GEMINI_API_KEY ? createGeminiProvider() : null),
  groq: () => (process.env.GROQ_API_KEY ? createGroqProvider() : null),
  openrouter: () => (process.env.OPENROUTER_API_KEY ? createOpenRouterProvider() : null),
  openai: () => (process.env.OPENAI_API_KEY ? createOpenAiProvider() : null),
  browser_use: () => null
} satisfies Record<AiProvider["name"], () => AiProvider | null>;

function providerNames(order?: string) {
  return (order ?? "gemini,groq,openrouter,openai")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter((name): name is AiProvider["name"] => name === "gemini" || name === "groq" || name === "openrouter" || name === "openai" || name === "browser_use");
}

function configuredProviders(order?: string) {
  const uniqueNames = [...new Set(providerNames(order).filter((name) => name !== "browser_use"))];
  return uniqueNames.map((name) => providerFactories[name]()).filter((provider): provider is AiProvider => Boolean(provider));
}

async function configuredMarketResearchProviders(context?: AiContext) {
  const uniqueNames = [...new Set(providerNames(process.env.AI_MARKET_RESEARCH_PROVIDER_ORDER || "browser_use,openrouter,openai,gemini"))];
  const providers: AiProvider[] = [];

  for (const name of uniqueNames) {
    if (name === "browser_use") {
      try {
        const settings = await getBrowserUseSettings({ supabase: context?.supabase, userId: context?.userId });
        if (settings) {
          providers.push(createBrowserUseProvider(settings));
        }
      } catch {
        continue;
      }
      continue;
    }
    const provider = providerFactories[name]();
    if (provider?.researchPrices) {
      providers.push(provider);
    }
  }

  return providers;
}

function providersOrManual(order?: string) {
  const providers = configuredProviders(order);
  if (providers.length === 0) {
    throw new Error("No AI provider is configured. Continue with the manual workflow.");
  }
  return providers;
}

function modelFor(provider: AiProvider["name"], operation: AiOperation) {
  if (provider === "gemini") {
    if (operation === "extract-scope-document" || operation === "extract-letterhead") return process.env.GEMINI_VISION_MODEL || process.env.GEMINI_TEXT_MODEL;
    if (operation === "research-prices") return process.env.GEMINI_SEARCH_MODEL || process.env.GEMINI_TEXT_MODEL;
    return process.env.GEMINI_TEXT_MODEL;
  }
  if (provider === "groq") return process.env.GROQ_TEXT_MODEL || "llama-3.3-70b-versatile";
  if (provider === "openai") {
    if (operation === "research-prices") return process.env.OPENAI_MARKET_RESEARCH_MODEL || process.env.OPENAI_TEXT_MODEL || "gpt-5-mini";
    return process.env.OPENAI_TEXT_MODEL || "gpt-5-mini";
  }
  if (provider === "browser_use") return process.env.BROWSER_USE_MODEL || "bu-mini";
  if (provider === "openrouter" && operation === "research-prices") return process.env.OPENROUTER_MARKET_RESEARCH_MODEL || process.env.OPENROUTER_MODEL || "openai/gpt-oss-20b";
  return process.env.OPENROUTER_MODEL || "openai/gpt-oss-20b";
}

function usageLogger(context: AiContext | undefined, operation: AiOperation) {
  return (attempt: { provider: AiProvider["name"]; successful: boolean; inputUnits?: number; outputUnits?: number; errorCode?: string }) =>
    logAiUsage({
      ...attempt,
      supabase: context?.supabase,
      userId: context?.userId,
      operation,
      model: modelFor(attempt.provider, operation)
    });
}

function estimateUnits(value: unknown) {
  return Math.ceil(JSON.stringify(value ?? "").length / 4);
}

function classifyError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("quota") || message.includes("rate") || message.includes("429")) return "quota_or_rate_limit";
  if (message.includes("401") || message.includes("403") || message.includes("api key") || message.includes("auth")) return "auth_or_config";
  if (message.includes("fetch failed") || message.includes("network") || message.includes("timed out") || message.includes("timeout")) return "provider_unavailable";
  if (message.includes("json") || message.includes("schema") || message.includes("parse")) return "invalid_response";
  return "provider_error";
}

export function extractLetterhead(input: { mimeType?: string; content: string }, context?: AiContext) {
  return runWithFallback(providersOrManual("gemini,groq,openrouter"), "extractLetterhead", input, usageLogger(context, "extract-letterhead"));
}

export function extractScope(input: { content: string }, context?: AiContext) {
  return runWithFallback(providersOrManual(process.env.AI_TEXT_PROVIDER_ORDER || "groq,openrouter,openai,gemini"), "extractScope", input, usageLogger(context, "extract-scope"));
}

export async function extractScopeDocument(input: { mimeType: "application/pdf"; base64: string }, context?: AiContext) {
  if ((process.env.AI_PDF_PROVIDER || "gemini") !== "gemini") {
    throw new Error("PDF scope extraction currently supports Gemini only. Continue with pasted text or manual entry.");
  }
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini is required for PDF scope extraction. Continue with the manual workflow.");
  }

  const provider = createGeminiProvider();
  if (!provider.extractScopeDocument) {
    throw new Error("Gemini PDF scope extraction is not available. Continue with the manual workflow.");
  }

  try {
    const data = await provider.extractScopeDocument(input);
    await logAiUsage({
      supabase: context?.supabase,
      userId: context?.userId,
      operation: "extract-scope-document",
      provider: provider.name,
      model: modelFor(provider.name, "extract-scope-document"),
      successful: true,
      inputUnits: estimateUnits(input),
      outputUnits: estimateUnits(data)
    });
    return { provider: provider.name, data };
  } catch (error) {
    await logAiUsage({
      supabase: context?.supabase,
      userId: context?.userId,
      operation: "extract-scope-document",
      provider: provider.name,
      model: modelFor(provider.name, "extract-scope-document"),
      successful: false,
      inputUnits: estimateUnits(input),
      errorCode: classifyError(error)
    });
    throw error;
  }
}

export async function researchPrices(input: { query: string }, context?: AiContext) {
  const providers = await configuredMarketResearchProviders(context);
  if (providers.length === 0) {
    throw new Error("Configure Browser Use, OpenRouter, OpenAI, or Gemini to use market research.");
  }
  return runWithFallback(providers, "researchPrices", input, usageLogger(context, "research-prices"));
}

export function generateEmail(input: { recipient: string; documentNumber: string; total: string; documentType: string }, context?: AiContext) {
  return runWithFallback(providersOrManual(process.env.AI_TEXT_PROVIDER_ORDER || "groq,openrouter,openai,gemini"), "generateEmail", input, usageLogger(context, "generate-email"));
}
