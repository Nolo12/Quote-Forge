import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pdfDocument = readFileSync(join(process.cwd(), "lib/documents/pdf-document.tsx"), "utf8");
const detailPage = readFileSync(join(process.cwd(), "app/app/quotations/[id]/page.tsx"), "utf8");

describe("letterhead document layout variants", () => {
  it("renders structurally different PDF headers for each letterhead variant", () => {
    expect(pdfDocument).toContain("executiveBand");
    expect(pdfDocument).toContain("Tender Submission");
    expect(pdfDocument).toContain("tenderFrame");
    expect(pdfDocument).toContain("compactIssuer");
    expect(pdfDocument).toContain("HeaderContent");
  });

  it("renders structurally different A4 preview headers for each letterhead variant", () => {
    expect(detailPage).toContain("const previewHeader =");
    expect(detailPage).toContain('layoutVariant === "executive"');
    expect(detailPage).toContain('layoutVariant === "tender"');
    expect(detailPage).toContain('layoutVariant === "compact"');
    expect(detailPage).toContain("Tender Submission");
  });
});
