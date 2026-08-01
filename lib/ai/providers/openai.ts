import { requireServerEnv } from "@/lib/env";
import { emailDraftSchema, extractedScopeSchema } from "../schemas";
import type { AiProvider } from "../types";

function parseJson(text: string) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error("OpenAI response did not contain JSON.");
  }
  return JSON.parse(match[0]) as unknown;
}

async function openAiJson(prompt: string) {
  const apiKey = requireServerEnv("OPENAI_API_KEY");
  const model = process.env.OPENAI_TEXT_MODEL || "gpt-5-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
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
    }
  };
}
