import type { EmailDraft } from "@/lib/ai/schemas";

type DocumentForEmail = {
  document_type: string;
  document_number: string;
  client_email?: string | null;
  client_name?: string | null;
  rfq_number?: string | null;
  purchase_order_number?: string | null;
  letterhead_templates?: {
    company_name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
};

type ProfileForEmail = {
  full_name?: string | null;
  email?: string | null;
} | null;

function compact(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean) as string[];
}

function referenceFor(document: DocumentForEmail) {
  return document.rfq_number || document.purchase_order_number || document.client_name || document.document_number;
}

function documentLabel(document: DocumentForEmail) {
  return document.document_type === "invoice" ? "invoice" : "quotation";
}

export function buildDocumentEmailDraft(document: DocumentForEmail, profile: ProfileForEmail): EmailDraft {
  const label = documentLabel(document);
  const title = label === "invoice" ? "Invoice" : "Quotation";
  const reference = referenceFor(document);
  const letterhead = document.letterhead_templates;
  const signature = compact([
    profile?.full_name,
    letterhead?.company_name,
    letterhead?.phone,
    letterhead?.email || profile?.email
  ]);

  return {
    recipient: document.client_email ?? "",
    subject: `${title} ${document.document_number}${document.rfq_number ? ` - RFQ ${document.rfq_number}` : ""}`,
    body: compact([
      "Good day,",
      `Please find attached our ${label} for the requested goods/services under reference ${reference}.`,
      `The ${label} has been prepared in accordance with the scope and specifications provided.`,
      "Please let us know should you require any clarification, supporting documentation, or amendments.",
      `We appreciate the opportunity to submit our ${label} and look forward to your feedback.`,
      "Kind regards,",
      signature.join("\n")
    ]).join("\n\n")
  };
}
