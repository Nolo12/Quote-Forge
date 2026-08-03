import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const actions = readFileSync(join(process.cwd(), "app/app/actions.ts"), "utf8");
const listPage = readFileSync(join(process.cwd(), "app/app/quotations/page.tsx"), "utf8");
const detailPage = readFileSync(join(process.cwd(), "app/app/quotations/[id]/page.tsx"), "utf8");

describe("quotation deletion", () => {
  it("deletes only signed-in user quotation documents", () => {
    expect(actions).toContain("export async function deleteQuotation");
    expect(actions).toContain(".eq(\"user_id\", userId)");
    expect(actions).toContain(".eq(\"document_type\", \"quotation\")");
    expect(actions).toContain("Could not delete this quotation");
    expect(actions).toContain("revalidatePath(\"/app/dashboard\")");
  });

  it("exposes delete controls on quotation list and detail pages", () => {
    expect(listPage).toContain("deleteQuotation");
    expect(listPage).toContain("Delete");
    expect(detailPage).toContain("deleteQuotation");
    expect(detailPage).toContain("Delete");
  });
});
