import "server-only";
import type { AiProvider } from "./types";
import { runWithFallback } from "./fallback";
import { createGeminiProvider } from "./providers/gemini";
import { createGroqProvider } from "./providers/groq";
import { createOpenRouterProvider } from "./providers/openrouter";

function configuredProviders() {
  const providers: AiProvider[] = [];
  if (process.env.GEMINI_API_KEY) providers.push(createGeminiProvider());
  if (process.env.GROQ_API_KEY) providers.push(createGroqProvider());
  if (process.env.OPENROUTER_API_KEY) providers.push(createOpenRouterProvider());
  return providers;
}

function providersOrManual() {
  const providers = configuredProviders();
  if (providers.length === 0) {
    throw new Error("No AI provider is configured. Continue with the manual workflow.");
  }
  return providers;
}

export function extractLetterhead(input: { mimeType?: string; content: string }) {
  return runWithFallback(providersOrManual(), "extractLetterhead", input);
}

export function extractScope(input: { content: string }) {
  return runWithFallback(providersOrManual(), "extractScope", input);
}

export function researchPrices(input: { query: string }) {
  return runWithFallback(providersOrManual(), "researchPrices", input);
}

export function generateEmail(input: { recipient: string; documentNumber: string; total: string; documentType: string }) {
  return runWithFallback(providersOrManual(), "generateEmail", input);
}
