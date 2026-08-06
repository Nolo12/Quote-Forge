import type { QuoteLineItem } from "@/lib/validation/documents";
import { calculateVat } from "./money";

export function calculateMarkupUnitPrice(input: {
  supplierCostCents: number;
  markupPercent: number;
  transportCostCents?: number;
  handlingCostCents?: number;
  additionalCostCents?: number;
}) {
  const baseCost =
    input.supplierCostCents +
    (input.transportCostCents ?? 0) +
    (input.handlingCostCents ?? 0) +
    (input.additionalCostCents ?? 0);
  return Math.round(baseCost * (1 + input.markupPercent / 100));
}

export function calculateLineTotal(unitPriceCents: number, quantity: number) {
  return Math.round(unitPriceCents * quantity);
}

export function calculateDocumentTotals(items: QuoteLineItem[], vatOption: "excluding" | "including" | "none", vatRate: number) {
  const rawTotal = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  if (vatOption === "none") {
    return { subtotalCents: rawTotal, vatCents: 0, totalCents: rawTotal };
  }
  if (vatOption === "including") {
    const subtotalCents = Math.round(rawTotal / (1 + vatRate / 100));
    return { subtotalCents, vatCents: rawTotal - subtotalCents, totalCents: rawTotal };
  }
  const vatCents = calculateVat(rawTotal, vatRate);
  return { subtotalCents: rawTotal, vatCents, totalCents: rawTotal + vatCents };
}

export function redistributeTargetTotal(input: {
  items: QuoteLineItem[];
  targetCents: number;
  basis: "subtotal" | "total";
  vatRate: number;
  vatOption: "excluding" | "including" | "none";
}) {
  const unlocked = input.items.filter((item) => !item.locked);
  const lockedTotal = input.items.filter((item) => item.locked).reduce((sum, item) => sum + item.lineTotalCents, 0);
  const targetSubtotal =
    input.basis === "subtotal" || input.vatOption !== "excluding"
      ? input.targetCents
      : Math.round(input.targetCents / (1 + input.vatRate / 100));
  const distributable = Math.max(0, targetSubtotal - lockedTotal);

  if (unlocked.length === 0) {
    return input.items;
  }

  const existingUnlockedTotal = unlocked.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const baseTotal = existingUnlockedTotal || unlocked.length;
  let remainder = distributable;

  return input.items.map((item, index) => {
    if (item.locked) {
      return item;
    }
    const isLast = index === input.items.map((candidate) => candidate.locked).lastIndexOf(false);
    const weight = existingUnlockedTotal > 0 ? item.lineTotalCents : 1;
    const lineTotalCents = isLast ? remainder : Math.round((weight / baseTotal) * distributable);
    remainder -= lineTotalCents;
    return {
      ...item,
      lineTotalCents,
      unitPriceCents: Math.round(lineTotalCents / (item.quantity || 1)),
      source: "target-adjusted" as const
    };
  });
}
