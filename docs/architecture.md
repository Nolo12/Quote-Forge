# Architecture

Quote Forge is a Next.js App Router application with a server-first data model. Supabase is the source of truth for users, profiles, templates, documents, market research, generated files, usage records and audit-like activity records.

Browser code uses only the public Supabase URL and anon key. Server Actions and Route Handlers perform sensitive work such as AI calls, email delivery, PDF generation, file orchestration and document number generation.

Quotation documents can be created, edited and deleted through authenticated server actions. Updates preserve the original document number and recalculate stored totals server-side before saving. Deletion is limited to user-owned quotations; quotations referenced by converted invoices may remain protected by database relationships for audit history.

Users can maintain a private library of up to five active filled SBD PDF templates. Each SBD template must be linked to a letterhead/company so different companies, such as Thabitha and Bakwa, keep separate SBD files, undersigned names and signature defaults. Saved letterheads show whether an SBD is linked and can open the SBD upload flow with that company preselected. New SBD inserts are confirmed server-side, highlighted after save, and revalidate the SBD library, letterhead list and quotation builder so the newly saved template is immediately available. When a quotation letterhead is selected, the matching active SBD is selected automatically when available, with today's date applied and manual overrides still allowed. The quotation SBD selector includes company labels so the correct template is attached for email. A quotation can reference one saved SBD attachment, and completed SBD PDFs are generated on demand from the unchanged original template by updating only the date, undersigned name and signature image.

The AI layer is provider-independent and exposes operations rather than vendor APIs to UI code. Browser Use Cloud is the primary market research provider, Gemini handles PDF/document understanding, and Groq/OpenRouter/OpenAI provide text extraction fallback.

Provider keys configured in Settings are encrypted server-side and read only by Route Handlers or Server Actions.

Letterhead templates act as company identities. Each letterhead can define its own Resend sender name/address, reply-to address, email wording, document terms, footer text, accent colour and A4 layout variant. The layout variants are structurally different, not just colour swaps: classic uses a balanced two-column header, executive uses a dark title band, tender uses an accent rail and tender badge, and compact uses a denser header for space-sensitive documents. Quotation and invoice email sends use the selected document letterhead as the sender identity and require the sender domain to be listed in `RESEND_VERIFIED_DOMAINS`.
