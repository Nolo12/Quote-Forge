import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const builderSource = readFileSync(path.join(process.cwd(), "components/quotations/quotation-builder.tsx"), "utf8");

describe("quotation builder date defaults", () => {
  it("uses the app local date helper for new quotations", () => {
    expect(builderSource).toContain('import { currentLocalDateString } from "@/lib/sbd/defaults"');
    expect(builderSource).toContain("defaultValue={initialDocument?.document_date ?? currentLocalDateString()}");
    expect(builderSource).not.toContain("new Date().toISOString().slice(0, 10)");
  });
});
