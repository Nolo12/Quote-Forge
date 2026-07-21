import { deleteLetterhead, saveLetterhead } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/server";

export default async function TemplatesPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("letterhead_templates").select("*").order("created_at", { ascending: false });
  const templates = data ?? [];

  return (
    <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
      <Card>
        <CardTitle>New Letterhead</CardTitle>
        <p className="mt-2 text-sm text-slate-600">Create templates manually. AI extraction routes return draft fields for review and never save automatically.</p>
        <form action={saveLetterhead} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">Template name<Input className="mt-1" name="name" required /></label>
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
          <Button type="submit">Save letterhead</Button>
        </form>
      </Card>
      <Card>
        <CardTitle>Saved Letterheads</CardTitle>
        <div className="mt-4 grid gap-3">
          {templates.map((template) => (
            <section className="rounded-md border border-slate-200 p-4" key={template.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-950">{template.name}</h2>
                  <p className="text-sm text-slate-600">{template.company_name ?? "Company details not completed"}</p>
                  {template.is_default && <p className="mt-1 text-xs font-semibold uppercase text-amber-700">Default</p>}
                </div>
                <form action={deleteLetterhead}>
                  <input name="id" type="hidden" value={template.id} />
                  <Button type="submit" variant="danger">Delete</Button>
                </form>
              </div>
              <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
                <div><dt className="text-slate-500">Email</dt><dd>{template.email ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">Phone</dt><dd>{template.phone ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">VAT</dt><dd>{template.vat_number ?? "Not set"}</dd></div>
                <div><dt className="text-slate-500">CSD</dt><dd>{template.csd_number ?? "Not set"}</dd></div>
              </dl>
            </section>
          ))}
          {templates.length === 0 && <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">No letterheads yet.</p>}
        </div>
      </Card>
    </div>
  );
}
