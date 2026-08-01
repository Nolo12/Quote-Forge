# AI Providers

Quote Forge uses operation-specific AI routing:

- Browser Use Cloud is the primary provider for market price research. It runs a low-cost browser automation session with South African supplier focus, structured output, and editable results.
- Gemini remains required for PDF/document understanding and can remain a backup for market research when included in `AI_MARKET_RESEARCH_PROVIDER_ORDER`.
- Groq, OpenRouter and OpenAI are text-only fallbacks for pasted RFQ/scope extraction.
- Email drafts are template-based by default and should not consume AI quota.

Provider implementations return validated structured data. UI code calls Quote Forge operations such as `extractScope`, `extractLetterhead`, `researchPrices` and `generateEmail`; it never calls provider SDKs directly.

When AI quotas fail, users keep a manual workflow.

Browser Use Cloud keys can be configured per user in Settings. The key is encrypted server-side and is never displayed after saving. Development environments may also use `BROWSER_USE_API_KEY` as a fallback.
