# Testing

Coverage should focus on risks:

- Authentication and server-side route protection
- RLS and storage ownership
- Letterhead CRUD and AI extraction validation
- Quotation CRUD and invoice conversion
- VAT, markup and target-total pricing
- Number generation
- PDF generation
- Email confirmation and delivery submission
- Provider fallback and quota failure behavior
- Mobile quotation editing workflows

Local gates:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
