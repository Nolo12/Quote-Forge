import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const actions = readFileSync(join(process.cwd(), "app/app/actions.ts"), "utf8");

describe("SBD server action safeguards", () => {
  it("enforces the five active SBD template limit in the app layer", () => {
    expect(actions).toContain(".from(\"sbd_templates\")");
    expect(actions).toContain(".eq(\"is_active\", true)");
    expect(actions).toContain(">= 5");
    expect(actions).toContain("You can keep up to 5 active SBD documents");
  });

  it("accepts only SBD PDFs and image signatures through validated file handlers", () => {
    expect(actions).toContain("file.type !== \"application/pdf\"");
    expect(actions).toContain("SBD PDFs must be 15MB or smaller");
    expect(actions).toContain("image/png");
    expect(actions).toContain("image/jpeg");
    expect(actions).toContain("Upload a PNG or JPEG signature image.");
    expect(actions).toContain("Signature images must be 5MB or smaller");
  });

  it("shows setup guidance when SBD storage buckets are missing", () => {
    expect(actions).toContain("missingBucketMessage(\"sbd-templates\", \"0004_add_sbd_templates.sql\")");
    expect(actions).toContain("missingBucketMessage(\"sbd-signatures\", \"0004_add_sbd_templates.sql\")");
  });

  it("adds completed SBD PDFs as separate email attachments when selected", () => {
    expect(actions).toContain("createCompletedSbdPdf({ supabase, userId, documentId: parsed.data.documentId })");
    expect(actions).toContain("filename: completedSbd.filename");
  });

  it("only saves quote-specific SBD date, undersigned name and signature values", () => {
    expect(actions).toContain("const sbdEditableFields = [\"undersigned_name\", \"signed_date\", \"signature\"]");
    expect(actions).not.toContain("value(formData, \"sbd_bidder_name\")");
  });
});
