import { Download, Mail, ReceiptText } from "lucide-react";
import { notFound } from "next/navigation";
import { convertQuotationToInvoice } from "../../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";
import type { QuoteLineItem } from "@/lib/validation/documents";

export default async function DocumentDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: document } = await supabase.from("documents").select("*, letterhead_templates(*)").eq("id", id).eq("user_id", user.id).single();
  if (!document) notFound();

  const items = (Array.isArray(document.items) ? document.items : []) as QuoteLineItem[];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{document.document_number}</h1>
          <p className="text-sm capitalize text-slate-600">{document.document_type} for {document.client_name}</p>
        </div>
        <div className="flex gap-2">
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/documents/${document.id}/pdf`}><Download size={16} /> PDF</a>
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/app/quotations/${document.id}/email`}><Mail size={16} /> Email draft</a>
        </div>
      </div>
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
