import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { detectSbdPdfFields, fillSbdPdf } from "@/lib/sbd/pdf";

async function createFillableSbd() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const form = pdf.getForm();
  const bidder = form.createTextField("bidder_field");
  bidder.addToPage(page, { x: 80, y: 700, width: 220, height: 24 });
  const undersigned = form.createTextField("undersigned_field");
  undersigned.addToPage(page, { x: 80, y: 660, width: 220, height: 24 });
  return pdf.save();
}

describe("SBD PDF helpers", () => {
  it("detects fillable PDF fields", async () => {
    const bytes = await createFillableSbd();
    await expect(detectSbdPdfFields(bytes)).resolves.toEqual(["bidder_field", "undersigned_field"]);
  });

  it("fills mapped AcroForm text fields without replacing the original document", async () => {
    const original = await createFillableSbd();
    const completed = await fillSbdPdf({
      pdfBytes: original,
      values: {
        name_of_bidder: "Mapula Supplies",
        undersigned_name: "Donnie Mapula"
      },
      fieldMapping: {
        name_of_bidder: "bidder_field",
        undersigned_name: "undersigned_field"
      }
    });

    const reopened = await PDFDocument.load(completed);
    const form = reopened.getForm();
    expect(form.getTextField("bidder_field").getText()).toBe("Mapula Supplies");
    expect(form.getTextField("undersigned_field").getText()).toBe("Donnie Mapula");

    const originalReopened = await PDFDocument.load(original);
    expect(originalReopened.getForm().getTextField("bidder_field").getText()).toBeUndefined();
  });

  it("adds flat PDF text overlays when coordinates are configured", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([595, 842]);
    const completed = await fillSbdPdf({
      pdfBytes: await pdf.save(),
      values: { name_of_bidder: "Overlay Bidder" },
      overlayMapping: {
        name_of_bidder: { page: 1, x: 80, y: 700, fontSize: 10 }
      }
    });

    expect(completed.length).toBeGreaterThan(0);
  });
});
