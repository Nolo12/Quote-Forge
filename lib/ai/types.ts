import type { ExtractedLetterhead, ExtractedScope, MarketResearchResult, EmailDraft } from "./schemas";

export type AiOperation = "extract-letterhead" | "extract-scope" | "extract-scope-document" | "research-prices" | "generate-email";

export type AiProvider = {
  name: "gemini" | "groq" | "openrouter" | "openai" | "browser_use";
  extractLetterhead?: (input: { mimeType?: string; content: string }) => Promise<ExtractedLetterhead>;
  extractScope?: (input: { content: string }) => Promise<ExtractedScope>;
  extractScopeDocument?: (input: { mimeType: "application/pdf"; base64: string }) => Promise<ExtractedScope>;
  researchPrices?: (input: { query: string }) => Promise<MarketResearchResult[]>;
  generateEmail?: (input: { recipient: string; documentNumber: string; total: string; documentType: string }) => Promise<EmailDraft>;
};

export type AiUsageLogger = (attempt: {
  provider: AiProvider["name"];
  successful: boolean;
  inputUnits?: number;
  outputUnits?: number;
  errorCode?: string;
  totalCostUsd?: number;
  providerSessionId?: string;
}) => Promise<void> | void;
