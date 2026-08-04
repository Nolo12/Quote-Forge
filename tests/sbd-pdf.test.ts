import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { detectSbdPdfFields, detectSbdPdfInfo, fillSbdPdf } from "@/lib/sbd/pdf";

async function createFillableSbd() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const form = pdf.getForm();
  const undersigned = form.createTextField("undersigned_field");
  undersigned.addToPage(page, { x: 80, y: 700, width: 220, height: 24 });
  const signedDate = form.createTextField("date_field");
  signedDate.addToPage(page, { x: 80, y: 660, width: 220, height: 24 });
  return pdf.save();
}

describe("SBD PDF helpers", () => {
  it("detects fillable PDF fields", async () => {
    const bytes = await createFillableSbd();
    await expect(detectSbdPdfFields(bytes)).resolves.toEqual(["date_field", "undersigned_field"]);
  });

  it("reports standard AcroForm capability separately from detected fields", async () => {
    const bytes = await createFillableSbd();
    await expect(detectSbdPdfInfo(bytes)).resolves.toMatchObject({
      fields: ["date_field", "undersigned_field"],
      hasAcroForm: true,
      hasXfa: false
    });
  });

  it("fills mapped AcroForm text fields without replacing the original document", async () => {
    const original = await createFillableSbd();
    const completed = await fillSbdPdf({
      pdfBytes: original,
      values: {
        undersigned_name: "Donnie Mapula",
        signed_date: "2026-08-03"
      },
      fieldMapping: {
        undersigned_name: "undersigned_field",
        signed_date: "date_field"
      }
    });

    const reopened = await PDFDocument.load(completed);
    const form = reopened.getForm();
    expect(form.getTextField("undersigned_field").getText()).toBe("Donnie Mapula");
    expect(form.getTextField("date_field").getText()).toBe("2026-08-03");

    const originalReopened = await PDFDocument.load(original);
    expect(originalReopened.getForm().getTextField("undersigned_field").getText()).toBeUndefined();
  });

  it("fills common AcroForm fields when explicit mapping is missing", async () => {
    const completed = await fillSbdPdf({
      pdfBytes: await createFillableSbd(),
      values: {
        undersigned_name: "Template Signer",
        signed_date: "2026-08-04"
      },
      fieldMapping: {}
    });

    const reopened = await PDFDocument.load(completed);
    const form = reopened.getForm();
    expect(form.getTextField("undersigned_field").getText()).toBe("Template Signer");
    expect(form.getTextField("date_field").getText()).toBe("2026-08-04");
  });

  it("adds flat PDF text overlays when coordinates are configured", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([595, 842]);
    const completed = await fillSbdPdf({
      pdfBytes: await pdf.save(),
      values: { undersigned_name: "Overlay Signer" },
      overlayMapping: {
        undersigned_name: { page: 1, x: 80, y: 700, fontSize: 10 }
      }
    });

    expect(completed.length).toBeGreaterThan(0);
  });
});
