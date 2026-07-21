import { AppLogo } from "@/components/shared/app-logo";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <AppLogo />
          <nav className="flex items-center gap-4 text-sm font-medium text-slate-700">
            <a href="/pricing">Pricing</a>
            <a className="rounded-md bg-[#F59E0B] px-4 py-2 text-slate-950" href="/login">
              Sign in
            </a>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
