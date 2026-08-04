import { PDFDocument, PDFTextField, StandardFonts, rgb } from "pdf-lib";
import type { SbdFieldMapping, SbdOverlayMapping } from "@/lib/validation/documents";

export type SbdFillValues = {
  undersigned_name?: string | null;
  signed_date?: string | null;
};

export type SbdSignatureImage = {
  bytes: ArrayBuffer | Uint8Array;
  contentType: string;
} | null;

function bytesOf(input: ArrayBuffer | Uint8Array) {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function pdfText(input: ArrayBuffer | Uint8Array) {
  return Buffer.from(bytesOf(input)).toString("latin1");
}

export type SbdPdfDetection = {
  fields: string[];
  hasAcroForm: boolean;
  hasXfa: boolean;
};

export async function detectSbdPdfInfo(input: ArrayBuffer | Uint8Array): Promise<SbdPdfDetection> {
  const rawText = pdfText(input);
  const pdf = await PDFDocument.load(bytesOf(input), { ignoreEncryption: true });
  const form = pdf.getForm();
  const fields = form
    .getFields()
    .map((field) => field.getName())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  return {
    fields,
    hasAcroForm: fields.length > 0 || rawText.includes("/AcroForm"),
    hasXfa: rawText.includes("/XFA")
  };
}

export async function detectSbdPdfFields(input: ArrayBuffer | Uint8Array) {
  return (await detectSbdPdfInfo(input)).fields;
}

function normalizeMapping(mapping?: Partial<SbdFieldMapping> | null) {
  return mapping && typeof mapping === "object" ? mapping : {};
}

function textFieldNames(fieldsByName: Map<string, unknown>) {
  return Array.from(fieldsByName.entries())
    .filter(([, field]) => field instanceof PDFTextField)
    .map(([name]) => name);
}

function inferTextField(fieldNames: string[], patterns: RegExp[]) {
  return fieldNames.find((name) => patterns.some((pattern) => pattern.test(name)));
}

function withInferredCommonFields(mapping: Partial<SbdFieldMapping>, fieldsByName: Map<string, unknown>) {
  const inferredMapping = { ...mapping };
  const fieldNames = textFieldNames(fieldsByName);

  if (!inferredMapping.signed_date?.trim()) {
    const inferredDateField = inferTextField(fieldNames, [
      /^signed[_\s-]*date$/i,
      /^date[_\s-]*signed$/i,
      /^signature[_\s-]*date$/i,
      /^date$/i,
      /^date[_\s-]*field$/i,
      /signed.*date/i
    ]);
    if (inferredDateField) inferredMapping.signed_date = inferredDateField;
  }

  if (!inferredMapping.undersigned_name?.trim()) {
    const inferredUndersignedField = inferTextField(fieldNames, [
      /^undersigned[_\s-]*name$/i,
      /^undersigned[_\s-]*field$/i,
      /undersigned.*name/i,
      /name.*undersigned/i,
      /^signatory[_\s-]*name$/i
    ]);
    if (inferredUndersignedField) inferredMapping.undersigned_name = inferredUndersignedField;
  }

  return inferredMapping;
}

function valueForField(values: SbdFillValues, logicalField: string) {
  if (logicalField === "undersigned_name") return values.undersigned_name ?? "";
  if (logicalField === "signed_date") return values.signed_date ?? "";
  return "";
}

function mappedTextFields(mapping: Partial<SbdFieldMapping>, values: SbdFillValues) {
  return (["undersigned_name", "signed_date"] as const)
    .map((logicalField) => ({
      logicalField,
      pdfFieldName: mapping[logicalField],
      value: valueForField(values, logicalField)
    }))
    .filter((entry): entry is { logicalField: typeof entry.logicalField; pdfFieldName: string; value: string } => Boolean(entry.pdfFieldName?.trim() && entry.value.trim()));
}

async function embedSignature(pdf: PDFDocument, signature: SbdSignatureImage) {
  if (!signature) return null;
  const bytes = bytesOf(signature.bytes);
  if (signature.contentType === "image/png") return pdf.embedPng(bytes);
  if (signature.contentType === "image/jpeg" || signature.contentType === "image/jpg") return pdf.embedJpg(bytes);
  throw new Error("Use a PNG or JPEG signature image when downloading a completed SBD PDF.");
}

export async function fillSbdPdf({
  pdfBytes,
  values,
  fieldMapping,
  overlayMapping,
  signature
}: {
  pdfBytes: ArrayBuffer | Uint8Array;
  values: SbdFillValues;
  fieldMapping?: Partial<SbdFieldMapping> | null;
  overlayMapping?: Partial<SbdOverlayMapping> | null;
  signature?: SbdSignatureImage;
}) {
  const pdf = await PDFDocument.load(bytesOf(pdfBytes), { ignoreEncryption: true });
  const form = pdf.getForm();
  const fieldsByName = new Map(form.getFields().map((field) => [field.getName(), field]));
  const normalizedFieldMapping = withInferredCommonFields(normalizeMapping(fieldMapping), fieldsByName);

  for (const entry of mappedTextFields(normalizedFieldMapping, values)) {
    const field = fieldsByName.get(entry.pdfFieldName);
    if (field instanceof PDFTextField) {
      field.setText(entry.value);
    }
  }

  try {
    form.updateFieldAppearances();
  } catch {
    // Some uploaded government PDFs have partial AcroForm structures; overlays below remain available.
  }

  const helvetica = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  const overlays = overlayMapping && typeof overlayMapping === "object" ? overlayMapping : {};

  for (const logicalField of ["undersigned_name", "signed_date"] as const) {
    const placement = overlays[logicalField];
    const text = valueForField(values, logicalField);
    if (!placement || !text.trim()) continue;
    const page = pages[placement.page - 1];
    if (!page) continue;
    page.drawText(text, {
      x: placement.x,
      y: placement.y,
      size: placement.fontSize,
      font: helvetica,
      color: rgb(0.05, 0.09, 0.16),
      maxWidth: placement.width
    });
  }

  const signaturePlacement = overlays.signature;
  const signatureImage = await embedSignature(pdf, signature ?? null);
  if (signaturePlacement && signatureImage) {
    const page = pages[signaturePlacement.page - 1];
    if (page) {
      page.drawImage(signatureImage, {
        x: signaturePlacement.x,
        y: signaturePlacement.y,
        width: signaturePlacement.width ?? 120,
        height: signaturePlacement.height ?? 42
      });
    }
  }

  return pdf.save();
}
