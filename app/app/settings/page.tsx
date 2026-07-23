import { updateProfileSettings } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user?.id ?? "").maybeSingle();
  const { data: aiUsage } = await supabase
    .from("ai_usage_logs")
    .select("operation,provider,successful,input_units,output_units,created_at")
    .eq("user_id", user?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(100);
  const usageSummary = Object.values(
    (aiUsage ?? []).reduce<Record<string, { key: string; operation: string; provider: string; calls: number; failures: number; inputUnits: number; outputUnits: number }>>((summary, row) => {
      const key = `${row.operation}:${row.provider}`;
      summary[key] ??= { key, operation: row.operation, provider: row.provider, calls: 0, failures: 0, inputUnits: 0, outputUnits: 0 };
      summary[key].calls += 1;
      summary[key].failures += row.successful ? 0 : 1;
      summary[key].inputUnits += Number(row.input_units ?? 0);
      summary[key].outputUnits += Number(row.output_units ?? 0);
      return summary;
    }, {})
  ).sort((a, b) => b.calls - a.calls);

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <CardTitle>Business Defaults</CardTitle>
        <form action={updateProfileSettings} className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium">
            Full name
            <Input className="mt-1" name="full_name" defaultValue={profile?.full_name ?? ""} />
          </label>
          <label className="text-sm font-medium">
            Email
            <Input className="mt-1" value={profile?.email ?? user?.email ?? ""} readOnly />
          </label>
          <label className="text-sm font-medium">
            Currency
            <Input className="mt-1 uppercase" name="currency" defaultValue={profile?.currency ?? "ZAR"} maxLength={3} required />
          </label>
          <label className="text-sm font-medium">
            Default VAT
            <Input className="mt-1" name="default_vat_rate" type="number" min="0" max="100" step="0.01" defaultValue={profile?.default_vat_rate ?? "15.00"} required />
          </label>
          <div className="md:col-span-2">
            <Button type="submit">Save settings</Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardTitle>Data Safety</CardTitle>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Quote Forge stores application data in Supabase, not Codex chat history or local execution state. Service-role, AI and email keys are server-only.
        </p>
      </Card>
      <Card>
        <CardTitle>AI Usage</CardTitle>
        <p className="mt-3 text-sm leading-6 text-slate-600">Estimated usage from the latest 100 logged AI attempts. Provider dashboards remain the source of truth for exact quota.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-2">Operation</th><th className="px-3 py-2">Provider</th><th className="px-3 py-2">Calls</th><th className="px-3 py-2">Failures</th><th className="px-3 py-2">Input units</th><th className="px-3 py-2">Output units</th></tr>
            </thead>
            <tbody>
              {usageSummary.map((row) => (
                <tr className="border-t border-slate-200" key={row.key}>
                  <td className="px-3 py-2">{row.operation}</td>
                  <td className="px-3 py-2">{row.provider}</td>
                  <td className="px-3 py-2">{row.calls}</td>
                  <td className="px-3 py-2">{row.failures}</td>
                  <td className="px-3 py-2">{row.inputUnits}</td>
                  <td className="px-3 py-2">{row.outputUnits}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {usageSummary.length === 0 && <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">No AI usage has been logged yet.</p>}
        </div>
      </Card>
    </div>
  );
}
