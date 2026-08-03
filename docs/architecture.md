# Architecture

Quote Forge is a Next.js App Router application with a server-first data model. Supabase is the source of truth for users, profiles, templates, documents, market research, generated files, usage records and audit-like activity records.

Browser code uses only the public Supabase URL and anon key. Server Actions and Route Handlers perform sensitive work such as AI calls, email delivery, PDF generation, file orchestration and document number generation.

Quotation documents can be created and edited through the shared quotation builder. Updates preserve the original document number and recalculate stored totals server-side before saving.

Users can maintain a private library of up to five active filled SBD PDF templates. A quotation can reference one saved SBD attachment, and completed SBD PDFs are generated on demand from the unchanged original template by updating only the date, undersigned name and signature image.

The AI layer is provider-independent and exposes operations rather than vendor APIs to UI code. Browser Use Cloud is the primary market research provider, Gemini handles PDF/document understanding, and Groq/OpenRouter/OpenAI provide text extraction fallback.

Provider keys configured in Settings are encrypted server-side and read only by Route Handlers or Server Actions.
