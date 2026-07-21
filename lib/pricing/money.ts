export function randToCents(value: string | number) {
  const normalized = typeof value === "number" ? value.toFixed(2) : value.trim().replace(/[^0-9.-]/g, "");
  if (!normalized || normalized === "-") {
    return 0;
  }
  const [whole, decimal = ""] = normalized.split(".");
  const cents = `${decimal}00`.slice(0, 2);
  return Number.parseInt(whole, 10) * 100 + Number.parseInt(cents, 10);
}

export function centsToRand(cents: number) {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR"
  }).format(cents / 100);
}

export function calculateVat(subtotalCents: number, vatRate: number) {
  return Math.round((subtotalCents * vatRate) / 100);
}
