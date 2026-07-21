import { ReceiptText } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { centsToRand, randToCents } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

export default async function InvoicesPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("*").eq("document_type", "invoice").order("created_at", { ascending: false });
  const invoices = data ?? [];

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><ReceiptText size={22} /> Invoices</h1>
      <Card>
        <CardTitle>All Invoices</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Number</th><th className="px-3 py-2">Client</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Due</th><th className="px-3 py-2">Total</th></tr></thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr className="border-t border-slate-200" key={invoice.id}>
                  <td className="px-3 py-2 font-medium"><a href={`/app/quotations/${invoice.id}`}>{invoice.document_number}</a></td>
                  <td className="px-3 py-2">{invoice.client_name}</td>
                  <td className="px-3 py-2 capitalize">{invoice.status}</td>
                  <td className="px-3 py-2">{invoice.due_date ?? "Not set"}</td>
                  <td className="px-3 py-2">{centsToRand(randToCents(Number(invoice.total ?? 0)))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
