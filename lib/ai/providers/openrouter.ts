import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema, extractedScopeSchema } from "../schemas";
import type { AiProvider } from "../types";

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
    return JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as unknown;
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
    }
  };
}
