# Testing

Coverage should focus on risks:

- Authentication and server-side route protection
- RLS and storage ownership
- Letterhead CRUD and AI extraction validation
- Quotation CRUD and invoice conversion
- Saved quotation edit flows from detail, dashboard and quotation list pages
- VAT, markup and target-total pricing
- Number generation
- PDF generation
- Email confirmation and delivery submission
- Reusable filled SBD template upload, date/name/signature mapping, attachment, completed download and email attachments
- Provider fallback and quota failure behavior
- Browser Use Cloud market research configuration, low-cost session creation and friendly manual fallback
- Mobile quotation editing workflows

Local gates:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
