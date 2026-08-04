import { saveBrowserUseSettings, testBrowserUseSettings, updateProfileSettings } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage({ searchParams }: { searchParams?: { success?: string; error?: string } }) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user?.id ?? "").maybeSingle();
  const { data: browserUseSettings } = await supabase
    .from("ai_provider_settings")
    .select("enabled,model,max_cost_usd,proxy_country_code,encrypted_api_key")
    .eq("user_id", user?.id ?? "")
    .eq("provider_key", "browser_use")
    .maybeSingle();
  const { data: aiUsage } = await supabase
    .from("ai_usage_logs")
    .select("operation,provider,successful,input_units,output_units,total_cost_usd,provider_session_id,created_at")
    .eq("user_id", user?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(100);
  const usageSummary = Object.values(
    (aiUsage ?? []).reduce<Record<string, { key: string; operation: string; provider: string; calls: number; failures: number; inputUnits: number; outputUnits: number; costUsd: number }>>((summary, row) => {
      const key = `${row.operation}:${row.provider}`;
      summary[key] ??= { key, operation: row.operation, provider: row.provider, calls: 0, failures: 0, inputUnits: 0, outputUnits: 0, costUsd: 0 };
      summary[key].calls += 1;
      summary[key].failures += row.successful ? 0 : 1;
      summary[key].inputUnits += Number(row.input_units ?? 0);
      summary[key].outputUnits += Number(row.output_units ?? 0);
      summary[key].costUsd += Number(row.total_cost_usd ?? 0);
      return summary;
    }, {})
  ).sort((a, b) => b.calls - a.calls);
  const successMessage = searchParams?.success ? decodeURIComponent(searchParams.success) : null;
  const errorMessage = searchParams?.error ? decodeURIComponent(searchParams.error) : null;

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      {successMessage && <p className="rounded-md bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{successMessage}</p>}
      {errorMessage && <p className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800">{errorMessage}</p>}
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
            <SubmitButton pendingText="Saving settings...">Save settings</SubmitButton>
          </div>
        </form>
      </Card>
      <Card>
        <CardTitle>AI Providers</CardTitle>
        <p className="mt-3 text-sm leading-6 text-slate-600">Browser Use Cloud powers market price research. Keys are encrypted server-side and are never shown again after saving.</p>
        <form action={saveBrowserUseSettings} className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">
            Browser Use API key
            <Input className="mt-1" name="api_key" placeholder={browserUseSettings?.encrypted_api_key ? "Saved key is configured. Leave empty to keep it." : "Paste Browser Use API key starting with bu_"} type="password" />
            <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
              Browser Use keys start with bu_. If this key was pasted anywhere public, rotate it in Browser Use Cloud and save the fresh key here.
            </span>
          </label>
          <label className="text-sm font-medium">
            Model
            <Input className="mt-1" name="model" defaultValue={browserUseSettings?.model ?? "bu-mini"} required />
          </label>
          <label className="text-sm font-medium">
            Max cost per request USD
            <Input className="mt-1" name="max_cost_usd" type="number" min="0.01" max="1" step="0.01" defaultValue={browserUseSettings?.max_cost_usd ?? "0.10"} required />
          </label>
          <label className="text-sm font-medium">
            Proxy country
            <Input className="mt-1 lowercase" name="proxy_country_code" maxLength={2} defaultValue={browserUseSettings?.proxy_country_code ?? "za"} required />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input name="enabled" type="checkbox" defaultChecked={browserUseSettings?.enabled ?? false} /> Enable Browser Use market research
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <SubmitButton pendingText="Saving Browser Use...">Save Browser Use</SubmitButton>
          </div>
        </form>
        <form action={testBrowserUseSettings} className="mt-3">
          <SubmitButton pendingText="Testing Browser Use..." variant="secondary">Test Browser Use</SubmitButton>
        </form>
        <p className="mt-3 text-xs font-semibold uppercase text-slate-500">
          Status: {browserUseSettings?.encrypted_api_key ? "Key saved" : "Missing key"} {browserUseSettings?.enabled ? "and enabled" : "and disabled"}
        </p>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          If the test fails after changing Vercel environment variables, save the key again so it is encrypted with the current AI_SETTINGS_ENCRYPTION_KEY.
        </p>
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
              <tr><th className="px-3 py-2">Operation</th><th className="px-3 py-2">Provider</th><th className="px-3 py-2">Calls</th><th className="px-3 py-2">Failures</th><th className="px-3 py-2">Input units</th><th className="px-3 py-2">Output units</th><th className="px-3 py-2">Cost USD</th></tr>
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
                  <td className="px-3 py-2">{row.costUsd ? row.costUsd.toFixed(4) : "-"}</td>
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
