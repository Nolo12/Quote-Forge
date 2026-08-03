import { QuotationBuilder } from "@/components/quotations/quotation-builder";
import { createClient } from "@/lib/supabase/server";

export default async function NewQuotationPage() {
  const supabase = await createClient();
  const [{ data: letterheads }, { data: sbdTemplates }] = await Promise.all([
    supabase.from("letterhead_templates").select("id,name,company_name").order("is_default", { ascending: false }),
    supabase
      .from("sbd_templates")
      .select("id,name,letterhead_template_id,default_undersigned_name,default_signature_image_path,missing_value_text,is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
  ]);
  const templates = letterheads ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-950">New Quotation</h1>
        <p className="text-sm text-slate-600">Select a letterhead, upload or paste scope, then review extracted details and line items.</p>
      </div>
      <QuotationBuilder sbdTemplates={sbdTemplates ?? []} templates={templates} />
    </div>
  );
}
