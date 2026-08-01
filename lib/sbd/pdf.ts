import { PDFDocument, PDFTextField, StandardFonts, rgb } from "pdf-lib";
import type { SbdFieldMapping, SbdOverlayMapping } from "@/lib/validation/documents";

export type SbdFillValues = {
  name_of_bidder?: string | null;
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

export async function detectSbdPdfFields(input: ArrayBuffer | Uint8Array) {
  const pdf = await PDFDocument.load(bytesOf(input), { ignoreEncryption: true });
  const form = pdf.getForm();
  return form
    .getFields()
    .map((field) => field.getName())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

function normalizeMapping(mapping?: Partial<SbdFieldMapping> | null) {
  return mapping && typeof mapping === "object" ? mapping : {};
}

function valueForField(values: SbdFillValues, logicalField: string) {
  if (logicalField === "name_of_bidder") return values.name_of_bidder ?? "";
  if (logicalField === "undersigned_name") return values.undersigned_name ?? "";
  if (logicalField === "signed_date") return values.signed_date ?? "";
  return "";
}

function mappedTextFields(mapping: Partial<SbdFieldMapping>, values: SbdFillValues) {
  return (["name_of_bidder", "undersigned_name", "signed_date"] as const)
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
  const normalizedFieldMapping = normalizeMapping(fieldMapping);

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

  for (const logicalField of ["name_of_bidder", "undersigned_name", "signed_date"] as const) {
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
