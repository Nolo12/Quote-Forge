import { marketResearchResultSchema, type MarketResearchResult } from "../schemas";
import type { AiProvider } from "../types";
import type { BrowserUseSettings } from "../provider-settings";

const browserUseResearchOutputSchema = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    properties: {
      itemId: { type: "string" },
      manufacturerName: { type: ["string", "null"] },
      supplierName: { type: "string" },
      productName: { type: "string" },
      priceCents: { type: "integer", minimum: 0 },
      currency: { type: "string" },
      productUrl: { type: "string" },
      vatIncluded: { type: ["boolean", "null"] },
      availability: { type: ["string", "null"] },
      notes: { type: ["string", "null"] },
      bestOptionReason: { type: ["string", "null"] },
      checkedAt: { type: "string" },
      recommendationStatus: { type: "string" }
    },
    required: ["supplierName", "productName", "priceCents", "productUrl", "checkedAt", "recommendationStatus"]
  }
} as const;

type BrowserUseSession = {
  id?: string;
  status?: string;
  output?: unknown;
  isTaskSuccessful?: boolean | null;
  model?: string | null;
  totalInputTokens?: number | null;
  totalOutputTokens?: number | null;
  totalCostUsd?: string | number | null;
};

type BrowserUseResultArray = MarketResearchResult[] & {
  __usage?: {
    providerSessionId?: string;
    totalCostUsd?: number;
    inputUnits?: number;
    outputUnits?: number;
  };
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pollIntervalMs() {
  return Number(process.env.BROWSER_USE_POLL_INTERVAL_MS || 3000);
}

function pollTimeoutMs() {
  return Number(process.env.BROWSER_USE_POLL_TIMEOUT_MS || 90000);
}

function normalizeOutput(output: unknown) {
  if (Array.isArray(output)) return output;
  if (typeof output === "string") {
    const match = output.match(/\[[\s\S]*\]/);
    if (!match) throw new Error("Browser Use response did not contain market research JSON.");
    return JSON.parse(match[0]) as unknown;
  }
  if (output && typeof output === "object" && "results" in output) {
    return (output as { results: unknown }).results;
  }
  return output;
}

function buildMarketResearchTask(query: string) {
  return `Deep search current South African supplier market prices for these quotation line items.

Search across multiple South African supplier/manufacturer websites where possible. Return only supplier/product options that have visible prices and real source URLs. Prefer exact matches, but if an exact item is not available, return the closest comparable substitute and explain the difference in notes. Prefer prices in ZAR. Do not invent prices, URLs, stock status, manufacturer names, or VAT status. If VAT is not clear, set vatIncluded to null. Include itemId exactly when provided.

Return at most one best option per item to keep cost low. Use recommendationStatus "possible" for close substitutes.

Items:
${query}`;
}

async function browserUseRequest(path: string, apiKey: string, init?: RequestInit) {
  const response = await fetch(`https://api.browser-use.com/api/v3${path}`, {
    ...init,
    headers: {
      "X-Browser-Use-API-Key": apiKey,
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Browser Use authentication failed. Check the API key in Settings.");
    }
    if (response.status === 402) {
      throw new Error("Browser Use billing or credit limit prevented market research.");
    }
    if (response.status === 429) {
      throw new Error("Browser Use rate limit reached. Try again later.");
    }
    throw new Error(`Browser Use request failed: ${response.status}`);
  }

  return (await response.json()) as BrowserUseSession;
}

export function createBrowserUseProvider(settings: BrowserUseSettings): AiProvider {
  async function pollSession(sessionId: string) {
    const startedAt = Date.now();
    while (Date.now() - startedAt < pollTimeoutMs()) {
      const session = await browserUseRequest(`/sessions/${sessionId}`, settings.apiKey);
      const status = String(session.status ?? "").toLowerCase();
      if (session.output !== null && session.output !== undefined) {
        return session;
      }
      if (session.isTaskSuccessful === false || ["failed", "stopped", "error"].includes(status)) {
        throw new Error("Browser Use market research failed. Continue pricing manually.");
      }
      await delay(pollIntervalMs());
    }
    throw new Error("Browser Use market research timed out. Continue pricing manually.");
  }

  return {
    name: "browser_use",
    async researchPrices(input) {
      const created = await browserUseRequest("/sessions", settings.apiKey, {
        method: "POST",
        body: JSON.stringify({
          task: buildMarketResearchTask(input.query),
          model: settings.model,
          keepAlive: false,
          maxCostUsd: settings.maxCostUsd,
          proxyCountryCode: settings.proxyCountryCode,
          outputSchema: browserUseResearchOutputSchema,
          enableScheduledTasks: false,
          enableRecording: false
        })
      });
      const sessionId = created.id;
      if (!sessionId) {
        throw new Error("Browser Use did not return a session id.");
      }

      const completed = created.output === null || created.output === undefined ? await pollSession(sessionId) : created;
      if (completed.isTaskSuccessful === false) {
        throw new Error("Browser Use market research failed. Continue pricing manually.");
      }

      const parsed = marketResearchResultSchema.array().parse(normalizeOutput(completed.output)) as BrowserUseResultArray;
      parsed.__usage = {
        providerSessionId: sessionId,
        totalCostUsd: completed.totalCostUsd === null || completed.totalCostUsd === undefined ? undefined : Number(completed.totalCostUsd),
        inputUnits: completed.totalInputTokens ?? undefined,
        outputUnits: completed.totalOutputTokens ?? undefined
      };
      return parsed;
    }
  };
}
