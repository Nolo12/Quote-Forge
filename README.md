# Quote Forge

Quote Forge is a production-oriented quotation and invoice platform for South African contractors, suppliers, consultants, tender respondents, and small businesses.

## Stack

- Next.js App Router, React, strict TypeScript, Tailwind CSS
- Supabase Postgres, Auth, RLS and private Storage
- Provider-independent AI layer with Gemini, Groq and OpenRouter fallbacks
- React PDF for server-generated A4 documents
- Resend for confirmed email sending

## Local Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Fill in Supabase, AI and Resend values.
4. Run Supabase migrations from `supabase/migrations`.
5. Start the app with `npm run dev`.

## Supabase Setup

Create a Supabase project, enable email authentication and Google OAuth, then run the SQL migration in `supabase/migrations/0001_initial_schema.sql`. The migration creates tables, transaction-safe document numbering, RLS policies, indexes, private storage buckets and storage ownership policies.

## Environment Variables

Only `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are browser-readable. Keep `SUPABASE_SERVICE_ROLE_KEY`, AI keys and Resend keys server-only.

## Testing

Run these gates before deployment:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Deployment

Deploy to Vercel, configure the same environment variables in the Vercel project, and verify a deployment preview before promoting production. Supabase remains the source of truth for all application data and files.
