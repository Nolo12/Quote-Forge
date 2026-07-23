import { QuotationBuilder } from "@/components/quotations/quotation-builder";
import { createClient } from "@/lib/supabase/server";

export default async function NewQuotationPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("letterhead_templates").select("id,name,company_name").order("is_default", { ascending: false });
  const templates = data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-950">New Quotation</h1>
        <p className="text-sm text-slate-600">Select a letterhead, upload or paste scope, then review extracted details and line items.</p>
      </div>
      <QuotationBuilder templates={templates} />
    </div>
  );
}
