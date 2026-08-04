import { QuotationBuilder } from "@/components/quotations/quotation-builder";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function linkedLetterhead(template: { letterhead_templates?: { name?: string | null; company_name?: string | null } | Array<{ name?: string | null; company_name?: string | null }> | null }) {
  return Array.isArray(template.letterhead_templates) ? template.letterhead_templates[0] : template.letterhead_templates;
}

export default async function NewQuotationPage() {
  const supabase = await createClient();
  const [{ data: letterheads }, { data: sbdTemplates }] = await Promise.all([
    supabase.from("letterhead_templates").select("id,name,company_name").order("is_default", { ascending: false }),
    supabase
      .from("sbd_templates")
      .select("id,name,letterhead_template_id,default_undersigned_name,default_signature_image_path,missing_value_text,is_active,letterhead_templates(name,company_name)")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
  ]);
  const templates = letterheads ?? [];
  const sbdOptions = (sbdTemplates ?? []).map((template) => {
    const letterhead = linkedLetterhead(template);
    return {
      ...template,
      letterhead_company_name: letterhead?.company_name ?? null,
      letterhead_name: letterhead?.name ?? null
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-950">New Quotation</h1>
        <p className="text-sm text-slate-600">Select a letterhead, upload or paste scope, then review extracted details and line items.</p>
      </div>
      <QuotationBuilder sbdTemplates={sbdOptions} templates={templates} />
    </div>
  );
}
