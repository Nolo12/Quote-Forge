import { FileText } from "lucide-react";

export function AppLogo() {
  return (
    <div className="flex items-center gap-2 font-semibold text-slate-950">
      <span className="flex size-9 items-center justify-center rounded-md bg-[#F59E0B] text-slate-950">
        <FileText size={19} aria-hidden="true" />
      </span>
      <span>Quote Forge</span>
    </div>
  );
}
