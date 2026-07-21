export default function PricingPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-950">Pricing</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          ["Free", "Manual quotations, PDFs and limited AI by your configured free-tier keys."],
          ["Team", "Shared templates, approval workflows and higher usage limits."],
          ["Enterprise", "Custom compliance, procurement workflows and support."]
        ].map(([name, body]) => (
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-soft" key={name}>
            <h2 className="text-xl font-semibold">{name}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">{body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
