import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema, extractedScopeSchema, marketResearchResultSchema } from "../schemas";
import type { AiProvider } from "../types";

function parseJson(text: string) {
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) {
    throw new Error("OpenRouter response did not contain JSON.");
  }
  return JSON.parse(match[0]) as unknown;
}

function parseMarketResearchJson(value: unknown) {
  const data = Array.isArray(value) ? value : (value as { results?: unknown } | null)?.results;
  return marketResearchResultSchema.array().parse(data);
}

function marketResearchCheckedAt() {
  return new Date().toISOString();
}

export function createOpenRouterProvider(): AiProvider {
  async function chatJson(prompt: string) {
    const apiKey = requireServerEnv("OPENROUTER_API_KEY");
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" }
      })
    });
    if (!response.ok) {
      throw new Error(`OpenRouter request failed: ${response.status}`);
    }
    const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return parseJson(json.choices?.[0]?.message?.content ?? "{}");
  }

  async function webSearchJson(prompt: string) {
    const apiKey = requireServerEnv("OPENROUTER_API_KEY");
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MARKET_RESEARCH_MODEL || process.env.OPENROUTER_MODEL || "openai/gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        tools: [
          {
            type: "openrouter:web_search",
            search_context_size: process.env.AI_MARKET_SEARCH_CONTEXT_SIZE || "medium",
            max_total_results: 20
          }
        ],
        response_format: { type: "json_object" }
      })
    });
    if (!response.ok) {
      throw new Error(`OpenRouter market research request failed: ${response.status}`);
    }
    const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return parseJson(json.choices?.[0]?.message?.content ?? "{}");
  }

  return {
    name: "openrouter",
    async extractScope(input) {
      return extractedScopeSchema.parse(await chatJson(`Extract RFQ/client scope JSON only. Do not invent missing values.\n${input.content}`));
    },
    async generateEmail(input) {
      return emailDraftSchema.parse(
        await chatJson(`Return JSON with recipient, subject and body for ${input.documentType} ${input.documentNumber}, recipient ${input.recipient}, total ${input.total}.`)
      );
    },
    async researchPrices(input) {
      return parseMarketResearchJson(
        await webSearchJson(
          `Use deep web search to research current South African supplier market prices for these quotation line items.

Return JSON only in this exact shape: {"results":[{"itemId":"","manufacturerName":null,"supplierName":"","productName":"","priceCents":0,"currency":"ZAR","productUrl":"https://example.com","vatIncluded":null,"availability":null,"notes":null,"bestOptionReason":null,"checkedAt":"${marketResearchCheckedAt()}","recommendationStatus":"recommended"}]}.

Rules:
- Use only real supplier/product URLs found through web search.
- Search multiple South African supplier/manufacturer websites where possible.
- Prefer South African suppliers and ZAR prices.
- Include itemId exactly when provided.
- Do not invent prices, URLs, VAT status, manufacturer names, or availability.
- If VAT is unclear, set vatIncluded to null.
- If the exact item is not available, return the closest comparable substitute, set recommendationStatus to "possible", and explain the difference in notes.
- Return at most one best option per item.

Items:
${input.query}`
        )
      );
    }
  };
}
