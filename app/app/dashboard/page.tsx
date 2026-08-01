import { FilePlus2, Stamp, Upload } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { centsToRand } from "@/lib/pricing/money";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("*").order("created_at", { ascending: false }).limit(25);
  const documents = data ?? [];

  const quotations = documents.filter((document) => document.document_type === "quotation");
  const invoices = documents.filter((document) => document.document_type === "invoice");
  const totalQuoted = quotations.reduce((sum, document) => sum + Number(document.total_cents ?? 0), 0);
  const totalInvoiced = invoices.reduce((sum, document) => sum + Number(document.total_cents ?? 0), 0);
  const stats = [
    ["Total quotations", quotations.length],
    ["Total invoices", invoices.length],
    ["Draft documents", documents.filter((document) => document.status === "draft").length],
    ["Final documents", documents.filter((document) => document.status === "final").length],
    ["Sent documents", documents.filter((document) => document.status === "sent").length],
    ["Accepted quotations", quotations.filter((document) => document.status === "accepted").length],
    ["Paid invoices", invoices.filter((document) => document.status === "paid").length],
    ["Total quoted value", centsToRand(totalQuoted)],
    ["Total invoiced value", centsToRand(totalInvoiced)]
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Dashboard</h1>
          <p className="text-sm text-slate-600">Track quotations, invoices and document activity.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="inline-flex h-10 items-center gap-2 rounded-md bg-[#F59E0B] px-4 text-sm font-semibold text-slate-950" href="/app/quotations/new">
            <FilePlus2 size={16} /> New Quotation
          </a>
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href="/app/templates">
            <Stamp size={16} /> New Letterhead
          </a>
          <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href="/app/quotations/new">
            <Upload size={16} /> Upload RFQ
          </a>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
        {stats.map(([label, value]) => (
          <Card className="p-4" key={label}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
          </Card>
        ))}
      </div>
      <Card>
        <CardTitle>Recent Documents</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-2">Number</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Client</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Actions</th></tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <tr className="border-t border-slate-200" key={document.id}>
                  <td className="px-3 py-2 font-medium"><a href={`/app/quotations/${document.id}`}>{document.document_number}</a></td>
                  <td className="px-3 py-2 capitalize">{document.document_type}</td>
                  <td className="px-3 py-2">{document.client_name}</td>
                  <td className="px-3 py-2 capitalize">{document.status}</td>
                  <td className="px-3 py-2">{centsToRand(Number(document.total_cents ?? 0))}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      <a className="font-semibold text-slate-700" href={`/app/quotations/${document.id}`}>View</a>
                      {document.document_type === "quotation" && <a className="font-semibold text-amber-700" href={`/app/quotations/${document.id}/edit`}>Edit</a>}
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
