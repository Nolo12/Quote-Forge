import { ArrowRight, CheckCircle2, FileUp, Search, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-amber-600">South African quotations and invoices</p>
            <h1 className="mt-4 text-4xl font-bold tracking-normal text-slate-950 md:text-6xl">Quote Forge</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
              Build reviewed quotations from RFQs, reusable letterheads, researched supplier guidance, exact VAT calculations and professional PDFs.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a className="inline-flex h-11 items-center gap-2 rounded-md bg-[#F59E0B] px-5 font-semibold text-slate-950" href="/register">
                Start free <ArrowRight size={18} aria-hidden="true" />
              </a>
              <a className="inline-flex h-11 items-center rounded-md border border-slate-200 bg-white px-5 font-semibold text-slate-900" href="/login">
                Sign in
              </a>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
            <div className="rounded-md bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <p className="text-sm text-slate-500">Quotation</p>
                  <p className="font-semibold text-slate-950">QUO-20260721-0001</p>
                </div>
                <span className="rounded-md bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">Draft</span>
              </div>
              <div className="mt-5 space-y-3 text-sm">
                {["RFQ extraction ready for review", "Supplier prices kept separate from target pricing", "VAT defaults to 15% and stays configurable"].map((item) => (
                  <div className="flex items-center gap-3" key={item}>
                    <CheckCircle2 className="text-emerald-600" size={18} aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-10 md:grid-cols-3">
        {[
          { icon: FileUp, title: "Letterheads", body: "Create templates manually or review AI-extracted issuer details." },
          { icon: Search, title: "Market Research", body: "Research only after an explicit click and keep source URLs visible." },
          { icon: ShieldCheck, title: "RLS First", body: "Supabase policies restrict every user-owned row to the authenticated user." }
        ].map((feature) => (
          <div className="rounded-lg border border-slate-200 bg-white p-5" key={feature.title}>
            <feature.icon className="text-amber-600" aria-hidden="true" />
            <h2 className="mt-4 font-semibold text-slate-950">{feature.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{feature.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
