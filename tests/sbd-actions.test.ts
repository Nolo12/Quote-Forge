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
    expect(actions).toContain("const isPdfMime = file.type === \"application/pdf\"");
    expect(actions).toContain("file.name.toLowerCase().endsWith(\".pdf\")");
    expect(actions).toContain("application/octet-stream");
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

  it("saves company-specific SBD defaults and validates linked letterhead ownership", () => {
    expect(actions).toContain("verifyLetterheadOwnership");
    expect(actions).toContain("Select the company letterhead this SBD belongs to before saving.");
    expect(actions).toContain("letterhead_template_id: selectedLetterheadId");
    expect(actions).toContain("default_undersigned_name: value(formData, \"default_undersigned_name\")");
    expect(actions).toContain("missing_value_text: value(formData, \"missing_value_text\") || \"Not available\"");
    expect(actions).toContain("inputName: \"default_signature_file\"");
    expect(actions).toContain("default_signature_image_path");
  });

  it("confirms newly inserted SBD templates and refreshes dependent pages", () => {
    expect(actions).toContain("detectSbdPdfInfo");
    expect(actions).toContain("detectedXfa");
    expect(actions).toContain("XFA/dynamic form fields");
    expect(actions).toContain('.select("id,name")');
    expect(actions).toContain("detectionMessage");
    expect(actions).toContain("revalidatePath(\"/app/templates\")");
    expect(actions).toContain("revalidatePath(\"/app/quotations/new\")");
  });

  it("saves per-letterhead sender, wording and layout fields", () => {
    expect(actions).toContain("nextLetterheadLayoutVariant");
    expect(actions).toContain("email_from_name: value(formData, \"email_from_name\")");
    expect(actions).toContain("email_from_address: value(formData, \"email_from_address\")");
    expect(actions).toContain("layout_variant: layoutVariant");
    expect(actions).toContain("theme_accent_color: value(formData, \"theme_accent_color\") || \"#F59E0B\"");
    expect(actions).toContain("quotation_email_template: value(formData, \"quotation_email_template\")");
    expect(actions).toContain("footer_text: value(formData, \"footer_text\")");
  });
});
