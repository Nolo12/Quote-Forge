import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema } from "../schemas";
import type { AiProvider } from "../types";

export function createOpenRouterProvider(): AiProvider {
  return {
    name: "openrouter",
    async generateEmail(input) {
      const apiKey = requireServerEnv("OPENROUTER_API_KEY");
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || "openai/gpt-oss-20b",
          messages: [
            {
              role: "user",
              content: `Return JSON with recipient, subject and body for ${input.documentType} ${input.documentNumber}, recipient ${input.recipient}, total ${input.total}.`
            }
          ],
          response_format: { type: "json_object" }
        })
      });
      if (!response.ok) {
        throw new Error(`OpenRouter request failed: ${response.status}`);
      }
      const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return emailDraftSchema.parse(JSON.parse(json.choices?.[0]?.message?.content ?? "{}"));
    }
  };
}
