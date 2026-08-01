import { FilePlus2 } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

export default async function QuotationsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("*").eq("document_type", "quotation").order("created_at", { ascending: false });
  const quotations = data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Quotations</h1>
        <a className="inline-flex h-10 items-center gap-2 rounded-md bg-[#F59E0B] px-4 text-sm font-semibold text-slate-950" href="/app/quotations/new">
          <FilePlus2 size={16} /> New Quotation
        </a>
      </div>
      <Card>
        <CardTitle>All Quotations</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-2">Number</th><th className="px-3 py-2">Client</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Actions</th></tr>
            </thead>
            <tbody>
              {quotations.map((quote) => (
                <tr className="border-t border-slate-200" key={quote.id}>
                  <td className="px-3 py-2 font-medium"><a href={`/app/quotations/${quote.id}`}>{quote.document_number}</a></td>
                  <td className="px-3 py-2">{quote.client_name}</td>
                  <td className="px-3 py-2 capitalize">{quote.status}</td>
                  <td className="px-3 py-2">{quote.document_date}</td>
                  <td className="px-3 py-2">{centsToRand(Number(quote.total_cents ?? 0))}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      <a className="font-semibold text-slate-700" href={`/app/quotations/${quote.id}`}>View</a>
                      <a className="font-semibold text-amber-700" href={`/app/quotations/${quote.id}/edit`}>Edit</a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
