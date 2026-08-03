import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const templatesPage = readFileSync(join(process.cwd(), "app/app/templates/page.tsx"), "utf8");
const sbdPage = readFileSync(join(process.cwd(), "app/app/sbd/page.tsx"), "utf8");
const newQuotationPage = readFileSync(join(process.cwd(), "app/app/quotations/new/page.tsx"), "utf8");
const editQuotationPage = readFileSync(join(process.cwd(), "app/app/quotations/[id]/edit/page.tsx"), "utf8");
const quotationBuilder = readFileSync(join(process.cwd(), "components/quotations/quotation-builder.tsx"), "utf8");

describe("company-specific SBD linking", () => {
  it("lets a saved letterhead open the SBD upload form preselected to that company", () => {
    expect(templatesPage).toContain("sbd_templates");
    expect(templatesPage).toContain("No SBD linked");
    expect(templatesPage).toContain("Add SBD");
    expect(templatesPage).toContain("/app/sbd?letterhead=${template.id}");
    expect(sbdPage).toContain("searchParams.letterhead");
    expect(sbdPage).toContain("defaultValue={selectedLetterheadId}");
  });

  it("passes linked company names into quotation SBD options for new and edit flows", () => {
    expect(newQuotationPage).toContain("letterhead_templates(name,company_name)");
    expect(editQuotationPage).toContain("letterhead_templates(name,company_name)");
    expect(newQuotationPage).toContain("letterhead_company_name");
    expect(editQuotationPage).toContain("letterhead_company_name");
    expect(quotationBuilder).toContain("function sbdTemplateLabel");
    expect(quotationBuilder).toContain("letterhead_company_name");
  });
});
