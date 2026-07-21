# Deployment

Vercel hosts the Next.js app and server functions. Supabase hosts Postgres, Auth, Storage and scheduled database-side cleanup where needed.

Deployment checklist:

- Configure Vercel environment variables.
- Run Supabase migrations.
- Verify auth callback URLs for local, preview and production.
- Verify RLS with two test users.
- Run `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build`.
- Smoke-test a Vercel preview before production promotion.
