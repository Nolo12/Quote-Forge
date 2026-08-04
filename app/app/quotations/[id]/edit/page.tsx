import { notFound } from "next/navigation";
import { updateDocument } from "../../../actions";
import { QuotationBuilder } from "@/components/quotations/quotation-builder";
import { createClient } from "@/lib/supabase/server";
import type { QuoteLineItem } from "@/lib/validation/documents";

export const dynamic = "force-dynamic";

function linkedLetterhead(template: { letterhead_templates?: { name?: string | null; company_name?: string | null } | Array<{ name?: string | null; company_name?: string | null }> | null }) {
  return Array.isArray(template.letterhead_templates) ? template.letterhead_templates[0] : template.letterhead_templates;
}

export default async function EditQuotationPage({ params }: { params: { id: string } }) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const [{ data: document }, { data: templates }, { data: sbdTemplates }, { data: sbdAttachment }] = await Promise.all([
    supabase.from("documents").select("*").eq("id", params.id).eq("user_id", user.id).single(),
    supabase.from("letterhead_templates").select("id,name,company_name").order("is_default", { ascending: false }),
    supabase
      .from("sbd_templates")
      .select("id,name,letterhead_template_id,default_undersigned_name,default_signature_image_path,missing_value_text,is_active,letterhead_templates(name,company_name)")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase.from("document_sbd_attachments").select("*").eq("document_id", params.id).eq("user_id", user.id).maybeSingle()
  ]);

  if (!document || document.document_type !== "quotation") notFound();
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
        <h1 className="text-2xl font-bold text-slate-950">Edit Quotation</h1>
        <p className="text-sm text-slate-600">Update the saved quotation, recalculate target pricing when needed, then save your changes.</p>
      </div>
      <QuotationBuilder
        cancelHref={`/app/quotations/${document.id}`}
        formAction={updateDocument}
        initialDocument={{
          id: document.id,
          template_id: document.template_id,
          rfq_number: document.rfq_number,
          rfq_file_path: document.rfq_file_path,
          document_date: document.document_date,
          client_name: document.client_name,
          client_email: document.client_email,
          client_phone: document.client_phone,
          client_address: document.client_address,
          client_details: document.client_details,
          items: (Array.isArray(document.items) ? document.items : []) as QuoteLineItem[],
          target_total_cents: document.target_total_cents,
          vat_option: document.vat_option,
          vat_rate: Number(document.vat_rate ?? 15),
          validity: document.validity,
          delivery_note: document.delivery_note,
          notes: document.notes,
          status: document.status
        }}
        initialSbdAttachment={sbdAttachment}
        sbdTemplates={sbdOptions}
        submitLabel="Update quotation"
        templates={templates ?? []}
      />
    </div>
  );
}
