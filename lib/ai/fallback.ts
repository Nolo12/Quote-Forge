import type { AiProvider, AiUsageLogger } from "./types";

function estimateUnits(value: unknown) {
  return Math.ceil(JSON.stringify(value ?? "").length / 4);
}

function errorCode(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("quota") || message.includes("rate") || message.includes("429")) return "quota_or_rate_limit";
  if (message.includes("401") || message.includes("403") || message.includes("api key") || message.includes("auth")) return "auth_or_config";
  if (message.includes("fetch failed") || message.includes("network") || message.includes("timed out") || message.includes("timeout")) return "provider_unavailable";
  if (message.includes("json") || message.includes("schema") || message.includes("parse")) return "invalid_response";
  return "provider_error";
}

function usageFrom(data: unknown) {
  const usage = (data as { __usage?: { inputUnits?: number; outputUnits?: number; totalCostUsd?: number; providerSessionId?: string } } | null)?.__usage;
  return usage ?? {};
}

function itemIdsFrom(input: unknown) {
  const query = (input as { query?: unknown } | null)?.query;
  if (typeof query !== "string") return [];
  return [...query.matchAll(/itemId:\s*([^;\n]+)/gi)].map((match) => match[1]?.trim()).filter(Boolean);
}

function assertUsableResult(operation: keyof Omit<AiProvider, "name">, input: unknown, data: unknown) {
  if (operation !== "researchPrices" || !Array.isArray(data)) return;
  if (data.length === 0) {
    throw new Error("No supplier options returned by provider.");
  }
  const itemIds = itemIdsFrom(input);
  if (itemIds.length === 0) return;
  const resultItemIds = new Set(
    data
      .map((result) => (result as { itemId?: unknown }).itemId)
      .filter((itemId): itemId is string => typeof itemId === "string" && itemId.trim().length > 0)
      .map((itemId) => itemId.trim())
  );
  if (resultItemIds.size > 0 && !itemIds.some((itemId) => resultItemIds.has(itemId))) {
    throw new Error("No matched supplier options returned by provider.");
  }
}

export async function runWithFallback<T>(
  providers: AiProvider[],
  operation: keyof Omit<AiProvider, "name">,
  input: unknown,
  logger?: AiUsageLogger
): Promise<{ provider: string; data: T }> {
  const errors: string[] = [];
  const inputUnits = estimateUnits(input);

  for (const provider of providers) {
    const handler = provider[operation] as ((value: unknown) => Promise<T>) | undefined;
    if (!handler) {
      continue;
    }
    try {
      const data = await handler(input);
      assertUsableResult(operation, input, data);
      await logger?.({
        provider: provider.name,
        successful: true,
        inputUnits: usageFrom(data).inputUnits ?? inputUnits,
        outputUnits: usageFrom(data).outputUnits ?? estimateUnits(data),
        totalCostUsd: usageFrom(data).totalCostUsd,
        providerSessionId: usageFrom(data).providerSessionId
      });
      return { provider: provider.name, data };
    } catch (error) {
      await logger?.({
        provider: provider.name,
        successful: false,
        inputUnits,
        errorCode: errorCode(error)
      });
      errors.push(`${provider.name}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  throw new Error(`All AI providers failed. Use the manual workflow. ${errors.join(" | ")}`);
}
