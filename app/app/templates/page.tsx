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

export default async function TemplatesPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("letterhead_templates").select("*").order("created_at", { ascending: false });
  const templates = data ?? [];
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
                    <img alt={`${template.name} logo`} className="h-12 w-12 rounded-md border border-slate-200 object-contain p-1" src={template.logoUrl} />
                  ) : (
                    <div aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-400">Logo</div>
                  )}
                  <div>
                    <h2 className="font-semibold text-slate-950">{template.name}</h2>
                    <p className="text-sm text-slate-600">{template.company_name ?? "Company details not completed"}</p>
                    {template.logo_path && <p className="mt-1 text-xs font-semibold uppercase text-emerald-700">Logo uploaded</p>}
                    {template.is_default && <p className="mt-1 text-xs font-semibold uppercase text-amber-700">Default</p>}
                  </div>
                </div>
                <form action={deleteLetterhead}>
                  <input name="id" type="hidden" value={template.id} />
                  <SubmitButton pendingText="Deleting..." variant="danger">Delete</SubmitButton>
                </form>
              </div>
              <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
                <div><dt className="text-slate-500">Email</dt><dd>{template.email ?? "Not set"}</dd></div>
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
