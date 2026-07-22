import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { Card, CardTitle } from "@/components/ui/card";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false
  }
};

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const hasSupabaseConfig = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!hasSupabaseConfig) {
    return (
      <main className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardTitle>Supabase setup required</CardTitle>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local`, then restart the dev server. Google sign-in also needs the Supabase Google provider enabled with `/auth/callback` as the redirect path.
            </p>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppSidebar />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
