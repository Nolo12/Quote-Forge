import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const routeSource = readFileSync(path.join(process.cwd(), "app/api/documents/[id]/pdf/route.ts"), "utf8");

describe("quotation PDF download route", () => {
  it("serves fresh generated PDFs without browser caching", () => {
    expect(routeSource).toContain('export const dynamic = "force-dynamic"');
    expect(routeSource).toContain('"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"');
    expect(routeSource).toContain('"X-Content-Type-Options": "nosniff"');
  });
});
