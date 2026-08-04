# AI Providers

Quote Forge uses operation-specific AI routing:

- Browser Use Cloud is the primary provider for market price research. It runs a low-cost browser automation session with South African supplier focus, structured output, and editable results.
- Market price research can fall back through `AI_MARKET_RESEARCH_PROVIDER_ORDER`, defaulting to `browser_use,openrouter,openai,gemini`. OpenRouter uses the `openrouter:web_search` server tool, OpenAI uses its hosted web search tool, and Gemini uses the configured search model. These fallbacks still require real supplier URLs and schema validation before prices appear in the UI.
- Gemini remains required for PDF/document understanding.
- Groq, OpenRouter and OpenAI remain text fallbacks for pasted RFQ/scope extraction.
- Email drafts are template-based by default and should not consume AI quota.

Provider implementations return validated structured data. UI code calls Quote Forge operations such as `extractScope`, `extractLetterhead`, `researchPrices` and `generateEmail`; it never calls provider SDKs directly.

When AI quotas fail, users keep a manual workflow.

Browser Use Cloud keys can be configured per user in Settings. The key is encrypted server-side and is never displayed after saving. Development environments may also use `BROWSER_USE_API_KEY` as a fallback.

OpenRouter and OpenAI market research fallbacks are configured with `OPENROUTER_API_KEY`, `OPENROUTER_MARKET_RESEARCH_MODEL`, `OPENAI_API_KEY`, and `OPENAI_MARKET_RESEARCH_MODEL`. The app skips unconfigured providers before attempting the next configured provider.
