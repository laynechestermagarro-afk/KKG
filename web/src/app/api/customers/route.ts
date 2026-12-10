import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { PAYMENT_TERMS, validateCustomer } from "@/lib/catalog-validation";

const CUSTOMER_RIGHTS = ["add_customer", "edit_customer", "delete_customer"];
const SALES_READ_RIGHTS = ["add_sale", "edit_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];
const ALLOWED_STATUSES = new Set(["Active", "Inactive", "All"]);
const stamp = (verb: string, name: string) => `${verb} ${name} ${new Date().toISOString()}`;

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
  const customers = ((data ?? []) as { is_deleted: boolean; pay_terms: string }[]).filter((row) => {
    const statusMatch = status === "All"
      ? canSeeDeleted || !row.is_deleted
      : status === "Inactive"
        ? canSeeDeleted && row.is_deleted
        : !row.is_deleted;
    const termsMatch = !rawTerms || rawTerms === "All" || row.pay_terms === rawTerms;
    return statusMatch && termsMatch;
  });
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
    const { data } = await auth.admin.from("customer").select("cust_no");
    const next = (data ?? []).reduce((max, row) => Math.max(max, Number(row.cust_no.match(/^C-(\d+)$/i)?.[1] ?? 0)), 0) + 1;
    code = `C-${String(next).padStart(3, "0")}`;
  }
  const validated = validateCustomer({ ...payload, cust_no: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin.from("customer").insert({ ...validated.data, stamp: stamp("CREATED", auth.user.full_name) }).select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That customer number already exists." : "Could not create customer." }, { status: error.code === "23505" ? 409 : 400 });
  try {
    await writeAudit(auth.admin, auth.user.id, "INSERT", "customer", data.cust_no, {
      cust_name: data.cust_name,
      address: data.address,
      pay_terms: data.pay_terms,
    });
  } catch {
    return NextResponse.json({ error: "Customer created, but audit logging failed. Contact support." }, { status: 500 });
  }
  return NextResponse.json({ customer: data }, { status: 201 });
}
