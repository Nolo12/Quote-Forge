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
    </div>
  );
}
