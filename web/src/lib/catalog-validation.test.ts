import { describe, expect, it } from "vitest";
import { validateCustomer, validatePrice, validateProduct } from "./catalog-validation";

describe("catalog input validation", () => {
  it("trims valid customer fields and rejects invalid terms", () => {
    expect(validateCustomer({ cust_no: " C-9 ", cust_name: " Acme ", address: " 1 Main St ", pay_terms: "Net 30" })).toEqual({
      data: { cust_no: "C-9", cust_name: "Acme", address: "1 Main St", pay_terms: "Net 30" },
    });
    expect(validateCustomer({ cust_no: "C-9", cust_name: "Acme", address: "1 Main St", pay_terms: "Net 999" })).toHaveProperty("error");
  });

  it("accepts only supported units and bounded product fields", () => {
    expect(validateProduct({ prod_code: "P-1", description: "Widget", unit: "pcs" })).toHaveProperty("data");
    expect(validateProduct({ prod_code: "P-1", description: "Widget", unit: "carton" })).toHaveProperty("error");
  });

  it("requires a real date and positive currency precision", () => {
    expect(validatePrice({ eff_date: "2026-02-28", unit_price: 0.29 })).toHaveProperty("data");
    expect(validatePrice({ eff_date: "2026-02-31", unit_price: 10 })).toHaveProperty("error");
    expect(validatePrice({ eff_date: "2026-02-28", unit_price: 10.001 })).toHaveProperty("error");
  });
});
