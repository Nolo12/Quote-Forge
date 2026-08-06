import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema, extractedScopeSchema, marketResearchResultSchema } from "../schemas";
import type { AiProvider } from "../types";

function parseJson(text: string) {
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) {
    throw new Error("OpenAI response did not contain JSON.");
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

async function openAiJson(prompt: string, options?: { webSearch?: boolean; model?: string }) {
  const apiKey = requireServerEnv("OPENAI_API_KEY");
  const model = options?.model || process.env.OPENAI_TEXT_MODEL || "gpt-5-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      ...(options?.webSearch
        ? {
            tools: [
              {
                type: "web_search_preview",
                search_context_size: process.env.AI_MARKET_SEARCH_CONTEXT_SIZE || "medium",
                user_location: {
                  type: "approximate",
                  country: "ZA",
                  timezone: "Africa/Johannesburg"
                }
              }
            ]
          }
        : {}),
      input: prompt,
      text: {
        format: {
          type: "json_object"
        }
      }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed: ${response.status}`);
  }

  const json = (await response.json()) as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
  const text = json.output_text ?? json.output?.flatMap((item) => item.content ?? []).map((content) => content.text).filter(Boolean).join("\n") ?? "";
  return parseJson(text);
}

export function createOpenAiProvider(): AiProvider {
  return {
    name: "openai",
    async extractScope(input) {
      return extractedScopeSchema.parse(
        await openAiJson(
          `Extract RFQ/client scope JSON only. Do not invent missing values. Return this JSON shape: {"client_name":"","client_email":"","client_phone":"","client_address":"","rfq_number":"","items":[{"description":"","quantity":1,"unit":"each"}]}\n\n${input.content}`
        )
      );
    },
    async generateEmail(input) {
      return emailDraftSchema.parse(
        await openAiJson(`Return JSON with recipient, subject and body for ${input.documentType} ${input.documentNumber}, recipient ${input.recipient}, total ${input.total}.`)
      );
    },
    async researchPrices(input) {
      return parseMarketResearchJson(
        await openAiJson(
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
${input.query}`,
          {
            webSearch: true,
            model: process.env.OPENAI_MARKET_RESEARCH_MODEL || process.env.OPENAI_TEXT_MODEL || "gpt-5-mini"
          }
        )
      );
    }
  };
}
