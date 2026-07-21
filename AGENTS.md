# Quote Forge Development Rules

## Architecture
- Next.js App Router and strict TypeScript.
- Supabase is the persistent database, authentication and storage platform.
- Never treat Codex storage or chat history as application storage.
- Keep server-only code separate from browser code.
- Never expose secrets in Client Components.

## Data safety
- Enable Row Level Security on every user-owned table.
- Every user-owned query must be restricted to the authenticated user.
- Never use a service-role key from the browser.
- Validate all incoming data with Zod.
- Validate every AI response before saving it.

## Money
- Represent money internally as integer cents.
- Never rely on floating-point arithmetic for reconciliation.
- Currency is ZAR by default.
- South African VAT defaults to 15%, but it must remain configurable.
- Do not assume every business is VAT registered.

## AI
- AI must never invent company details, RFQ items, supplier prices or URLs.
- AI output must be treated as untrusted input.
- Users must review extracted content before saving.
- Provide a manual workflow when AI services fail.
- Do not claim market prices are verified unless supported by retrieved sources.

## Quality
- Run type checking, linting and tests after every meaningful change.
- Do not leave core features as mock interfaces.
- Preserve existing working functionality when redesigning.
- Create database migrations rather than editing production data manually.
