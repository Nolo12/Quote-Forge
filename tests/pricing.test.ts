import { describe, expect, it } from "vitest";
import { calculateDocumentTotals, calculateLineTotal, calculateMarkupUnitPrice, redistributeTargetTotal } from "@/lib/pricing/engine";
import { randToCents } from "@/lib/pricing/money";
import type { QuoteLineItem } from "@/lib/validation/documents";

function item(id: string, lineTotalCents: number, locked = false): QuoteLineItem {
  return {
    id,
    description: `Item ${id}`,
    quantity: 1,
    unit: "each",
    supplierCostCents: lineTotalCents,
    transportCostCents: 0,
    handlingCostCents: 0,
    additionalCostCents: 0,
    markupPercent: 0,
    unitPriceCents: lineTotalCents,
    lineTotalCents,
    locked,
    source: "manual"
  };
}

describe("pricing engine", () => {
  it("uses integer cents for ZAR parsing", () => {
    expect(randToCents("R 1,234.56")).toBe(123456);
  });

  it("calculates markup unit price and line total", () => {
    const unitPrice = calculateMarkupUnitPrice({
      supplierCostCents: 10000,
      markupPercent: 25,
      transportCostCents: 500
    });
    expect(unitPrice).toBe(13125);
    expect(calculateLineTotal(unitPrice, 2)).toBe(26250);
  });

  it("calculates excluding VAT totals at 15 percent", () => {
    expect(calculateDocumentTotals([item("a", 10000)], "excluding", 15)).toEqual({
      subtotalCents: 10000,
      vatCents: 1500,
      totalCents: 11500
    });
  });

  it("redistributes target totals while preserving locked lines", () => {
    const adjusted = redistributeTargetTotal({
      items: [item("a", 5000, true), item("b", 2500), item("c", 2500)],
      targetCents: 15000,
      basis: "subtotal",
      vatOption: "none",
      vatRate: 15
    });
    expect(adjusted.reduce((sum, row) => sum + row.lineTotalCents, 0)).toBe(15000);
    expect(adjusted[0].lineTotalCents).toBe(5000);
    expect(adjusted[1].source).toBe("target-adjusted");
  });

  it("uses researched line prices as the basis for target adjustments", () => {
    const researchedA = { ...item("a", 3000), source: "researched" as const };
    const researchedB = { ...item("b", 7000), source: "researched" as const };
    const adjusted = redistributeTargetTotal({
      items: [researchedA, researchedB],
      targetCents: 20000,
      basis: "subtotal",
      vatOption: "none",
      vatRate: 15
    });

    expect(adjusted[0].lineTotalCents).toBe(6000);
    expect(adjusted[1].lineTotalCents).toBe(14000);
    expect(adjusted.reduce((sum, row) => sum + row.lineTotalCents, 0)).toBe(20000);
    expect(adjusted.every((row) => row.source === "target-adjusted")).toBe(true);
  });

  it("distributes a target total evenly when line items have no prices yet", () => {
    const adjusted = redistributeTargetTotal({
      items: [item("a", 0), item("b", 0)],
      targetCents: 10000,
      basis: "subtotal",
      vatOption: "none",
      vatRate: 15
    });

    expect(adjusted.map((row) => row.lineTotalCents)).toEqual([5000, 5000]);
    expect(adjusted.map((row) => row.unitPriceCents)).toEqual([5000, 5000]);
  });
});
