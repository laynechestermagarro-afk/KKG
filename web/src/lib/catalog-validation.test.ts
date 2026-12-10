import { describe, expect, it } from "vitest";
import { PAYMENT_TERMS, PRODUCT_UNITS, validateCustomer, validatePrice, validateProduct } from "./catalog-validation";

describe("catalog input validation", () => {
  it("trims valid customer fields and rejects invalid terms", () => {
    expect(validateCustomer({ cust_no: " C0009 ", cust_name: " Acme ", address: " 1 Main St ", pay_terms: "30D" })).toEqual({
      data: { cust_no: "C0009", cust_name: "Acme", address: "1 Main St", pay_terms: "30D" },
    });
    expect(validateCustomer({ cust_no: "C-9", cust_name: "Acme", address: "1 Main St", pay_terms: "Net 30" })).toHaveProperty("error");
  });

  it("supports all configured payment terms and enforces customer field bounds and control-char checks", () => {
    for (const term of PAYMENT_TERMS) {
      expect(validateCustomer({ cust_no: "C-10", cust_name: "Hope Client", address: "100 Main St\nSuite 2", pay_terms: term })).toHaveProperty("data");
    }
    expect(validateCustomer({ cust_no: "   ", cust_name: "Acme", address: "1 Main St", pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C".repeat(6), cust_name: "Acme", address: "1 Main St", pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C-1", cust_name: "   ", address: "1 Main St", pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C-1", cust_name: "A".repeat(21), address: "1 Main St", pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C-1", cust_name: "Acme", address: "A".repeat(51), pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C-1", cust_name: "Bad\u001fName", address: "1 Main St", pay_terms: "COD" })).toHaveProperty("error");
    expect(validateCustomer({ cust_no: "C-1", cust_name: "Acme", address: "Bad\u001fAddress", pay_terms: "COD" })).toHaveProperty("error");
  });

  it("accepts only supported units and bounded product fields", () => {
    for (const unit of PRODUCT_UNITS) {
      expect(validateProduct({ prod_code: "P-1", description: "Widget", unit })).toHaveProperty("data");
    }
    expect(validateProduct({ prod_code: "P-1", description: "Widget", unit: "pcs" })).toHaveProperty("error");
    expect(validateProduct({ prod_code: "P-1", description: "Bad\u001fWidget", unit: "pc" })).toHaveProperty("error");
  });

  it("enforces the HOPE product code and description lengths", () => {
    expect(validateProduct({ prod_code: "AD0001", description: "A".repeat(30), unit: "pc" })).toHaveProperty("data");
    expect(validateProduct({ prod_code: "AD00001", description: "Widget", unit: "pc" })).toHaveProperty("error");
    expect(validateProduct({ prod_code: "AD0001", description: "A".repeat(31), unit: "pc" })).toHaveProperty("error");
  });

  it("requires a real date and positive currency precision", () => {
    expect(validatePrice({ eff_date: "2026-02-28", unit_price: 0.29 })).toHaveProperty("data");
    expect(validatePrice({ eff_date: "2026-02-31", unit_price: 10 })).toHaveProperty("error");
    expect(validatePrice({ eff_date: "2026-02-28", unit_price: 10.001 })).toHaveProperty("error");
  });
});
