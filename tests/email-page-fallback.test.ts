import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const emailPage = readFileSync(join(process.cwd(), "app/app/quotations/[id]/email/page.tsx"), "utf8");

describe("email fallback downloads", () => {
  it("keeps latest quote and SBD download links on the email page", () => {
    expect(emailPage).toContain("Email Failed? Download Instead");
    expect(emailPage).toContain("Download quote");
    expect(emailPage).toContain("Download SBD");
    expect(emailPage).toContain('export const dynamic = "force-dynamic"');
    expect(emailPage).toContain("currentSouthAfricaDateString");
    expect(emailPage).toContain("latestSbdDate");
    expect(emailPage).toContain("const downloadVersion = encodeURIComponent");
    expect(emailPage).toContain("${document.id}-${latestSbdDate}-${Date.now()}");
    expect(emailPage).toContain("/api/documents/${document.id}/pdf?v=${downloadVersion}");
    expect(emailPage).toContain("/api/documents/${document.id}/sbd?v=${downloadVersion}");
    expect(emailPage).toContain("newly completed SBD PDF dated {latestSbdDate}");
  });
});
