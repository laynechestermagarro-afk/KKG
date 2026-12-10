// Allowed values and lengths follow the live HOPE tables' check constraints:
// customer(custno varchar(5), custname varchar(20), address varchar(50),
// payterm in COD/30D/45D) and product(prodcode varchar(6),
// description varchar(30), unit in pc/ea/mtr/pkg/ltr).
export const PAYMENT_TERMS = ["COD", "30D", "45D"] as const;
export const PRODUCT_UNITS = ["pc", "ea", "mtr", "pkg", "ltr"] as const;

const SINGLE_LINE_CONTROL_RE = /[\u0000-\u001F\u007F]/;
const MULTILINE_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function validateCustomer(input: Record<string, unknown>) {
  const code = typeof input.cust_no === "string" ? input.cust_no.trim() : "";
  const name = typeof input.cust_name === "string" ? input.cust_name.trim() : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const payTerms = typeof input.pay_terms === "string" ? input.pay_terms : "";
  if (code.length < 1 || code.length > 5 || SINGLE_LINE_CONTROL_RE.test(code)) return { error: "Customer number must be 1–5 characters." };
  if (name.length < 1 || name.length > 20 || SINGLE_LINE_CONTROL_RE.test(name)) return { error: "Customer name must be 1–20 characters." };
  if (address.length < 1 || address.length > 50 || MULTILINE_CONTROL_RE.test(address)) return { error: "Address must be 1–50 characters." };
  if (!(PAYMENT_TERMS as readonly string[]).includes(payTerms)) return { error: "Choose a supported payment term." };
  return { data: { cust_no: code, cust_name: name, address, pay_terms: payTerms } };
}

export function validateProduct(input: Record<string, unknown>) {
  const code = typeof input.prod_code === "string" ? input.prod_code.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const unit = typeof input.unit === "string" ? input.unit.trim() : "";
  if (code.length < 1 || code.length > 6 || SINGLE_LINE_CONTROL_RE.test(code)) return { error: "Product code must be 1–6 characters." };
  if (description.length < 1 || description.length > 30 || SINGLE_LINE_CONTROL_RE.test(description)) return { error: "Description must be 1–30 characters." };
  if (!(PRODUCT_UNITS as readonly string[]).includes(unit)) return { error: "Choose a supported unit of measure." };
  return { data: { prod_code: code, description, unit } };
}

export function validatePrice(input: Record<string, unknown>) {
  const effectiveDate = typeof input.eff_date === "string" ? input.eff_date : "";
  const amount = typeof input.unit_price === "number" ? input.unit_price : Number(input.unit_price);
  const parsedDate = new Date(`${effectiveDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== effectiveDate) return { error: "Enter a valid effective date." };
  const cents = Math.round(amount * 100);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99 || Math.abs(cents - amount * 100) > 1e-7) return { error: "Price must be a positive amount with no more than two decimal places." };
  return { data: { eff_date: effectiveDate, unit_price: amount } };
}
