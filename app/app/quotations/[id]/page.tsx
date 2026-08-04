import { Download, FileCheck2, Mail, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { convertQuotationToInvoice, deleteQuotation } from "../../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";
import type { QuoteLineItem } from "@/lib/validation/documents";

function documentTitle(type: string) {
  return type === "invoice" ? "Invoice" : "Quotation";
}

function present(value?: string | null) {
  return value && value.trim() ? value : null;
}

function accentFor(value?: string | null) {
  return value && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#F59E0B";
}

function termsFor(document: { document_type: string; document_title?: string | null; letterhead_templates?: Record<string, unknown> | null }) {
  const issuer = document.letterhead_templates;
  const title = typeof document.document_title === "string" ? document.document_title.toLowerCase() : "";
  if (title.includes("pro forma")) return present(typeof issuer?.pro_forma_terms_text === "string" ? issuer.pro_forma_terms_text : null);
  if (document.document_type === "invoice") return present(typeof issuer?.invoice_terms_text === "string" ? issuer.invoice_terms_text : null);
  return present(typeof issuer?.quotation_terms_text === "string" ? issuer.quotation_terms_text : null);
}

const bankingLabels: Record<string, string> = {
  bank: "Bank",
  account_name: "Account Name",
  account_number: "Account Number",
  branch_code: "Branch Code"
};

const bankingOrder = ["bank", "account_name", "account_number", "branch_code"];

function bankingRows(details?: Record<string, unknown> | null) {
  if (!details) return [];
  return Object.entries(details)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0)
    .map(([key, value]) => ({
      key,
      label: bankingLabels[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
      value: value.trim()
    }))
    .sort((a, b) => {
      const aIndex = bankingOrder.indexOf(a.key);
      const bIndex = bankingOrder.indexOf(b.key);
      if (aIndex === -1 && bIndex === -1) return a.label.localeCompare(b.label);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
}

export default async function DocumentDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const [{ data: document }, { data: sbdAttachment }] = await Promise.all([
    supabase.from("documents").select("*, letterhead_templates(*)").eq("id", id).eq("user_id", user.id).single(),
    supabase.from("document_sbd_attachments").select("*, sbd_templates(name)").eq("document_id", id).eq("user_id", user.id).maybeSingle()
  ]);
  if (!document) notFound();

  const items = (Array.isArray(document.items) ? document.items : []) as QuoteLineItem[];
  const issuer = document.letterhead_templates;
  const accent = accentFor(issuer?.theme_accent_color);
  const layoutVariant = present(issuer?.layout_variant) ?? "classic";
  const terms = termsFor(document);
  let logoUrl: string | null = null;
  if (issuer?.logo_path) {
    const { data: signedLogo } = await supabase.storage.from("company-assets").createSignedUrl(issuer.logo_path, 600);
    logoUrl = signedLogo?.signedUrl ?? null;
  }
  const issuerNumbers = [
    present(issuer?.reg_no) ? `Reg: ${issuer.reg_no}` : null,
    present(issuer?.vat_number) ? `VAT: ${issuer.vat_number}` : null,
    present(issuer?.csd_number) ? `CSD: ${issuer.csd_number}` : null
  ].filter(Boolean);
  const issuerContact = [present(issuer?.email), present(issuer?.phone), present(issuer?.website)].filter(Boolean);
  const banking = bankingRows(issuer?.banking_details);
  const companyDetails = (
    <div className="min-w-0">
      <h2 className={`${layoutVariant === "compact" ? "text-lg" : "text-xl"} font-bold text-slate-950`}>{issuer?.company_name ?? "Quote Forge"}</h2>
      {issuerNumbers.length > 0 && <p className="mt-1 text-xs text-slate-600">{issuerNumbers.join(" | ")}</p>}
      {present(issuer?.address) && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{issuer.address}</p>}
      {issuerContact.length > 0 && <p className="mt-2 text-sm text-slate-700">{issuerContact.join(" | ")}</p>}
    </div>
  );
  const issuerBlock = (
    <div className={`flex gap-4 ${layoutVariant === "compact" ? "gap-3" : ""}`}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={`${issuer?.company_name ?? "Company"} logo`} className={`${layoutVariant === "compact" ? "h-20 w-20" : "h-36 w-36"} rounded-md border border-slate-200 object-contain p-2`} src={logoUrl} />
      ) : null}
      {companyDetails}
    </div>
  );
  const documentPanel = (
    <div className={`${layoutVariant === "compact" ? "p-3" : "p-4"} border-l-4 ${layoutVariant === "executive" ? "bg-slate-950 text-white" : layoutVariant === "tender" ? "bg-amber-50" : "bg-slate-50"}`} style={{ borderLeftColor: accent }}>
      <p className={`${layoutVariant === "compact" ? "text-xl" : "text-2xl"} font-bold uppercase tracking-normal ${layoutVariant === "executive" ? "text-white" : "text-slate-950"}`}>{documentTitle(document.document_type)}</p>
      <dl className="mt-3 grid gap-2 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">Number</dt><dd className="font-semibold">{document.document_number}</dd></div>
        {present(document.rfq_number) && <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">RFQ</dt><dd className="font-semibold">{document.rfq_number}</dd></div>}
        {present(document.purchase_order_number) && <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">PO</dt><dd className="font-semibold">{document.purchase_order_number}</dd></div>}
        <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">Date</dt><dd className="font-semibold">{document.document_date}</dd></div>
        {document.document_type === "invoice" ? (
          present(document.due_date) && <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">Due</dt><dd className="font-semibold">{document.due_date}</dd></div>
        ) : (
          present(document.validity) && <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">Validity</dt><dd className="font-semibold">{document.validity}</dd></div>
        )}
        <div className="flex justify-between gap-4"><dt className="text-xs uppercase text-slate-500">Status</dt><dd className="font-semibold capitalize">{document.status}</dd></div>
      </dl>
    </div>
  );
  const previewHeader =
    layoutVariant === "executive" ? (
      <>
        <div className="grid items-center gap-4 bg-slate-950 p-5 text-white md:grid-cols-[90px_1fr_180px]" style={{ borderBottom: `4px solid ${accent}` }}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={`${issuer?.company_name ?? "Company"} logo`} className="h-16 w-16 rounded-md bg-white object-contain p-2" src={logoUrl} />
          ) : <span />}
          <p className="text-3xl font-bold uppercase tracking-normal">{documentTitle(document.document_type)}</p>
          <p className="text-right text-sm font-semibold text-slate-300">{document.document_number}</p>
        </div>
        <div className="grid gap-6 border-b border-slate-200 bg-slate-50 p-6 md:grid-cols-[1fr_300px] print:grid-cols-[1fr_260px]">
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">Company Identity</p>
            {companyDetails}
          </div>
          {documentPanel}
        </div>
      </>
    ) : layoutVariant === "tender" ? (
      <div className="grid border-b border-slate-200 md:grid-cols-[260px_1fr]">
        <aside className="border-r-4 bg-slate-50 p-6" style={{ borderRightColor: accent }}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={`${issuer?.company_name ?? "Company"} logo`} className="mb-4 h-28 w-28 rounded-md border border-slate-200 bg-white object-contain p-2" src={logoUrl} />
          ) : null}
          {companyDetails}
        </aside>
        <div className="p-6">
          <p className="mb-4 inline-flex rounded-sm px-3 py-1 text-xs font-bold uppercase text-slate-950" style={{ backgroundColor: accent }}>Tender Submission</p>
          <p className="mb-4 text-4xl font-bold uppercase tracking-normal text-slate-950">{documentTitle(document.document_type)}</p>
          {documentPanel}
        </div>
      </div>
    ) : layoutVariant === "compact" ? (
      <div className="grid gap-4 border-b border-slate-200 p-4 md:grid-cols-[240px_1fr_96px] print:grid-cols-[220px_1fr_80px]">
        <div>
          <p className="text-2xl font-bold uppercase tracking-normal text-slate-950">{documentTitle(document.document_type)}</p>
          <p className="mt-1 text-sm font-semibold text-slate-600">{document.document_number}</p>
          <p className="text-xs text-slate-500">{document.document_date}</p>
        </div>
        {companyDetails}
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={`${issuer?.company_name ?? "Company"} logo`} className="h-20 w-20 justify-self-end rounded-md border border-slate-200 object-contain p-2" src={logoUrl} />
        ) : null}
      </div>
    ) : (
      <div className="grid gap-6 border-b border-slate-200 p-6 md:grid-cols-[1fr_300px] print:grid-cols-[1fr_260px]">
        {issuerBlock}
        {documentPanel}
      </div>
    );
  const clientPanelClass =
    layoutVariant === "executive"
      ? "border-t-4 bg-white p-4 shadow-sm"
      : layoutVariant === "tender"
        ? "border-l-4 bg-amber-50 p-4"
        : layoutVariant === "compact"
          ? "border-b border-slate-300 bg-white px-0 pb-4"
          : "border-l-4 bg-slate-50 p-4";
  const tableClass =
    layoutVariant === "executive"
      ? "w-full min-w-[720px] border-t-4 text-left text-sm"
      : layoutVariant === "tender"
        ? "w-full min-w-[720px] border text-left text-sm"
        : layoutVariant === "compact"
          ? "w-full min-w-[720px] border-y border-slate-950 text-left text-sm"
          : "w-full min-w-[720px] border border-slate-200 text-left text-sm";
  const tableStyle = layoutVariant === "executive" ? { borderTopColor: accent } : layoutVariant === "tender" ? { borderColor: accent } : undefined;
  const tableHeadClass =
    layoutVariant === "compact"
      ? "border-b border-slate-950 bg-white text-xs uppercase text-slate-950"
      : `text-xs uppercase ${layoutVariant === "tender" ? "text-slate-950" : "text-white"}`;
  const tableHeadStyle = layoutVariant === "tender" ? { backgroundColor: accent } : layoutVariant === "compact" ? undefined : { backgroundColor: "#0f172a" };
  const summaryClass =
    layoutVariant === "tender"
      ? "mt-6 grid gap-5 bg-slate-50 p-4 md:grid-cols-[1fr_320px]"
      : layoutVariant === "compact"
        ? "mt-5 grid gap-4 md:grid-cols-[1fr_300px]"
        : layoutVariant === "executive"
          ? "mt-6 grid gap-5 border-t border-slate-300 pt-5 md:grid-cols-[1fr_320px]"
          : "mt-6 grid gap-5 md:grid-cols-[1fr_320px]";
  const totalsClass =
    layoutVariant === "compact"
      ? "border-y border-slate-950 text-sm"
      : layoutVariant === "executive"
        ? "border-t-4 border-slate-200 text-sm"
        : "border border-slate-200 text-sm";
  const grandTotalClass =
    layoutVariant === "compact"
      ? "flex justify-between border-t border-slate-950 bg-white px-4 py-3 text-base font-bold text-slate-950"
      : "flex justify-between px-4 py-3 text-base font-bold";
  const bankingClass =
    layoutVariant === "executive"
      ? "mt-4 rounded-md border border-t-4 bg-slate-50 p-4 text-sm text-slate-800"
      : layoutVariant === "compact"
        ? "mt-4 border-l-2 bg-white p-4 text-sm text-slate-800"
        : "mt-4 rounded-md border border-l-4 bg-amber-50 p-4 text-sm text-slate-800";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{document.document_number}</h1>
          <p className="text-sm capitalize text-slate-600">{document.document_type} for {document.client_name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {document.document_type === "quotation" && (
            <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/quotations/${document.id}/edit`}><Pencil size={16} /> Back to edit</a>
          )}
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/documents/${document.id}/pdf`}><Download size={16} /> PDF</a>
          {sbdAttachment?.sbd_templates && (
            <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/documents/${document.id}/sbd`}><FileCheck2 size={16} /> SBD</a>
          )}
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/quotations/${document.id}/email`}><Mail size={16} /> Email draft</a>
          {document.document_type === "quotation" && (
            <form action={deleteQuotation}>
              <input name="id" type="hidden" value={document.id} />
              <SubmitButton pendingText="Deleting..." variant="danger">
                <Trash2 size={16} aria-hidden="true" /> Delete
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
      {sbdAttachment?.sbd_templates ? (
        <Card>
          <CardTitle>SBD Attachment</CardTitle>
          <div className="mt-4 grid gap-3 text-sm md:grid-cols-4">
            <p className="rounded-md bg-slate-50 p-3 md:col-span-2">Template <strong className="block text-slate-950">{Array.isArray(sbdAttachment.sbd_templates) ? sbdAttachment.sbd_templates[0]?.name : sbdAttachment.sbd_templates.name}</strong></p>
            <p className="rounded-md bg-slate-50 p-3">Undersigned <strong className="block text-slate-950">{sbdAttachment.undersigned_name || "Not set"}</strong></p>
            <p className="rounded-md bg-slate-50 p-3">Date <strong className="block text-slate-950">{sbdAttachment.signed_date || "Not set"}</strong></p>
          </div>
        </Card>
      ) : (
        <Card>
          <CardTitle>SBD Attachment</CardTitle>
          <p className="mt-3 text-sm text-slate-600">No SBD is attached to this quotation. Use Back to edit to select one.</p>
        </Card>
      )}
      <section className="document-preview mx-auto w-full max-w-[920px] overflow-hidden rounded-md border border-slate-200 bg-white shadow-soft print:mx-0 print:max-w-none print:border-0 print:shadow-none">
        {previewHeader}
        <div className="p-6">
          <div className={clientPanelClass} style={layoutVariant === "compact" ? undefined : layoutVariant === "executive" ? { borderTopColor: accent } : { borderLeftColor: accent }}>
            <p className="text-xs font-bold uppercase text-slate-500">{document.document_type === "invoice" ? "Bill To" : "Prepared For"}</p>
            <p className="mt-2 text-lg font-bold text-slate-950">{document.client_name}</p>
            {[present(document.client_email), present(document.client_phone), present(document.client_address), present(document.client_details)].filter(Boolean).map((line) => (
              <p className="mt-1 whitespace-pre-line text-sm text-slate-700" key={line}>{line}</p>
            ))}
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className={tableClass} style={tableStyle}>
              <thead className={tableHeadClass} style={tableHeadStyle}>
                <tr><th className="px-3 py-2">Description</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2">Unit</th><th className="px-3 py-2 text-right">Unit Price</th><th className="px-3 py-2 text-right">Total</th></tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr className={`break-inside-avoid border-t ${layoutVariant === "compact" ? "border-slate-300" : "border-slate-200"} ${layoutVariant === "tender" && index % 2 === 0 ? "bg-amber-50" : ""}`} key={item.id}>
                    <td className="px-3 py-3">{item.description}</td>
                    <td className="px-3 py-3 text-right">{item.quantity}</td>
                    <td className="px-3 py-3">{item.unit}</td>
                    <td className="px-3 py-3 text-right">{centsToRand(item.unitPriceCents)}</td>
                    <td className="px-3 py-3 text-right font-semibold">{centsToRand(item.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={summaryClass}>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Delivery And Notes</p>
              {present(document.delivery_note) && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{document.delivery_note}</p>}
              {present(document.notes) && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{document.notes}</p>}
              {banking.length > 0 && (
                <div className={bankingClass} style={layoutVariant === "compact" ? { borderLeftColor: accent } : layoutVariant === "executive" ? { borderTopColor: accent } : { borderColor: accent, borderLeftColor: accent }}>
                  <p className="text-xs font-bold uppercase text-slate-500">Payment Details</p>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    {banking.map((row) => (
                      <div key={row.key}>
                        <dt className="text-xs font-bold uppercase text-slate-500">{row.label}</dt>
                        <dd className="mt-1 font-semibold text-slate-950">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              {terms && (
                <div className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-700">
                  <p className="text-xs font-bold uppercase text-slate-500">Terms</p>
                  <p className="mt-2 whitespace-pre-line">{terms}</p>
                </div>
              )}
            </div>
            <dl className={totalsClass} style={layoutVariant === "executive" ? { borderTopColor: accent } : undefined}>
              <div className="flex justify-between border-b border-slate-200 px-4 py-3"><dt>Subtotal</dt><dd>{centsToRand(Number(document.subtotal_cents ?? 0))}</dd></div>
              <div className="flex justify-between border-b border-slate-200 px-4 py-3"><dt>VAT</dt><dd>{centsToRand(Number(document.vat_amount_cents ?? 0))}</dd></div>
              <div className={grandTotalClass} style={layoutVariant === "compact" ? undefined : { backgroundColor: layoutVariant === "tender" ? accent : "#0f172a", color: layoutVariant === "tender" ? "#0f172a" : "#ffffff" }}><dt>Total</dt><dd>{centsToRand(Number(document.total_cents ?? 0))}</dd></div>
            </dl>
          </div>
          <div className="mt-10 w-64 border-t border-slate-300 pt-3 text-sm text-slate-700">Authorised signature</div>
          <p className="mt-8 border-t border-slate-200 pt-3 text-xs text-slate-500">{present(issuer?.footer_text) || issuer?.company_name || "Quote Forge"} | {document.document_number}</p>
        </div>
      </section>
      <Card>
        <CardTitle>Review</CardTitle>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <p className="rounded-md bg-slate-50 p-3 text-sm">Subtotal <strong className="block text-base">{centsToRand(Number(document.subtotal_cents ?? 0))}</strong></p>
          <p className="rounded-md bg-slate-50 p-3 text-sm">VAT <strong className="block text-base">{centsToRand(Number(document.vat_amount_cents ?? 0))}</strong></p>
          <p className="rounded-md bg-slate-950 p-3 text-sm text-white">Total <strong className="block text-base">{centsToRand(Number(document.total_cents ?? 0))}</strong></p>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Description</th><th className="px-3 py-2">Qty</th><th className="px-3 py-2">Unit</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Source</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr className="border-t border-slate-200" key={item.id}>
                  <td className="px-3 py-2">{item.description}</td>
                  <td className="px-3 py-2">{item.quantity}</td>
                  <td className="px-3 py-2">{item.unit}</td>
                  <td className="px-3 py-2">{centsToRand(item.unitPriceCents)}</td>
                  <td className="px-3 py-2">{centsToRand(item.lineTotalCents)}</td>
                  <td className="px-3 py-2">{item.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {document.document_type === "quotation" && (
        <Card>
          <CardTitle>Convert to Invoice</CardTitle>
          <form action={convertQuotationToInvoice} className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <input name="id" type="hidden" value={document.id} />
            <label className="text-sm font-medium">Purchase order number<Input className="mt-1" name="purchase_order_number" /></label>
            <label className="text-sm font-medium">Due date<Input className="mt-1" name="due_date" type="date" /></label>
            <Button type="submit"><ReceiptText size={16} /> Create invoice</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
