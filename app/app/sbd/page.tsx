import { Archive, Download, FileCheck2, Save, Upload } from "lucide-react";
import { archiveSbdTemplate, saveSbdTemplate, updateSbdTemplate } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { createClient } from "@/lib/supabase/server";

type SbdPageProps = {
  searchParams: { error?: string; letterhead?: string; message?: string; saved?: string };
};

export const dynamic = "force-dynamic";

const logicalFields = [
  ["undersigned_name", "Undersigned name"],
  ["signed_date", "Date"],
  ["signature", "Signature image"]
] as const;

function textMapping(mapping: unknown, key: string) {
  if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) return "";
  const value = (mapping as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function overlayValue(mapping: unknown, key: string, field: string) {
  if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) return "";
  const placement = (mapping as Record<string, unknown>)[key];
  if (!placement || typeof placement !== "object" || Array.isArray(placement)) return "";
  const value = (placement as Record<string, unknown>)[field];
  return typeof value === "number" || typeof value === "string" ? String(value) : "";
}

export default async function SbdDocumentsPage({ searchParams }: SbdPageProps) {
  const supabase = await createClient();
  const [{ data }, { data: letterheads }] = await Promise.all([
    supabase.from("sbd_templates").select("*, letterhead_templates(name,company_name)").order("created_at", { ascending: false }),
    supabase.from("letterhead_templates").select("id,name,company_name").order("is_default", { ascending: false })
  ]);
  const templates = data ?? [];
  const letterheadOptions = letterheads ?? [];
  const activeCount = templates.filter((template) => template.is_active).length;
  const activeLimitReached = activeCount >= 5;
  const selectedLetterheadId = letterheadOptions.some((letterhead) => letterhead.id === searchParams.letterhead)
    ? searchParams.letterhead
    : "";

  return (
    <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
      <Card>
        <CardTitle>SBD Documents</CardTitle>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Upload up to 5 filled reusable SBD PDFs. Each SBD must be linked to a company letterhead, so Thabitha, Bakwa and other companies can keep their own SBD template, signature and undersigned name.
        </p>
        {letterheadOptions.length === 0 && (
          <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Create a letterhead first, then return here to upload that company&apos;s SBD.
          </p>
        )}
        {searchParams.error && <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{searchParams.error}</p>}
        {searchParams.message && <p className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{searchParams.message}</p>}
        {activeLimitReached && (
          <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            You already have 5 active SBD templates. Archive one saved SBD before adding another company SBD.
          </p>
        )}
        <form action={saveSbdTemplate} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">
            SBD name
            <Input className="mt-1" name="name" placeholder="SBD 4 - Declaration of Interest" required />
          </label>
          <label className="block text-sm font-medium">
            Company letterhead
            <select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="letterhead_template_id" defaultValue={selectedLetterheadId} required>
              <option value="">Select company for this SBD</option>
              {letterheadOptions.map((letterhead) => (
                <option key={letterhead.id} value={letterhead.id}>
                  {letterhead.company_name || letterhead.name}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-slate-500">When this company is selected on a quote, this SBD is saved to the template list and selected automatically for email attachments.</span>
          </label>
          <label className="block text-sm font-medium">
            Default undersigned name
            <Input className="mt-1" name="default_undersigned_name" placeholder="Name used when this SBD is selected" />
          </label>
          <label className="block text-sm font-medium">
            Default signature image
            <Input className="mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="default_signature_file" type="file" accept="image/png,image/jpeg" />
            <span className="mt-1 block text-xs font-normal text-slate-500">PNG or JPEG. Saved once and reused for future quotations.</span>
          </label>
          <input name="missing_value_text" type="hidden" value="Not available" />
          <label className="block text-sm font-medium">
            Upload PDF
            <Input className="mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="sbd_file" type="file" accept="application/pdf" required />
            <span className="mt-1 block text-xs font-normal text-slate-500">PDF only. Max 15MB. Active SBDs: {activeCount}/5.</span>
          </label>
          <SubmitButton disabled={activeLimitReached || letterheadOptions.length === 0} pendingText="Saving SBD...">
            <Upload size={16} aria-hidden="true" /> Save SBD
          </SubmitButton>
        </form>
      </Card>

      <Card>
        <CardTitle>Saved SBD Templates</CardTitle>
        <div className="mt-4 grid gap-3">
          {templates.map((template) => {
            const detectedFields = Array.isArray(template.detected_fields) ? template.detected_fields.filter((field: unknown): field is string => typeof field === "string") : [];
            return (
              <section
                className={`rounded-md border p-4 ${searchParams.saved === template.id ? "border-emerald-300 bg-emerald-50/50" : "border-slate-200"}`}
                key={template.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 font-semibold text-slate-950">
                      <FileCheck2 size={18} aria-hidden="true" /> {template.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {template.is_active ? "Active" : "Archived"} | {detectedFields.length} standard fillable field{detectedFields.length === 1 ? "" : "s"} detected
                    </p>
                    {detectedFields.length === 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        If this PDF opens as fillable in Adobe, it may use XFA/dynamic fields. Use overlay positions or export it as a standard AcroForm PDF.
                      </p>
                    )}
                    <p className="mt-1 text-sm text-slate-600">
                      Company: {Array.isArray(template.letterhead_templates)
                        ? template.letterhead_templates[0]?.company_name || template.letterhead_templates[0]?.name || "Not linked"
                        : template.letterhead_templates?.company_name || template.letterhead_templates?.name || "Not linked"}
                    </p>
                    <p className="mt-1 text-xs font-semibold uppercase text-slate-500">
                      {template.default_signature_image_path ? "Default signature saved" : "No default signature"}
                    </p>
                    {template.is_active && (
                      <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                        Available for quotations and email attachments.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={`/api/sbd/templates/${template.id}/original`}>
                      <Download size={16} aria-hidden="true" /> Original
                    </a>
                    {template.is_active && (
                      <form action={archiveSbdTemplate}>
                        <input name="id" type="hidden" value={template.id} />
                        <SubmitButton pendingText="Archiving..." variant="secondary">
                          <Archive size={16} aria-hidden="true" /> Archive
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </div>

                <details className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-950">Map editable SBD fields</summary>
                  <form action={updateSbdTemplate} className="mt-4 space-y-5">
                    <input name="id" type="hidden" value={template.id} />
                    <label className="block text-sm font-medium">
                      SBD name
                      <Input className="mt-1 bg-white" name="name" defaultValue={template.name} required />
                    </label>
                    <label className="block text-sm font-medium">
                      Company letterhead
                      <select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="letterhead_template_id" defaultValue={template.letterhead_template_id ?? ""} required>
                        <option value="">Select company for this SBD</option>
                        {letterheadOptions.map((letterhead) => (
                          <option key={letterhead.id} value={letterhead.id}>
                            {letterhead.company_name || letterhead.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium">
                      Default undersigned name
                      <Input className="mt-1 bg-white" name="default_undersigned_name" defaultValue={template.default_undersigned_name ?? ""} />
                    </label>
                    <input name="missing_value_text" type="hidden" value={template.missing_value_text ?? "Not available"} />
                    <label className="block text-sm font-medium">
                      Replace default signature
                      <Input className="mt-1 bg-white file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="default_signature_file" type="file" accept="image/png,image/jpeg" />
                      <span className="mt-1 block text-xs font-normal text-slate-500">Leave empty to keep the saved signature. PNG or JPEG, max 5MB.</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input name="is_active" type="checkbox" defaultChecked={template.is_active} /> Active
                    </label>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-950">Fillable PDF field mapping</h3>
                      <p className="mt-1 text-xs text-slate-500">Use exact detected field names for date, undersigned name and signature. Leave blank when using flat overlay positions.</p>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        {logicalFields.map(([key, label]) => (
                          <label className="block text-sm font-medium" key={key}>
                            {label}
                            <Input className="mt-1 bg-white" list={`fields-${template.id}`} name={`field_mapping_${key}`} defaultValue={textMapping(template.field_mapping, key)} />
                          </label>
                        ))}
                      </div>
                      <datalist id={`fields-${template.id}`}>
                        {detectedFields.map((field: string) => (
                          <option key={field} value={field} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-950">Flat PDF overlay positions</h3>
                      <p className="mt-1 text-xs text-slate-500">Coordinates use PDF points from the bottom-left of the page. Add x and y only for date, undersigned name and signature overlays.</p>
                      <div className="mt-3 grid gap-4">
                        {logicalFields.map(([key, label]) => (
                          <div className="rounded-md border border-slate-200 bg-white p-3" key={key}>
                            <p className="text-sm font-semibold text-slate-950">{label}</p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                              <label className="block text-xs font-medium text-slate-600">Page<Input className="mt-1" name={`overlay_${key}_page`} type="number" min="1" defaultValue={overlayValue(template.overlay_mapping, key, "page") || "1"} /></label>
                              <label className="block text-xs font-medium text-slate-600">X<Input className="mt-1" name={`overlay_${key}_x`} type="number" step="0.1" defaultValue={overlayValue(template.overlay_mapping, key, "x")} /></label>
                              <label className="block text-xs font-medium text-slate-600">Y<Input className="mt-1" name={`overlay_${key}_y`} type="number" step="0.1" defaultValue={overlayValue(template.overlay_mapping, key, "y")} /></label>
                              <label className="block text-xs font-medium text-slate-600">Width<Input className="mt-1" name={`overlay_${key}_width`} type="number" step="0.1" defaultValue={overlayValue(template.overlay_mapping, key, "width")} /></label>
                              <label className="block text-xs font-medium text-slate-600">Height<Input className="mt-1" name={`overlay_${key}_height`} type="number" step="0.1" defaultValue={overlayValue(template.overlay_mapping, key, "height")} /></label>
                              <label className="block text-xs font-medium text-slate-600">Font<Input className="mt-1" name={`overlay_${key}_fontSize`} type="number" min="6" max="48" defaultValue={overlayValue(template.overlay_mapping, key, "fontSize") || "10"} /></label>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <SubmitButton pendingText="Saving mapping...">
                      <Save size={16} aria-hidden="true" /> Save mapping
                    </SubmitButton>
                  </form>
                </details>
              </section>
            );
          })}
          {templates.length === 0 && <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">No SBD documents uploaded yet.</p>}
        </div>
      </Card>
    </div>
  );
}
