import type { EmailDraft } from "@/lib/ai/schemas";

type DocumentForEmail = {
  document_type: string;
  document_number: string;
  document_title?: string | null;
  client_email?: string | null;
  client_name?: string | null;
  rfq_number?: string | null;
  purchase_order_number?: string | null;
  letterhead_templates?: {
    company_name?: string | null;
    email?: string | null;
    phone?: string | null;
    email_from_name?: string | null;
    email_from_address?: string | null;
    quotation_email_template?: string | null;
    invoice_email_template?: string | null;
    pro_forma_email_template?: string | null;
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
  if (document.document_title?.toLowerCase().includes("pro forma")) return "pro forma invoice";
  return document.document_type === "invoice" ? "invoice" : "quotation";
}

function defaultTemplate(document: DocumentForEmail) {
  const label = documentLabel(document);
  return [
    "Good day,",
    "Please find attached our {{document_label}} for the requested goods/services under reference {{reference}}.",
    "The {{document_label}} has been prepared in accordance with the scope and specifications provided.",
    "Please let us know should you require any clarification, supporting documentation, or amendments.",
    "We appreciate the opportunity to submit our {{document_label}} and look forward to your feedback.",
    "Kind regards,",
    "{{sender_name}}\n{{company_name}}\n{{company_phone}}\n{{company_email}}"
  ].join("\n\n").replaceAll("{{document_label}}", label);
}

function templateFor(document: DocumentForEmail) {
  const letterhead = document.letterhead_templates;
  if (documentLabel(document) === "pro forma invoice" && letterhead?.pro_forma_email_template?.trim()) {
    return letterhead.pro_forma_email_template;
  }
  if (document.document_type === "invoice" && letterhead?.invoice_email_template?.trim()) {
    return letterhead.invoice_email_template;
  }
  if (letterhead?.quotation_email_template?.trim()) {
    return letterhead.quotation_email_template;
  }
  return defaultTemplate(document);
}

function renderTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => values[key] ?? "");
}

export function buildDocumentEmailDraft(document: DocumentForEmail, profile: ProfileForEmail): EmailDraft {
  const label = documentLabel(document);
  const title = label === "invoice" ? "Invoice" : label === "pro forma invoice" ? "Pro Forma Invoice" : "Quotation";
  const reference = referenceFor(document);
  const letterhead = document.letterhead_templates;
  const senderName = letterhead?.email_from_name || profile?.full_name || "";
  const signature = compact([
    senderName,
    letterhead?.company_name,
    letterhead?.phone,
    letterhead?.email || profile?.email
  ]);
  const body = renderTemplate(templateFor(document), {
    client_name: document.client_name ?? "",
    document_number: document.document_number,
    document_label: label,
    reference,
    rfq_number: document.rfq_number ?? "",
    purchase_order_number: document.purchase_order_number ?? "",
    company_name: letterhead?.company_name ?? "",
    company_email: letterhead?.email ?? profile?.email ?? "",
    company_phone: letterhead?.phone ?? "",
    sender_name: senderName,
    signature: signature.join("\n")
  });

  return {
    recipient: document.client_email ?? "",
    subject: `${title} ${document.document_number}${document.rfq_number ? ` - RFQ ${document.rfq_number}` : ""}`,
    body,
    senderAddress: letterhead?.email_from_address || letterhead?.email || undefined
  };
}
