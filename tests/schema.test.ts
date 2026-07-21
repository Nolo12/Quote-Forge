import { describe, expect, it } from "vitest";
import { documentSchema } from "@/lib/validation/documents";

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
});
