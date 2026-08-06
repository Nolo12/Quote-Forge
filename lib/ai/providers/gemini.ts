import { GoogleGenerativeAI } from "@google/generative-ai";
import { requireServerEnv } from "@/lib/env";
import { extractedLetterheadSchema, extractedScopeSchema, emailDraftSchema, marketResearchResultSchema } from "../schemas";
import type { AiProvider } from "../types";

function parseJson(text: string) {
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) {
    throw new Error("AI response did not contain JSON.");
  }
  return JSON.parse(match[0]) as unknown;
}

export function createGeminiProvider(): AiProvider {
  const key = requireServerEnv("GEMINI_API_KEY");
  const genAI = new GoogleGenerativeAI(String(key));

  function fallbackModels(primary: string | undefined) {
    return [...new Set([primary || "gemini-3.5-flash", "gemini-3.5-flash", "gemini-flash-lite-latest", "gemini-2.0-flash"].filter(Boolean))];
  }

  function shouldTryNextModel(error: unknown) {
    const message = error instanceof Error ? error.message : "";
    return message.includes("503") || message.includes("429") || message.toLowerCase().includes("high demand") || message.toLowerCase().includes("rate");
  }

  async function generate(modelName: string | undefined, prompt: string) {
    const errors: string[] = [];
    for (const candidate of fallbackModels(modelName)) {
      try {
        const model = genAI.getGenerativeModel({ model: candidate });
        const result = await model.generateContent(prompt);
        return result.response.text();
      } catch (error) {
        errors.push(`${candidate}: ${error instanceof Error ? error.message : "unknown error"}`);
        if (!shouldTryNextModel(error)) {
          throw error;
        }
      }
    }
    throw new Error(`Gemini models failed. ${errors.join(" | ")}`);
  }

  async function generateWithPdf(modelName: string | undefined, prompt: string, input: { mimeType: "application/pdf"; base64: string }) {
    const errors: string[] = [];
    for (const candidate of fallbackModels(modelName)) {
      try {
        const model = genAI.getGenerativeModel({ model: candidate });
        const result = await model.generateContent([
          prompt,
          {
            inlineData: {
              mimeType: input.mimeType,
              data: input.base64
            }
          }
        ]);
        return result.response.text();
      } catch (error) {
        errors.push(`${candidate}: ${error instanceof Error ? error.message : "unknown error"}`);
        if (!shouldTryNextModel(error)) {
          throw error;
        }
      }
    }
    throw new Error(`Gemini PDF models failed. ${errors.join(" | ")}`);
  }

  return {
    name: "gemini",
    async extractLetterhead(input) {
      const text = await generate(process.env.GEMINI_VISION_MODEL || process.env.GEMINI_TEXT_MODEL, `Extract only issuer letterhead fields as JSON. Never invent missing values.\n\n${input.content}`);
      return extractedLetterheadSchema.parse(parseJson(text));
    },
    async extractScope(input) {
      const text = await generate(process.env.GEMINI_TEXT_MODEL, `Extract RFQ/client scope JSON only. Do not invent missing values.\n\n${input.content}`);
      return extractedScopeSchema.parse(parseJson(text));
    },
    async extractScopeDocument(input) {
      const text = await generateWithPdf(
        process.env.GEMINI_VISION_MODEL || process.env.GEMINI_TEXT_MODEL,
        "Extract RFQ/client scope JSON only from this PDF. Return only fields that are visible in the document. Do not invent missing values. Use this JSON shape: {\"client_name\":\"\",\"client_email\":\"\",\"client_phone\":\"\",\"client_address\":\"\",\"rfq_number\":\"\",\"items\":[{\"description\":\"\",\"quantity\":1,\"unit\":\"each\"}]}",
        input
      );
      return extractedScopeSchema.parse(parseJson(text));
    },
    async researchPrices(input) {
      const text = await generate(
        process.env.GEMINI_SEARCH_MODEL || process.env.GEMINI_TEXT_MODEL,
        `Deep search current South African market prices for these quotation items across multiple supplier/manufacturer websites where possible. Return a JSON array only. Include itemId exactly when provided, manufacturerName when known, supplierName, productName, priceCents in ZAR cents, productUrl, vatIncluded, availability, notes, bestOptionReason, checkedAt ISO datetime, and recommendationStatus. Include only real supplier URLs and prices you can support. Do not invent prices or URLs. If the exact item is not available, return the closest comparable substitute, set recommendationStatus to "possible", and explain the difference in notes.\n\n${input.query}`
      );
      return marketResearchResultSchema.array().parse(parseJson(text));
    },
    async generateEmail(input) {
      const text = await generate(process.env.GEMINI_TEXT_MODEL, `Write JSON email draft for ${input.documentType} ${input.documentNumber}, recipient ${input.recipient}, total ${input.total}.`);
      return emailDraftSchema.parse(parseJson(text));
    }
  };
}
