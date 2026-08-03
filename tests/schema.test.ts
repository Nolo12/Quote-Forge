import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { documentSchema, letterheadSchema } from "@/lib/validation/documents";

const migration = readdirSync(join(process.cwd(), "supabase/migrations"))
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(join(process.cwd(), "supabase/migrations", file), "utf8"))
  .join("\n");

describe("document schema", () => {
  it("requires at least one reviewed line item", () => {
    expect(() =>
      documentSchema.parse({
        document_date: "2026-07-21",
        client_name: "Client",
        items: []
      })
    ).toThrow();
  });

  it("rejects unsupported VAT modes", () => {
    expect(() =>
      documentSchema.parse({
        document_date: "2026-07-21",
        client_name: "Client",
        vat_option: "mystery",
        items: [
          {
            id: "1",
            description: "Work",
            quantity: 1,
            unit: "each",
            unitPriceCents: 100,
            lineTotalCents: 100
          }
        ]
      })
    ).toThrow();
  });

  it("stores document totals as integer cents in the database", () => {
    expect(migration).toContain("target_total_cents integer");
    expect(migration).toContain("subtotal_cents integer not null default 0");
    expect(migration).toContain("vat_amount_cents integer not null default 0");
    expect(migration).toContain("total_cents integer not null default 0");
    expect(migration).not.toContain("target_total numeric");
    expect(migration).not.toContain("subtotal numeric");
    expect(migration).not.toContain("vat_amount numeric");
    expect(migration).not.toContain("total numeric");
  });

  it("stores uploaded RFQ PDF paths with documents", () => {
    expect(migration).toContain("rfq_file_path text");
    expect(
      documentSchema.parse({
        document_date: "2026-07-21",
        client_name: "Client",
        rfq_file_path: "user/rfq/file.pdf",
        items: [
          {
            id: "1",
            description: "Work",
            quantity: 1,
            unit: "each",
            unitPriceCents: 100,
            lineTotalCents: 100
          }
        ]
      }).rfq_file_path
    ).toBe("user/rfq/file.pdf");
  });

  it("stores uploaded letterhead logo paths", () => {
    expect(migration).toContain("logo_path text");
    expect(
      letterheadSchema.parse({
        name: "Default Letterhead",
        logo_path: "user/logos/logo.png"
      }).logo_path
    ).toBe("user/logos/logo.png");
  });

  it("stores letterhead email identity, wording and layout preferences", () => {
    expect(migration).toContain("email_from_address text");
    expect(migration).toContain("layout_variant text not null default 'classic'");
    expect(migration).toContain("theme_accent_color text not null default '#F59E0B'");
    expect(migration).toContain("quotation_email_template text");
    expect(migration).toContain("footer_text text");
    expect(migration).toContain("letterhead_templates_layout_variant_check");
    expect(
      letterheadSchema.parse({
        name: "Thabitha",
        email_from_address: "quotes@thabitha.co.za",
        email_reply_to: "admin@thabitha.co.za",
        layout_variant: "tender",
        theme_accent_color: "#123ABC",
        quotation_email_template: "Good day {{client_name}}",
        footer_text: "Thabitha footer"
      }).layout_variant
    ).toBe("tender");
  });

  it("enables RLS for every user-owned table", () => {
    for (const table of ["profiles", "letterhead_templates", "documents", "market_research", "ai_usage_logs", "email_activity", "ai_provider_settings"]) {
      expect(migration).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("stores AI provider settings as user-owned encrypted configuration", () => {
    expect(migration).toContain("create table if not exists public.ai_provider_settings");
    expect(migration).toContain("encrypted_api_key text");
    expect(migration).toContain("provider_key in ('browser_use')");
    expect(migration).toContain("ai_provider_settings_user_provider_idx");
    expect(migration).toContain("ai_provider_settings_select_own");
    expect(migration).toContain("total_cost_usd numeric");
    expect(migration).toContain("provider_session_id text");
  });

  it("stores reusable SBD templates and quote attachments as user-owned records", () => {
    expect(migration).toContain("create table if not exists public.sbd_templates");
    expect(migration).toContain("create table if not exists public.document_sbd_attachments");
    expect(migration).toContain("letterhead_template_id uuid references public.letterhead_templates(id) on delete set null");
    expect(migration).toContain("default_undersigned_name text");
    expect(migration).toContain("default_signature_image_path text");
    expect(migration).toContain("missing_value_text text not null default 'Not available'");
    expect(migration).toContain("field_mapping jsonb not null default '{}'::jsonb");
    expect(migration).toContain("overlay_mapping jsonb not null default '{}'::jsonb");
    expect(migration).toContain("signature_image_path text");
    expect(migration).toContain("sbd_templates_user_letterhead_active_idx");
    expect(migration).toContain("document_sbd_attachments_document_idx");
    expect(migration).toContain("alter table public.sbd_templates enable row level security;");
    expect(migration).toContain("alter table public.document_sbd_attachments enable row level security;");
    expect(migration).toContain("'sbd-templates', 'sbd-templates', false");
    expect(migration).toContain("'sbd-signatures', 'sbd-signatures', false");
  });
});
