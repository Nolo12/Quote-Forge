# PDF Generation

Server-generated PDFs use `@react-pdf/renderer` and a reusable A4 document component. Generated PDFs include issuer details, client details, item tables, VAT, totals, notes, banking details, signature lines and page numbers.

The PDF renderer uses the selected letterhead's layout variant, accent colour, terms text and footer text. Supported variants are `classic`, `executive`, `tender` and `compact`; all variants preserve saved totals and line-item calculations exactly.

PDF files are generated only when a user downloads, saves or sends a document. Saved PDFs belong in the private `generated-documents` storage bucket.

SBD PDFs use `pdf-lib` on the server. Quote Forge stores the uploaded filled SBD template unchanged, then creates a completed copy on demand by filling or overlaying only the date, undersigned name and signature image. Quote-level SBD values are used first, then the linked template defaults are used for undersigned name and signature image. Missing text falls back to the template wording, defaulting to `Not available`. Completed SBD files are downloaded and emailed separately from the quotation PDF.
