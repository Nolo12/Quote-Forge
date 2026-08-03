import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const routeSource = readFileSync(path.join(process.cwd(), "app/api/documents/[id]/sbd/route.ts"), "utf8");

describe("SBD download route", () => {
  it("serves completed SBD downloads as fresh attachments", () => {
    expect(routeSource).toContain('export const dynamic = "force-dynamic"');
    expect(routeSource).toContain('"Content-Disposition": `attachment; filename="${filename}"`');
    expect(routeSource).toContain('"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"');
  });
});
