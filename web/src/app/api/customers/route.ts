import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { PAYMENT_TERMS, validateCustomer } from "@/lib/catalog-validation";
import { CUSTOMER_COLUMNS, customerToApi, nextCode, type HopeCustomer } from "@/lib/hope-rows";

const CUSTOMER_RIGHTS = ["add_customer", "edit_customer", "delete_customer"];
const SALES_READ_RIGHTS = ["add_sale", "edit_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];
const ALLOWED_STATUSES = new Set(["Active", "Inactive", "All"]);

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  const hasCustomerRights = await hasAnyRight(auth, CUSTOMER_RIGHTS);
  const hasSalesRights = await hasAnyRight(auth, SALES_READ_RIGHTS);
  if (!hasCustomerRights && !hasSalesRights) return NextResponse.json({ error: "You do not have customer access." }, { status: 403 });
  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_customer"]);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const rawStatus = url.searchParams.get("status") ?? "Active";
  const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : "Active";
  const rawTerms = (url.searchParams.get("pay_terms") ?? "").trim();
  if (rawTerms && rawTerms !== "All" && !(PAYMENT_TERMS as readonly string[]).includes(rawTerms)) {
    return NextResponse.json({ error: "Choose a supported payment term filter." }, { status: 400 });
  }
  const includeDeleted = canSeeDeleted && status !== "Active";
  const { data, error } = await auth.admin.rpc("search_customers", { p_query: query, p_include_deleted: includeDeleted });
  if (error) return NextResponse.json({ error: "Could not load customers." }, { status: 500 });
  const customers = ((data ?? []) as HopeCustomer[]).filter((row) => {
    const statusMatch = status === "All"
      ? canSeeDeleted || !row.is_deleted
      : status === "Inactive"
        ? canSeeDeleted && row.is_deleted
        : !row.is_deleted;
    const termsMatch = !rawTerms || rawTerms === "All" || row.payterm === rawTerms;
    return statusMatch && termsMatch;
  }).map(customerToApi);
  return NextResponse.json({ customers, meta: { total: customers.length, canSeeDeleted } });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  if (!await hasAnyRight(auth, ["add_customer"])) return NextResponse.json({ error: "You do not have permission to add customers." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" ? body : {};
  let code = typeof payload.cust_no === "string" ? payload.cust_no.trim() : "";
  if (!code) {
    const { data: existing } = await auth.admin.from("customer").select("custno");
    code = nextCode((existing ?? []).map((row) => row.custno), "C", 4);
  }
  const validated = validateCustomer({ ...payload, cust_no: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  // The customer table's triggers write the stamp and the audit_log row.
  const { data, error } = await auth.admin
    .from("customer")
    .insert({ custno: validated.data.cust_no, custname: validated.data.cust_name, address: validated.data.address, payterm: validated.data.pay_terms })
    .select(CUSTOMER_COLUMNS)
    .single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That customer number already exists." : "Could not create customer." }, { status: error.code === "23505" ? 409 : 400 });
  return NextResponse.json({ customer: customerToApi(data as HopeCustomer) }, { status: 201 });
}
