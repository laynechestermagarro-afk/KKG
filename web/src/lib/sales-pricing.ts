export type EffectivePrice = {
  productCode: string;
  amount: number;
  effectiveDate: string;
};

export type SaleAmountLine = {
  quantity: number;
  unitPrice: number;
};

export function getPriceEntryAsOf<T extends EffectivePrice>(
  entries: readonly T[],
  productCode: string,
  saleDate: string,
): T | undefined {
  let latest: T | undefined;

  for (const entry of entries) {
    if (
      entry.productCode === productCode
      && entry.effectiveDate <= saleDate
      && (!latest || entry.effectiveDate > latest.effectiveDate)
    ) {
      latest = entry;
    }
  }

  return latest;
}

export function calculateSaleTotal(lines: readonly SaleAmountLine[]): number {
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  return Math.round((total + Number.EPSILON) * 100) / 100;
}
