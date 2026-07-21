# Architecture

Quote Forge is a Next.js App Router application with a server-first data model. Supabase is the source of truth for users, profiles, templates, documents, market research, generated files, usage records and audit-like activity records.

Browser code uses only the public Supabase URL and anon key. Server Actions and Route Handlers perform sensitive work such as AI calls, email delivery, PDF generation, file orchestration and document number generation.

The AI layer is provider-independent and exposes operations rather than vendor APIs to UI code. The preferred order is Gemini, Groq and OpenRouter.
