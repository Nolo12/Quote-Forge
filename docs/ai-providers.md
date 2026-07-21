# AI Providers

Quote Forge uses a fallback chain:

1. Gemini for multimodal extraction, structured output and search-grounded market research.
2. Groq for text-only extraction, rewriting, summaries and email copy.
3. OpenRouter as a final compatible free-model fallback.

Provider implementations return validated structured data. UI code calls Quote Forge operations such as `extractScope`, `extractLetterhead`, `researchPrices` and `generateEmail`; it never calls provider SDKs directly.

When AI quotas fail, users keep a manual workflow.
