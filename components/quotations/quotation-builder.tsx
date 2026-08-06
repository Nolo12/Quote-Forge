"use client";

import { useMemo, useState } from "react";
import { Copy, ExternalLink, FileCheck2, FileText, GripVertical, Plus, Save, Search, Trash2, WandSparkles } from "lucide-react";
import { saveDocument } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { calculateDocumentTotals, calculateLineTotal, calculateMarkupUnitPrice, redistributeTargetTotal } from "@/lib/pricing/engine";
import { centsToRand, randToCents } from "@/lib/pricing/money";
import { currentLocalDateString } from "@/lib/sbd/defaults";
import type { QuoteDocument, QuoteLineItem } from "@/lib/validation/documents";

type TemplateOption = {
  id: string;
  name: string;
  company_name: string | null;
};

type SbdTemplateOption = {
  id: string;
  name: string;
  letterhead_template_id?: string | null;
  letterhead_company_name?: string | null;
  letterhead_name?: string | null;
  default_undersigned_name?: string | null;
  default_signature_image_path?: string | null;
  missing_value_text?: string | null;
  is_active?: boolean | null;
};

type EditableSbdAttachment = {
  sbd_template_id?: string | null;
  undersigned_name?: string | null;
  signed_date?: string | null;
  signature_image_path?: string | null;
};

type MarketResearchResult = {
  itemId?: string;
  manufacturerName?: string | null;
  supplierName: string;
  productName: string;
  priceCents: number;
  currency?: string;
  productUrl: string;
  vatIncluded?: boolean | null;
  availability?: string | null;
  notes?: string | null;
  bestOptionReason?: string | null;
  checkedAt: string;
  recommendationStatus: "recommended" | "possible" | "not_recommended";
};

type EditableDocument = Partial<
  Pick<
    QuoteDocument,
    | "id"
    | "template_id"
    | "rfq_number"
    | "rfq_file_path"
    | "document_date"
    | "client_name"
    | "client_email"
    | "client_phone"
    | "client_address"
    | "client_details"
    | "items"
    | "target_total_cents"
    | "vat_option"
    | "vat_rate"
    | "validity"
    | "delivery_note"
    | "notes"
    | "status"
  >
>;

function centsInput(value?: number | null) {
  return value ? (value / 100).toFixed(2) : "";
}

function cleanText(value?: string | null) {
  return value?.trim() ?? "";
}

function searchTokens(value: string) {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length >= 3)
  );
}

function tokenOverlapScore(a: string, b: string) {
  const aTokens = searchTokens(a);
  const bTokens = searchTokens(b);
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  return [...aTokens].filter((token) => bTokens.has(token)).length;
}

function sbdTemplateLabel(template: SbdTemplateOption) {
  const companyName = cleanText(template.letterhead_company_name) || cleanText(template.letterhead_name);
  return companyName ? `${template.name} - ${companyName}` : template.name;
}

function newItem(): QuoteLineItem {
  return {
    id: crypto.randomUUID(),
    description: "",
    quantity: 1,
    unit: "each",
    supplierCostCents: 0,
    transportCostCents: 0,
    handlingCostCents: 0,
    additionalCostCents: 0,
    markupPercent: 20,
    unitPriceCents: 0,
    lineTotalCents: 0,
    locked: false,
    source: "manual"
  };
}

function fileSizeMb(file: File) {
  return (file.size / (1024 * 1024)).toFixed(2);
}

const recommendationRank: Record<MarketResearchResult["recommendationStatus"], number> = {
  recommended: 0,
  possible: 1,
  not_recommended: 2
};

function matchingResultsForItem(item: QuoteLineItem, results: MarketResearchResult[]) {
  const mapped = results.filter((result) => result.itemId === item.id);
  if (mapped.length > 0) return mapped;

  const description = item.description.trim().toLowerCase();
  if (!description) return [];

  return results.filter((result) => {
    const productName = result.productName.toLowerCase();
    const supplierName = result.supplierName.toLowerCase();
    const manufacturerName = result.manufacturerName?.toLowerCase() ?? "";
    const notes = result.notes?.toLowerCase() ?? "";
    const candidate = `${productName} ${supplierName} ${manufacturerName} ${notes}`;
    return productName.includes(description) || description.includes(productName) || tokenOverlapScore(description, candidate) >= 1;
  });
}

function sortResearchOptions(a: MarketResearchResult, b: MarketResearchResult) {
  const rankDiff = recommendationRank[a.recommendationStatus] - recommendationRank[b.recommendationStatus];
  if (rankDiff !== 0) return rankDiff;
  return a.priceCents - b.priceCents;
}

function bestResearchResultForItem(item: QuoteLineItem, results: MarketResearchResult[]) {
  return [...matchingResultsForItem(item, results)].sort(sortResearchOptions)[0] ?? null;
}

function applyResearchResultToItem(item: QuoteLineItem, result: MarketResearchResult): QuoteLineItem {
  const supplierCostCents = result.priceCents;
  const unitPriceCents = calculateMarkupUnitPrice({
    supplierCostCents,
    markupPercent: item.markupPercent,
    transportCostCents: item.transportCostCents,
    handlingCostCents: item.handlingCostCents,
    additionalCostCents: item.additionalCostCents
  });

  return {
    ...item,
    supplierCostCents,
    unitPriceCents,
    lineTotalCents: calculateLineTotal(unitPriceCents, item.quantity),
    source: "researched"
  };
}

export function QuotationBuilder({
  templates,
  sbdTemplates = [],
  initialSbdAttachment,
  initialDocument,
  formAction = saveDocument,
  submitLabel = "Save quotation",
  cancelHref = "/app/quotations"
}: {
  templates: TemplateOption[];
  sbdTemplates?: SbdTemplateOption[];
  initialSbdAttachment?: EditableSbdAttachment | null;
  initialDocument?: EditableDocument;
  formAction?: (formData: FormData) => void | Promise<void>;
  submitLabel?: string;
  cancelHref?: string;
}) {
  const initialLetterheadId = initialDocument?.template_id ?? "";
  const initialLinkedSbd = initialSbdAttachment?.sbd_template_id
    ? null
    : sbdTemplates.find((template) => template.letterhead_template_id === initialLetterheadId);
  const initialSelectedSbdId = initialSbdAttachment?.sbd_template_id ?? initialLinkedSbd?.id ?? "";
  const initialSelectedSbd = sbdTemplates.find((template) => template.id === initialSelectedSbdId) ?? initialLinkedSbd ?? null;
  const [items, setItems] = useState<QuoteLineItem[]>(initialDocument?.items?.length ? initialDocument.items : [newItem()]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialLetterheadId);
  const [vatOption, setVatOption] = useState<"excluding" | "including" | "none">(initialDocument?.vat_option ?? "excluding");
  const [vatRate, setVatRate] = useState(Number(initialDocument?.vat_rate ?? 15));
  const [target, setTarget] = useState(centsInput(initialDocument?.target_total_cents));
  const [rfqFilePath, setRfqFilePath] = useState(initialDocument?.rfq_file_path ?? "");
  const [scopeFile, setScopeFile] = useState<File | null>(null);
  const [rfqNumber, setRfqNumber] = useState(initialDocument?.rfq_number ?? "");
  const [clientName, setClientName] = useState(initialDocument?.client_name ?? "");
  const [clientEmail, setClientEmail] = useState(initialDocument?.client_email ?? "");
  const [clientPhone, setClientPhone] = useState(initialDocument?.client_phone ?? "");
  const [clientAddress, setClientAddress] = useState(initialDocument?.client_address ?? "");
  const [clientDetails, setClientDetails] = useState(initialDocument?.client_details ?? "");
  const [extracting, setExtracting] = useState(false);
  const [extractMessage, setExtractMessage] = useState<string | null>(null);
  const [researching, setResearching] = useState(false);
  const [researchMessage, setResearchMessage] = useState<string | null>(null);
  const [researchNotice, setResearchNotice] = useState<string | null>(null);
  const [researchResults, setResearchResults] = useState<MarketResearchResult[]>([]);
  const [selectedSbdTemplateId, setSelectedSbdTemplateId] = useState(initialSelectedSbdId);
  const [sbdUndersignedName, setSbdUndersignedName] = useState(
    cleanText(initialSbdAttachment?.undersigned_name) || cleanText(initialSelectedSbd?.default_undersigned_name)
  );
  const [sbdSignedDate, setSbdSignedDate] = useState(initialSbdAttachment?.signed_date ?? (initialSelectedSbdId ? currentLocalDateString() : ""));
  const [sbdMessage, setSbdMessage] = useState<string | null>(
    initialLetterheadId && !initialSelectedSbdId ? "No default SBD is linked to this letterhead yet." : null
  );
  const totals = useMemo(() => calculateDocumentTotals(items, vatOption, vatRate), [items, vatOption, vatRate]);
  const researchableItems = useMemo(() => items.filter((item) => item.description.trim()), [items]);

  function applySbdDefaults(template: SbdTemplateOption | null) {
    if (!template) {
      setSelectedSbdTemplateId("");
      setSbdUndersignedName("");
      setSbdSignedDate("");
      return;
    }
    setSelectedSbdTemplateId(template.id);
    setSbdUndersignedName(cleanText(template.default_undersigned_name));
    setSbdSignedDate(currentLocalDateString());
  }

  function selectLetterhead(letterheadId: string) {
    setSelectedTemplateId(letterheadId);
    if (!letterheadId) {
      applySbdDefaults(null);
      setSbdMessage(null);
      return;
    }
    const linkedSbd = sbdTemplates.find((template) => template.letterhead_template_id === letterheadId);
    if (linkedSbd) {
      applySbdDefaults(linkedSbd);
      setSbdMessage(`Default SBD selected: ${linkedSbd.name}. Today's date has been applied.`);
      return;
    }
    applySbdDefaults(null);
    setSbdMessage("No default SBD is linked to this letterhead yet.");
  }

  function selectSbdTemplate(sbdTemplateId: string) {
    const template = sbdTemplates.find((candidate) => candidate.id === sbdTemplateId) ?? null;
    applySbdDefaults(template);
    setSbdMessage(template ? `SBD selected: ${template.name}. Today's date has been applied.` : null);
  }

  function applyTargetIfPresent(nextItems: QuoteLineItem[], targetValue = target, nextVatRate = vatRate, nextVatOption = vatOption) {
    if (!targetValue.trim()) return nextItems;
    const targetCents = randToCents(targetValue);
    if (targetCents <= 0) return nextItems;

    return redistributeTargetTotal({
      items: nextItems,
      targetCents,
      basis: "total",
      vatRate: nextVatRate,
      vatOption: nextVatOption
    });
  }

  function recalculateItem(item: QuoteLineItem, patch: Partial<QuoteLineItem>) {
    const next = { ...item, ...patch };
    if (
      "supplierCostCents" in patch ||
      "markupPercent" in patch ||
      "transportCostCents" in patch ||
      "handlingCostCents" in patch ||
      "additionalCostCents" in patch ||
      "quantity" in patch
    ) {
      next.unitPriceCents = calculateMarkupUnitPrice({
        supplierCostCents: next.supplierCostCents ?? 0,
        markupPercent: next.markupPercent,
        transportCostCents: next.transportCostCents,
        handlingCostCents: next.handlingCostCents,
        additionalCostCents: next.additionalCostCents
      });
      next.lineTotalCents = calculateLineTotal(next.unitPriceCents, next.quantity);
    }
    return next;
  }

  function updateItem(id: string, patch: Partial<QuoteLineItem>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? recalculateItem(item, patch) : item))
    );
  }

  function applyTargetPricing() {
    setItems((current) => applyTargetIfPresent(current));
  }

  function hasTargetPrice() {
    return target.trim() && randToCents(target) > 0;
  }

  function applyTargetFallback(message: string) {
    if (!hasTargetPrice()) {
      setResearchMessage(message);
      return;
    }
    setItems((current) => applyTargetIfPresent(current));
    setResearchMessage(`${message} Target pricing was applied across unlocked items so the quote still matches your target total. Review the distributed unit prices before saving.`);
  }

  async function extractScopeFromRfq() {
    setExtractMessage(null);
    if (!selectedTemplateId) {
      setExtractMessage("Select a letterhead before extracting a scope.");
      return;
    }
    if (scopeFile && scopeFile.type !== "application/pdf") {
      setExtractMessage("Upload a PDF scope document.");
      return;
    }
    if (scopeFile && scopeFile.size > 15 * 1024 * 1024) {
      setExtractMessage("PDF scope documents must be 15MB or smaller.");
      return;
    }
    if (!scopeFile && !clientDetails.trim()) {
      setExtractMessage("Upload a PDF scope or paste scope text before extracting.");
      return;
    }

    setExtracting(true);
    try {
      const payload = new FormData();
      payload.set("templateId", selectedTemplateId);
      payload.set("scopeText", clientDetails);
      if (scopeFile) {
        payload.set("scopeFile", scopeFile);
      }

      const response = await fetch("/api/ai/extract-scope", {
        method: "POST",
        body: payload
      });
      const result = (await response.json()) as {
        error?: string;
        manualFallback?: boolean;
        rfqFilePath?: string;
        data?: {
          client_name?: string;
          client_email?: string;
          client_phone?: string;
          client_address?: string;
          rfq_number?: string;
          items?: Array<{ description?: string; quantity?: number; unit?: string }>;
        };
      };

      if (!response.ok || !result.data) {
        setExtractMessage(result.error ?? "Extraction failed. Continue by entering items manually.");
        return;
      }

      if (result.data.client_name) setClientName(result.data.client_name);
      if (result.data.client_email) setClientEmail(result.data.client_email);
      if (result.data.client_phone) setClientPhone(result.data.client_phone);
      if (result.data.client_address) setClientAddress(result.data.client_address);
      if (result.data.rfq_number) setRfqNumber(result.data.rfq_number);
      if (result.rfqFilePath) setRfqFilePath(result.rfqFilePath);

      const extractedItems = (result.data.items ?? [])
        .filter((item) => item.description?.trim())
        .map((item) => ({
          ...newItem(),
          description: item.description?.trim() ?? "",
          quantity: item.quantity && item.quantity > 0 ? item.quantity : 1,
          unit: item.unit?.trim() || "each",
          source: "ai-extracted" as const
        }));

      if (extractedItems.length > 0) {
        setItems(extractedItems);
        setExtractMessage(`Extracted ${extractedItems.length} item${extractedItems.length === 1 ? "" : "s"}. Review quantities and prices before saving.`);
      } else {
        setExtractMessage("No line items were found. Continue by entering items manually.");
      }
    } catch {
      setExtractMessage("Extraction failed. Continue by entering items manually.");
    } finally {
      setExtracting(false);
    }
  }

  async function researchMarketPrices() {
    setResearchMessage(null);
    setResearchNotice(null);
    if (researchableItems.length === 0) {
      setResearchMessage("Add at least one item description before researching market prices.");
      return;
    }

    setResearching(true);
    try {
      const response = await fetch("/api/ai/research-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: researchableItems.map((item) => ({
            id: item.id,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit
          }))
        })
      });
      const result = (await response.json()) as {
        error?: string;
        notice?: string;
        data?: MarketResearchResult[];
      };

      if (!response.ok || !result.data) {
        applyTargetFallback(result.error ?? "Market research failed.");
        return;
      }

      setResearchResults(result.data);
      setResearchNotice(result.notice ?? null);
      const autoFilledCount = researchableItems.filter((item) => bestResearchResultForItem(item, result.data ?? [])).length;
      if (autoFilledCount > 0) {
        setItems((current) =>
          applyTargetIfPresent(
            current.map((item) => {
              const bestResult = bestResearchResultForItem(item, result.data ?? []);
              return bestResult ? applyResearchResultToItem(item, bestResult) : item;
            })
          )
        );
      } else {
        applyTargetFallback("No matched supplier options returned.");
      }
      setResearchMessage(
        autoFilledCount > 0
          ? `Found ${result.data.length} market price option${result.data.length === 1 ? "" : "s"}. Auto-filled ${autoFilledCount} item${autoFilledCount === 1 ? "" : "s"} with the best researched price${hasTargetPrice() ? " and adjusted unlocked prices to match your target total" : ""}. Confirm supplier pricing before submitting.`
          : `Found ${result.data.length} market price option${result.data.length === 1 ? "" : "s"}, but none matched your line items. ${hasTargetPrice() ? "Target pricing was applied across unlocked items so the quote still matches your target total." : "Try more specific item descriptions or enter a target total to distribute pricing."}`
      );
    } catch {
      applyTargetFallback("Market research failed.");
    } finally {
      setResearching(false);
    }
  }

  function resultsForItem(item: QuoteLineItem) {
    return matchingResultsForItem(item, researchResults).sort(sortResearchOptions);
  }

  function applyResearchPrice(item: QuoteLineItem, result: MarketResearchResult) {
    setItems((current) => current.map((candidate) => (candidate.id === item.id ? applyResearchResultToItem(candidate, result) : candidate)));
  }

  return (
    <form action={formAction} className="space-y-5">
      {initialDocument?.id && <input name="id" type="hidden" value={initialDocument.id} />}
      <input name="items" type="hidden" value={JSON.stringify(items)} />
      <input name="document_type" type="hidden" value="quotation" />
      <input name="rfq_file_path" type="hidden" value={rfqFilePath} />
      <input name="target_total_cents" type="hidden" value={target ? randToCents(target) : ""} />
      <input name="target_total_basis" type="hidden" value={target ? "total" : ""} />
      <Card>
        <CardTitle>Letterhead Selection</CardTitle>
        <label className="mt-4 block text-sm font-medium">
          Letterhead
          <select
            className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            name="template_id"
            value={selectedTemplateId}
            onChange={(event) => selectLetterhead(event.target.value)}
            required
          >
            <option value="">No template yet</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} {template.company_name ? `- ${template.company_name}` : ""}
              </option>
            ))}
          </select>
        </label>
        {!selectedTemplateId && <p className="mt-3 text-sm text-amber-700">Select a letterhead before extracting a PDF or pasted scope.</p>}
      </Card>

      <Card>
        <CardTitle>Upload PDF Scope</CardTitle>
        <p className="mt-2 text-sm text-slate-600">PDF scope documents are preferred when both a PDF and pasted text are supplied.</p>
        <label className="mt-4 block text-sm font-medium">
          Upload PDF scope
          <Input
            className="mt-1"
            type="file"
            accept="application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setScopeFile(file);
              setRfqFilePath("");
              if (file && file.type !== "application/pdf") {
                setExtractMessage("Upload a PDF scope document.");
              } else if (file && file.size > 15 * 1024 * 1024) {
                setExtractMessage("PDF scope documents must be 15MB or smaller.");
              } else {
                setExtractMessage(null);
              }
            }}
          />
        </label>
        {scopeFile && (
          <div className="mt-2 space-y-1 text-sm text-slate-600">
            <p className="flex items-center gap-2">
              <FileText size={16} aria-hidden="true" /> {scopeFile.name} ({fileSizeMb(scopeFile)} MB)
            </p>
            {scopeFile.size > 5 * 1024 * 1024 && <p className="text-amber-700">Large PDFs use more Gemini quota. Paste extracted text instead if you only need line-item extraction.</p>}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Paste RFQ Or Scope</CardTitle>
        <label className="mt-4 block text-sm font-medium">
          Scope notes
          <Textarea className="mt-1" name="client_details" placeholder="Paste scope details here, or enter items manually below." value={clientDetails} onChange={(event) => setClientDetails(event.target.value)} />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" onClick={extractScopeFromRfq} disabled={extracting || !selectedTemplateId}>
            <WandSparkles size={16} aria-hidden="true" /> {extracting ? "Extracting..." : "Extract items"}
          </Button>
          {extractMessage && <p className="text-sm text-slate-600">{extractMessage}</p>}
        </div>
      </Card>

      <Card>
        <CardTitle>Extracted Quotation Details</CardTitle>
        <p className="mt-2 text-sm text-slate-600">Review extracted RFQ and client details before saving.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-medium">
            RFQ number
            <Input className="mt-1" name="rfq_number" value={rfqNumber} onChange={(event) => setRfqNumber(event.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Date
            <Input className="mt-1" name="document_date" type="date" defaultValue={initialDocument?.document_date ?? currentLocalDateString()} required />
          </label>
          <label className="text-sm font-medium">
            Client name
            <Input className="mt-1" name="client_name" value={clientName} onChange={(event) => setClientName(event.target.value)} required />
          </label>
          <label className="text-sm font-medium">
            Client email
            <Input className="mt-1" name="client_email" type="email" value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Client phone
            <Input className="mt-1" name="client_phone" value={clientPhone} onChange={(event) => setClientPhone(event.target.value)} />
          </label>
          <label className="text-sm font-medium">
            Client address
            <Input className="mt-1" name="client_address" value={clientAddress} onChange={(event) => setClientAddress(event.target.value)} />
          </label>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Line Items</CardTitle>
          <Button type="button" variant="secondary" onClick={() => setItems((current) => [...current, newItem()])}>
            <Plus size={16} aria-hidden="true" /> Add item
          </Button>
        </div>
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Supplier</th>
                <th className="px-3 py-2">Markup</th>
                <th className="px-3 py-2">Unit price</th>
                <th className="px-3 py-2">Line total</th>
                <th className="px-3 py-2">Lock</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr className="border-t border-slate-200" key={item.id}>
                  <td className="px-3 py-2"><Input value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} required /></td>
                  <td className="px-3 py-2"><Input min="0.01" step="0.01" type="number" value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: Number(event.target.value) })} /></td>
                  <td className="px-3 py-2"><Input value={(item.supplierCostCents ?? 0) / 100} type="number" step="0.01" onChange={(event) => updateItem(item.id, { supplierCostCents: randToCents(event.target.value) })} /></td>
                  <td className="px-3 py-2"><Input value={item.markupPercent} type="number" onChange={(event) => updateItem(item.id, { markupPercent: Number(event.target.value) })} /></td>
                  <td className="px-3 py-2">{centsToRand(item.unitPriceCents)}</td>
                  <td className="px-3 py-2 font-semibold">{centsToRand(item.lineTotalCents)}</td>
                  <td className="px-3 py-2"><input checked={item.locked} type="checkbox" onChange={(event) => updateItem(item.id, { locked: event.target.checked })} /></td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <Button type="button" variant="ghost" title="Duplicate" onClick={() => setItems((current) => [...current, { ...item, id: crypto.randomUUID() }])}><Copy size={16} /></Button>
                      <Button type="button" variant="ghost" title="Remove" onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))}><Trash2 size={16} /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 md:hidden">
          {items.map((item) => (
            <div className="rounded-md border border-slate-200 p-3" key={item.id}>
              <div className="mb-3 flex items-center justify-between">
                <GripVertical size={18} className="text-slate-400" aria-hidden="true" />
                <Button type="button" variant="ghost" onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))}><Trash2 size={16} /></Button>
              </div>
              <label className="block text-sm font-medium">Description<Input className="mt-1" value={item.description} onChange={(event) => updateItem(item.id, { description: event.target.value })} /></label>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="text-sm font-medium">Qty<Input className="mt-1" type="number" value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: Number(event.target.value) })} /></label>
                <label className="text-sm font-medium">Supplier<Input className="mt-1" type="number" value={(item.supplierCostCents ?? 0) / 100} onChange={(event) => updateItem(item.id, { supplierCostCents: randToCents(event.target.value) })} /></label>
              </div>
              <p className="mt-3 text-sm font-semibold">Line total: {centsToRand(item.lineTotalCents)}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Market Price Research</CardTitle>
            <p className="mt-2 text-sm text-slate-600">Search the web for current market prices, manufacturers and the best option for each item in your scope.</p>
            <p className="mt-2 text-xs text-amber-700">Uses the grounded/search AI model. Best matched prices auto-fill supplier costs and stay editable.</p>
          </div>
          <Button type="button" variant="secondary" onClick={researchMarketPrices} disabled={researching || researchableItems.length === 0}>
            <Search size={16} aria-hidden="true" /> {researching ? "Researching..." : "Research market prices"}
          </Button>
        </div>
        {researchableItems.length === 0 && <p className="mt-3 rounded-md bg-slate-50 p-3 text-sm text-slate-600">Add item descriptions before researching supplier prices.</p>}
        {researchMessage && <p className="mt-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700">{researchMessage}</p>}
        {researchNotice && <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{researchNotice}</p>}
        {researchResults.length > 0 && (
          <div className="mt-4 grid gap-4">
            {researchableItems.map((item) => {
              const itemResults = resultsForItem(item);
              return (
                <section className="rounded-md border border-slate-200 p-4" key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-950">{item.description}</h3>
                      <p className="text-sm text-slate-600">{item.quantity} {item.unit}</p>
                    </div>
                    {itemResults.length === 0 && <p className="text-sm text-slate-500">No matched supplier options returned.</p>}
                  </div>
                  {itemResults.length > 0 && (
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      {itemResults.map((result) => (
                        <article className="rounded-md border border-slate-200 bg-slate-50 p-3" key={`${item.id}-${result.productUrl}-${result.priceCents}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold uppercase text-amber-700">{result.recommendationStatus.replace(/_/g, " ")}</p>
                              <h4 className="mt-1 font-semibold text-slate-950">{result.productName}</h4>
                              <p className="text-sm text-slate-600">{result.manufacturerName ? `${result.manufacturerName} | ` : ""}{result.supplierName}</p>
                            </div>
                            <p className="text-base font-bold text-slate-950">{centsToRand(result.priceCents)}</p>
                          </div>
                          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                            <div><dt className="text-slate-500">VAT</dt><dd>{result.vatIncluded === null || result.vatIncluded === undefined ? "Unknown" : result.vatIncluded ? "Included" : "Excluded"}</dd></div>
                            <div><dt className="text-slate-500">Availability</dt><dd>{result.availability ?? "Confirm with supplier"}</dd></div>
                          </dl>
                          {result.bestOptionReason && <p className="mt-2 text-sm text-slate-700">{result.bestOptionReason}</p>}
                          {result.notes && <p className="mt-2 text-sm text-slate-600">{result.notes}</p>}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button type="button" variant="secondary" onClick={() => applyResearchPrice(item, result)}>Apply price</Button>
                            <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold" href={result.productUrl} target="_blank" rel="noreferrer">
                              Source <ExternalLink size={14} aria-hidden="true" />
                            </a>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Pricing, VAT and Terms</CardTitle>
        <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">Target pricing adjusts the current reviewed line prices, including researched prices, to match the target total. Review before submitting.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          <label className="text-sm font-medium">
            VAT option
            <select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="vat_option" value={vatOption} onChange={(event) => setVatOption(event.target.value as typeof vatOption)}>
              <option value="excluding">Excluding VAT</option>
              <option value="including">Including VAT</option>
              <option value="none">No VAT</option>
            </select>
          </label>
          <label className="text-sm font-medium">VAT rate<Input className="mt-1" name="vat_rate" type="number" step="0.01" value={vatRate} onChange={(event) => setVatRate(Number(event.target.value))} /></label>
          <label className="text-sm font-medium">Target total<Input className="mt-1" value={target} onChange={(event) => setTarget(event.target.value)} /></label>
          <div className="flex items-end"><Button type="button" variant="secondary" onClick={applyTargetPricing}>Recalculate target</Button></div>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-md bg-slate-50 p-3 text-sm">Subtotal <strong className="block text-base">{centsToRand(totals.subtotalCents)}</strong></div>
          <div className="rounded-md bg-slate-50 p-3 text-sm">VAT <strong className="block text-base">{centsToRand(totals.vatCents)}</strong></div>
          <div className="rounded-md bg-slate-950 p-3 text-sm text-white">Total <strong className="block text-base">{centsToRand(totals.totalCents)}</strong></div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium">Validity<Input className="mt-1" name="validity" defaultValue={initialDocument?.validity ?? "30 days"} /></label>
          <label className="text-sm font-medium">Status<select className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm" name="status" defaultValue={initialDocument?.status ?? "draft"}><option value="draft">Draft</option><option value="final">Final</option><option value="sent">Sent</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option></select></label>
          <label className="text-sm font-medium md:col-span-2">Delivery note<Textarea className="mt-1" name="delivery_note" defaultValue={initialDocument?.delivery_note ?? ""} /></label>
          <label className="text-sm font-medium md:col-span-2">Notes<Textarea className="mt-1" name="notes" defaultValue={initialDocument?.notes ?? ""} /></label>
        </div>
      </Card>

      <Card>
        <CardTitle>SBD Attachment</CardTitle>
        <p className="mt-2 text-sm text-slate-600">Choose one saved filled SBD document to accompany this quotation. The stored SBD stays unchanged; only the date, undersigned name and signature image are updated on the completed copy.</p>
        {sbdTemplates.length === 0 ? (
          <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Upload reusable SBD PDFs in <a className="font-semibold underline" href="/app/sbd">SBD Documents</a> before attaching one to a quotation.
          </p>
        ) : null}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium md:col-span-2">
            Saved SBD
            <select
              className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              name="sbd_template_id"
              value={selectedSbdTemplateId}
              onChange={(event) => selectSbdTemplate(event.target.value)}
            >
              <option value="">No SBD attached</option>
              {sbdTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {sbdTemplateLabel(template)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Undersigned name
            <Input className="mt-1" name="sbd_undersigned_name" value={sbdUndersignedName} onChange={(event) => setSbdUndersignedName(event.target.value)} disabled={!selectedSbdTemplateId} />
          </label>
          <label className="text-sm font-medium">
            Signed date
            <Input className="mt-1" name="sbd_signed_date" type="date" value={sbdSignedDate} onChange={(event) => setSbdSignedDate(event.target.value)} disabled={!selectedSbdTemplateId} />
          </label>
          <label className="text-sm font-medium">
            Signature image
            <Input className="mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700" name="sbd_signature_file" type="file" accept="image/png,image/jpeg" disabled={!selectedSbdTemplateId} />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              PNG or JPEG. Max 5MB. {initialSbdAttachment?.signature_image_path ? "A quote-specific signature is saved; leave empty to keep it." : selectedSbdTemplateId && sbdTemplates.find((template) => template.id === selectedSbdTemplateId)?.default_signature_image_path ? "Default company signature will be reused unless you upload an override." : ""}
            </span>
          </label>
        </div>
        {sbdMessage ? <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{sbdMessage}</p> : null}
        {selectedSbdTemplateId ? (
          <p className="mt-4 flex items-center gap-2 rounded-md bg-slate-50 p-3 text-sm text-slate-700">
            <FileCheck2 size={16} aria-hidden="true" /> This SBD will download and email as a separate completed PDF.
          </p>
        ) : null}
      </Card>

      <div className="flex flex-wrap justify-end gap-3">
        <a className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold" href={cancelHref}><Search size={16} /> Cancel</a>
        <SubmitButton pendingText={submitLabel === "Update quotation" ? "Updating quotation..." : "Saving quotation..."}>
          <Save size={16} /> {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
