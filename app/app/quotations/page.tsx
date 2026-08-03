import { FilePlus2, Trash2 } from "lucide-react";
import { deleteQuotation } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

type QuotationsPageProps = {
  searchParams: { error?: string; message?: string };
};

export default async function QuotationsPage({ searchParams }: QuotationsPageProps) {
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
      {searchParams.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{searchParams.error}</p>}
      {searchParams.message && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{searchParams.message}</p>}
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
                      <form action={deleteQuotation}>
                        <input name="id" type="hidden" value={quote.id} />
                        <SubmitButton className="h-auto px-0 text-red-700 hover:bg-transparent" pendingText="Deleting..." variant="ghost">
                          <Trash2 size={14} aria-hidden="true" /> Delete
                        </SubmitButton>
                      </form>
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
