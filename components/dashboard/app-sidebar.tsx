import { FileCheck2, FilePlus2, Home, ReceiptText, Settings, Stamp, Upload } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { AppLogo } from "@/components/shared/app-logo";
import { SubmitButton } from "@/components/ui/submit-button";

const links = [
  { href: "/app/dashboard", label: "Dashboard", icon: Home },
  { href: "/app/quotations", label: "Quotations", icon: FilePlus2 },
  { href: "/app/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/app/templates", label: "Letterheads", icon: Stamp },
  { href: "/app/sbd", label: "SBD Documents", icon: FileCheck2 },
  { href: "/app/settings", label: "Settings", icon: Settings }
];

export function AppSidebar() {
  return (
    <aside className="border-b border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:border-b-0 lg:border-r">
      <div className="flex h-full flex-col gap-6 p-4">
        <AppLogo />
        <nav className="grid gap-1">
          {links.map((link) => (
            <a className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100" href={link.href} key={link.href}>
              <link.icon size={18} aria-hidden="true" />
              {link.label}
            </a>
          ))}
        </nav>
        <a className="mt-auto inline-flex items-center gap-2 rounded-md bg-[#F59E0B] px-3 py-2 text-sm font-semibold text-slate-950" href="/app/quotations/new">
          <Upload size={18} aria-hidden="true" />
          Upload RFQ
        </a>
        <form action={signOut}>
          <SubmitButton className="w-full" pendingText="Logging out..." variant="secondary">
            Log out
          </SubmitButton>
        </form>
      </div>
    </aside>
  );
}
