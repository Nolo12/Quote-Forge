# Security

Supabase RLS is the primary access-control boundary. Interface hiding is not security.

Server-only modules are isolated under `lib/supabase/admin.ts`, `lib/env.ts`, `lib/ai/*`, `lib/email/*` and `lib/documents/*`. These modules must not be imported by Client Components.

AI responses, uploaded metadata and API request bodies are treated as untrusted and validated with Zod before use.

Private storage buckets use signed URLs and ownership policies based on the authenticated user segment in each object path.
