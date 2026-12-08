import { describe, expect, it } from "vitest";
import { calculateSaleTotal, getPriceEntryAsOf } from "./sales-pricing";

describe("sales pricing", () => {
  it("uses the latest price effective on or before the sale date", () => {
    const entries = [
      { productCode: "P-001", amount: 15, effectiveDate: "2027-01-01" },
      { productCode: "P-001", amount: 12.5, effectiveDate: "2026-01-01" },
      { productCode: "P-001", amount: 13.75, effectiveDate: "2026-09-01" },
    ];

    expect(getPriceEntryAsOf(entries, "P-001", "2026-10-01")?.amount).toBe(13.75);
    expect(getPriceEntryAsOf(entries, "P-001", "2026-02-01")?.amount).toBe(12.5);
    expect(getPriceEntryAsOf(entries, "P-001", "2025-12-31")).toBeUndefined();
  });

  it("calculates a rounded total from line quantities and unit prices", () => {
    expect(calculateSaleTotal([
      { quantity: 3, unitPrice: 12.5 },
      { quantity: 1, unitPrice: 0.1 },
    ])).toBe(37.6);
  });
});
