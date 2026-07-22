import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema, extractedScopeSchema } from "../schemas";
import type { AiProvider } from "../types";

async function groqChat(prompt: string) {
  const apiKey = requireServerEnv("GROQ_API_KEY");
  const model = process.env.GROQ_TEXT_MODEL || "llama-3.3-70b-versatile";
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    throw new Error(`Groq request failed: ${response.status}`);
  }

  const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return JSON.parse(json.choices?.[0]?.message?.content ?? "{}") as unknown;
}

export function createGroqProvider(): AiProvider {
  return {
    name: "groq",
    async extractScope(input) {
      return extractedScopeSchema.parse(await groqChat(`Extract RFQ scope JSON. Do not invent values.\n${input.content}`));
    },
    async generateEmail(input) {
      return emailDraftSchema.parse(
        await groqChat(`Write a concise professional JSON email draft for ${input.documentType} ${input.documentNumber}, recipient ${input.recipient}, total ${input.total}.`)
      );
    }
  };
}
