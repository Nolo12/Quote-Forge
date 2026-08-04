# PDF Generation

Server-generated PDFs use `@react-pdf/renderer` and a reusable A4 document component. Generated PDFs include issuer details, client details, item tables, VAT, totals, notes, banking details, signature lines and page numbers.

The PDF renderer uses the selected letterhead's layout variant, accent colour, terms text and footer text. Supported variants are `classic`, `executive`, `tender` and `compact`; all variants preserve saved totals and line-item calculations exactly.

PDF files are generated only when a user downloads, saves or sends a document. Saved PDFs belong in the private `generated-documents` storage bucket. Quotation and invoice PDF download responses are dynamic and non-cacheable so editing a quote and downloading again shows the latest saved date, fields and totals.

SBD PDFs use `pdf-lib` on the server. Quote Forge stores the uploaded filled SBD template unchanged, then creates a completed copy on demand by filling or overlaying only the date, undersigned name and signature image. The linked SBD template is the source of truth for undersigned name and signature image, and completed downloads use the current South African date so stale saved attachment dates do not appear. Completed SBD download responses are non-cacheable attachment responses, and the filler can infer common AcroForm names such as date and undersigned fields when explicit template mapping is missing. Missing text falls back to the template wording, defaulting to `Not available`. Completed SBD files are downloaded and emailed separately from the quotation PDF.
