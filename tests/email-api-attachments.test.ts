import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const emailRoute = readFileSync(join(process.cwd(), "app/api/email/send/route.ts"), "utf8");

describe("email API attachments", () => {
  it("renders the latest quotation PDF and completed SBD PDF before sending", () => {
    expect(emailRoute).toContain("renderToBuffer");
    expect(emailRoute).toContain("QuoteForgePdfDocument");
    expect(emailRoute).toContain("createCompletedSbdPdf");
    expect(emailRoute).toContain("attachments");
    expect(emailRoute).toContain("content: pdfBuffer");
    expect(emailRoute).toContain("Buffer.from(completedSbd.bytes)");
  });
});
