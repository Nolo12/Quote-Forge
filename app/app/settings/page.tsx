import { Card, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user?.id ?? "").maybeSingle();

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <CardTitle>Business Defaults</CardTitle>
        <dl className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-md bg-slate-50 p-3"><dt className="text-sm text-slate-500">Email</dt><dd className="font-medium">{profile?.email ?? user?.email}</dd></div>
          <div className="rounded-md bg-slate-50 p-3"><dt className="text-sm text-slate-500">Currency</dt><dd className="font-medium">{profile?.currency ?? "ZAR"}</dd></div>
          <div className="rounded-md bg-slate-50 p-3"><dt className="text-sm text-slate-500">Default VAT</dt><dd className="font-medium">{profile?.default_vat_rate ?? "15.00"}%</dd></div>
          <div className="rounded-md bg-slate-50 p-3"><dt className="text-sm text-slate-500">Auth provider</dt><dd className="font-medium">Supabase</dd></div>
        </dl>
      </Card>
      <Card>
        <CardTitle>Data Safety</CardTitle>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Quote Forge stores application data in Supabase, not Codex chat history or local execution state. Service-role, AI and email keys are server-only.
        </p>
      </Card>
    </div>
  );
}
