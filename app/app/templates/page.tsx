import Link from "next/link";
import { FileCheck2 } from "lucide-react";
import { deleteLetterhead, saveLetterhead } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { createClient } from "@/lib/supabase/server";

function bankingValue(details: unknown, key: string) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return "";
  }
  const value = (details as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

const layoutOptions = [
  ["classic", "Classic"],
  ["executive", "Executive"],
  ["tender", "Tender"],
  ["compact", "Compact"]
] as const;

const layoutThemeDefaults = {
  classic: "#F59E0B",
  executive: "#2563EB",
  tender: "#059669",
  compact: "#DC2626"
} as const;

const defaultQuotationEmailTemplate = `Good day,

Please find attached our {{document_label}} for the requested goods/services under reference {{reference}}.

The {{document_label}} has been prepared in accordance with the scope and specifications provided.

Please let us know should you require any clarification, supporting documentation, or amendments.

We appreciate the opportunity to submit our {{document_label}} and look forward to your feedback.

Kind regards,

{{sender_name}}
{{company_name}}
{{company_phone}}
{{company_email}}`;

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const supabase = await createClient();
  const [{ data }, { data: linkedSbdTemplates }] = await Promise.all([
    supabase.from("letterhead_templates").select("*").order("created_at", { ascending: false }),
    supabase.from("sbd_templates").select("id,name,letterhead_template_id,is_active").eq("is_active", true)
  ]);
  const templates = data ?? [];
  const activeSbdTemplates = linkedSbdTemplates ?? [];
  const nextLayoutVariant = layoutOptions[templates.length % layoutOptions.length][0];
  const nextThemeAccent = layoutThemeDefaults[nextLayoutVariant];
  const templatesWithLogos = await Promise.all(
    templates.map(async (template) => {
      if (!template.logo_path) {
        return { ...template, logoUrl: null };
      }
      const { data: logo } = await supabase.storage.from("company-assets").createSignedUrl(template.logo_path, 600);
      return { ...template, logoUrl: logo?.signedUrl ?? null };
    })
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
      <Card>
        <CardTitle>New Letterhead</CardTitle>
        <p className="mt-2 text-sm text-slate-600">Create templates manually. AI extraction routes return draft fields for review and never save automatically.</p>
        <form action={saveLetterhead} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">Template name<Input className="mt-1" name="name" required /></label>
          <label className="block text-sm font-medium">
            Logo
            <Input className="mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="logo_file" type="file" accept="image/png,image/jpeg,image/webp" />
            <span className="mt-1 block text-xs font-normal text-slate-500">PNG, JPEG, or WebP. Max 5MB.</span>
          </label>
          <label className="block text-sm font-medium">Company name<Input className="mt-1" name="company_name" /></label>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            <label className="block text-sm font-medium">From name<Input className="mt-1" name="email_from_name" placeholder="Thabitha Business Solutions" /></label>
            <label className="block text-sm font-medium">From email<Input className="mt-1" name="email_from_address" type="email" placeholder="quotes@company.co.za" /></label>
            <label className="block text-sm font-medium">Reply-to email<Input className="mt-1" name="email_reply_to" type="email" placeholder="quotes@company.co.za" /></label>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            <label className="block text-sm font-medium">
              Document layout
              <select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="layout_variant" defaultValue={nextLayoutVariant}>
                {layoutOptions.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">Accent color<Input className="mt-1 h-10" name="theme_accent_color" type="color" defaultValue={nextThemeAccent} /></label>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            <label className="block text-sm font-medium">Registration no.<Input className="mt-1" name="reg_no" /></label>
            <label className="block text-sm font-medium">CSD number<Input className="mt-1" name="csd_number" /></label>
            <label className="block text-sm font-medium">VAT number<Input className="mt-1" name="vat_number" /></label>
            <label className="block text-sm font-medium">Email<Input className="mt-1" name="email" type="email" /></label>
            <label className="block text-sm font-medium">Phone<Input className="mt-1" name="phone" /></label>
            <label className="block text-sm font-medium">Website<Input className="mt-1" name="website" type="url" /></label>
          </div>
          <label className="block text-sm font-medium">Address<Textarea className="mt-1" name="address" /></label>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            <label className="block text-sm font-medium">Bank<Input className="mt-1" name="bank" /></label>
            <label className="block text-sm font-medium">Account name<Input className="mt-1" name="account_name" /></label>
            <label className="block text-sm font-medium">Account number<Input className="mt-1" name="account_number" /></label>
            <label className="block text-sm font-medium">Branch code<Input className="mt-1" name="branch_code" /></label>
          </div>
          <label className="block text-sm font-medium">
            Quotation email wording
            <Textarea className="mt-1 min-h-48" name="quotation_email_template" placeholder={defaultQuotationEmailTemplate} />
          </label>
          <label className="block text-sm font-medium">
            Invoice email wording
            <Textarea className="mt-1 min-h-32" name="invoice_email_template" placeholder="Leave empty to use the professional default invoice wording." />
          </label>
          <label className="block text-sm font-medium">
            Pro forma email wording
            <Textarea className="mt-1 min-h-32" name="pro_forma_email_template" placeholder="Leave empty to use the professional default pro forma wording." />
          </label>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            <label className="block text-sm font-medium">Quotation terms<Textarea className="mt-1" name="quotation_terms_text" /></label>
            <label className="block text-sm font-medium">Invoice terms<Textarea className="mt-1" name="invoice_terms_text" /></label>
            <label className="block text-sm font-medium">Pro forma terms<Textarea className="mt-1" name="pro_forma_terms_text" /></label>
            <label className="block text-sm font-medium">Document footer<Textarea className="mt-1" name="footer_text" /></label>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium"><input name="is_default" type="checkbox" /> Default template</label>
          <SubmitButton pendingText="Saving letterhead...">Save letterhead</SubmitButton>
        </form>
      </Card>
      <Card>
        <CardTitle>Saved Letterheads</CardTitle>
        <div className="mt-4 grid gap-3">
          {templatesWithLogos.map((template) => (
            <section className="rounded-md border border-slate-200 p-4" key={template.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {template.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt={`${template.name} logo`} className="h-16 w-16 rounded-md border border-slate-200 object-contain p-1.5" src={template.logoUrl} />
                  ) : (
                    <div aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-400">Logo</div>
                  )}
                  <div>
                    <h2 className="font-semibold text-slate-950">{template.name}</h2>
                    <p className="text-sm text-slate-600">{template.company_name ?? "Company details not completed"}</p>
                    {template.logo_path && <p className="mt-1 text-xs font-semibold uppercase text-emerald-700">Logo uploaded</p>}
                  {template.is_default && <p className="mt-1 text-xs font-semibold uppercase text-amber-700">Default</p>}
                  <p className="mt-1 text-xs font-semibold uppercase text-slate-500">{template.layout_variant ?? "classic"} layout</p>
                  {activeSbdTemplates.filter((sbdTemplate) => sbdTemplate.letterhead_template_id === template.id).length > 0 ? (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                      <FileCheck2 size={14} aria-hidden="true" /> {activeSbdTemplates.filter((sbdTemplate) => sbdTemplate.letterhead_template_id === template.id).length} SBD linked
                    </p>
                  ) : (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-md bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                      <FileCheck2 size={14} aria-hidden="true" /> No SBD linked
                    </p>
                  )}
                </div>
              </div>
                <div className="flex flex-wrap gap-2">
                  <Link className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/sbd?letterhead=${template.id}`}>
                    <FileCheck2 size={16} aria-hidden="true" /> Add SBD
                  </Link>
                  <form action={deleteLetterhead}>
                    <input name="id" type="hidden" value={template.id} />
                    <SubmitButton pendingText="Deleting..." variant="danger">Delete</SubmitButton>
                  </form>
                </div>
              </div>
              <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
                <div><dt className="text-slate-500">Email</dt><dd>{template.email ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">Sender</dt><dd>{template.email_from_address ?? template.email ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">Phone</dt><dd>{template.phone ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">VAT</dt><dd>{template.vat_number ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">CSD</dt><dd>{template.csd_number ?? "Not set"}</dd></div>
              </dl>
              <details className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
                <summary className="cursor-pointer text-sm font-semibold text-slate-950">Edit full letterhead</summary>
                <form action={saveLetterhead} className="mt-4 space-y-4">
                  <input name="id" type="hidden" value={template.id} />
                  <input name="logo_path" type="hidden" value={template.logo_path ?? ""} />
                  <label className="block text-sm font-medium">Template name<Input className="mt-1 bg-white" name="name" defaultValue={template.name} required /></label>
                  <label className="block text-sm font-medium">
                    Replace logo
                    <Input className="mt-1 bg-white file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="logo_file" type="file" accept="image/png,image/jpeg,image/webp" />
                    <span className="mt-1 block text-xs font-normal text-slate-500">Leave empty to keep the current logo. PNG, JPEG, or WebP. Max 5MB.</span>
                  </label>
                  <label className="block text-sm font-medium">Company name<Input className="mt-1 bg-white" name="company_name" defaultValue={template.company_name ?? ""} /></label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block text-sm font-medium">From name<Input className="mt-1 bg-white" name="email_from_name" defaultValue={template.email_from_name ?? ""} /></label>
                    <label className="block text-sm font-medium">From email<Input className="mt-1 bg-white" name="email_from_address" type="email" defaultValue={template.email_from_address ?? ""} /></label>
                    <label className="block text-sm font-medium">Reply-to email<Input className="mt-1 bg-white" name="email_reply_to" type="email" defaultValue={template.email_reply_to ?? ""} /></label>
                    <label className="block text-sm font-medium">
                      Document layout
                      <select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="layout_variant" defaultValue={template.layout_variant ?? "classic"}>
                        {layoutOptions.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium">Accent color<Input className="mt-1 h-10 bg-white" name="theme_accent_color" type="color" defaultValue={template.theme_accent_color ?? "#F59E0B"} /></label>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block text-sm font-medium">Registration no.<Input className="mt-1 bg-white" name="reg_no" defaultValue={template.reg_no ?? ""} /></label>
                    <label className="block text-sm font-medium">CSD number<Input className="mt-1 bg-white" name="csd_number" defaultValue={template.csd_number ?? ""} /></label>
                    <label className="block text-sm font-medium">VAT number<Input className="mt-1 bg-white" name="vat_number" defaultValue={template.vat_number ?? ""} /></label>
                    <label className="block text-sm font-medium">Email<Input className="mt-1 bg-white" name="email" type="email" defaultValue={template.email ?? ""} /></label>
                    <label className="block text-sm font-medium">Phone<Input className="mt-1 bg-white" name="phone" defaultValue={template.phone ?? ""} /></label>
                    <label className="block text-sm font-medium">Website<Input className="mt-1 bg-white" name="website" type="url" defaultValue={template.website ?? ""} /></label>
                  </div>
                  <label className="block text-sm font-medium">Address<Textarea className="mt-1 bg-white" name="address" defaultValue={template.address ?? ""} /></label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block text-sm font-medium">Bank<Input className="mt-1 bg-white" name="bank" defaultValue={bankingValue(template.banking_details, "bank")} /></label>
                    <label className="block text-sm font-medium">Account name<Input className="mt-1 bg-white" name="account_name" defaultValue={bankingValue(template.banking_details, "account_name")} /></label>
                    <label className="block text-sm font-medium">Account number<Input className="mt-1 bg-white" name="account_number" defaultValue={bankingValue(template.banking_details, "account_number")} /></label>
                    <label className="block text-sm font-medium">Branch code<Input className="mt-1 bg-white" name="branch_code" defaultValue={bankingValue(template.banking_details, "branch_code")} /></label>
                  </div>
                  <label className="block text-sm font-medium">
                    Quotation email wording
                    <Textarea className="mt-1 min-h-48 bg-white" name="quotation_email_template" defaultValue={template.quotation_email_template ?? ""} placeholder={defaultQuotationEmailTemplate} />
                  </label>
                  <label className="block text-sm font-medium">
                    Invoice email wording
                    <Textarea className="mt-1 min-h-32 bg-white" name="invoice_email_template" defaultValue={template.invoice_email_template ?? ""} />
                  </label>
                  <label className="block text-sm font-medium">
                    Pro forma email wording
                    <Textarea className="mt-1 min-h-32 bg-white" name="pro_forma_email_template" defaultValue={template.pro_forma_email_template ?? ""} />
                  </label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block text-sm font-medium">Quotation terms<Textarea className="mt-1 bg-white" name="quotation_terms_text" defaultValue={template.quotation_terms_text ?? ""} /></label>
                    <label className="block text-sm font-medium">Invoice terms<Textarea className="mt-1 bg-white" name="invoice_terms_text" defaultValue={template.invoice_terms_text ?? ""} /></label>
                    <label className="block text-sm font-medium">Pro forma terms<Textarea className="mt-1 bg-white" name="pro_forma_terms_text" defaultValue={template.pro_forma_terms_text ?? ""} /></label>
                    <label className="block text-sm font-medium">Document footer<Textarea className="mt-1 bg-white" name="footer_text" defaultValue={template.footer_text ?? ""} /></label>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium"><input name="is_default" type="checkbox" defaultChecked={template.is_default} /> Default template</label>
                  <SubmitButton pendingText="Updating letterhead...">Update letterhead</SubmitButton>
                </form>
              </details>
            </section>
          ))}
          {templatesWithLogos.length === 0 && <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">No letterheads yet.</p>}
        </div>
      </Card>
    </div>
  );
}
