# Security

Supabase RLS is the primary access-control boundary. Interface hiding is not security.

Server-only modules are isolated under `lib/supabase/admin.ts`, `lib/env.ts`, `lib/ai/*`, `lib/email/*` and `lib/documents/*`. These modules must not be imported by Client Components.

AI responses, uploaded metadata and API request bodies are treated as untrusted and validated with Zod before use.

Private storage buckets use signed URLs and ownership policies based on the authenticated user segment in each object path.

SBD template PDFs and signature images are private user-owned files. Completed SBD downloads are generated only after the authenticated user owns both the quotation and selected SBD attachment.

User-supplied provider keys, such as Browser Use Cloud API keys, are encrypted on the server before being stored in Supabase. `AI_SETTINGS_ENCRYPTION_KEY` must be configured for Settings-based provider key storage. Raw provider keys must never be returned to Client Components or rendered in forms after save.
