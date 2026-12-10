/* eslint-disable @typescript-eslint/no-explicit-any -- Nested PostgREST relation payloads are dynamic JSON. */
import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { customerToApi, type HopeCustomer } from "@/lib/hope-rows";

// Reads the live HOPE tables and views: sales(transno, salesdate, custno,
// empno), salesdetail_amount (each active line priced from pricehist on the
// sales date), sales_total and payment. Responses keep the app's field names
// (sale_no, sale_date, sale_detail, payment_no, ...).

const SALE_READ = ["add_sale", "edit_sale", "delete_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];
const fullName = (employee: any) => [employee?.firstname, employee?.lastname].filter(Boolean).join(" ");

export async function GET(request: Request) {
  const auth = await requireAppUser(); if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, SALE_READ)) return NextResponse.json({ error: "You do not have sales access." }, { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100).toLowerCase();
  let query = auth.admin.from("sales").select("transno,salesdate,custno,empno,is_deleted,stamp,customer(custname),employee(firstname,lastname)").order("salesdate", { ascending: false }).order("transno", { ascending: false }).limit(500);
  if (!await hasAnyRight(auth, ["edit_sale", "delete_sale"])) query = query.eq("is_deleted", false);
  const canViewDetails = await hasAnyRight(auth, ["view_sale_detail", "edit_sale_detail", "delete_sale_detail"]);
  const [salesResult, totalsResult, linesResult, paymentsResult, customersResult, employeesResult] = await Promise.all([
    query,
    auth.admin.from("sales_total").select("transno,total_amount").limit(5000),
    auth.admin.from("salesdetail_amount").select("transno,prodcode,description,unit,quantity,unitprice,amount").limit(10000),
    auth.admin.from("payment").select("*").eq("is_deleted", false).order("paydate", { ascending: false }).limit(10000),
    auth.admin.from("customer").select("custno,custname,address,payterm,is_deleted,stamp").eq("is_deleted", false).order("custname"),
    auth.admin.from("employee").select("empno,firstname,lastname").eq("is_deleted", false).is("sepdate", null).order("lastname"),
  ]);
  if (salesResult.error || totalsResult.error || linesResult.error || paymentsResult.error) return NextResponse.json({ error: "Could not load sales." }, { status: 500 });

  const totals = new Map((totalsResult.data ?? []).map((row: any) => [row.transno, Number(row.total_amount) || 0]));
  const linesBySale = new Map<string, any[]>();
  for (const line of linesResult.data ?? []) {
    const list = linesBySale.get(line.transno) ?? [];
    // A HOPE sale line is identified by (transno, prodcode); prodcode is its id.
    list.push({ id: line.prodcode, prod_code: line.prodcode, quantity: Number(line.quantity), unit_price: Number(line.unitprice ?? 0), line_total: Number(line.amount ?? 0), product: { description: line.description, unit: line.unit } });
    linesBySale.set(line.transno, list);
  }
  const paymentsBySale = new Map<string, any[]>();
  for (const payment of paymentsResult.data ?? []) {
    const list = paymentsBySale.get(payment.transno) ?? [];
    list.push({ payment_no: payment.orno, payment_date: payment.paydate, method: payment.method ?? null, reference: payment.reference ?? null, amount: Number(payment.amount) });
    paymentsBySale.set(payment.transno, list);
  }

  const sales = (salesResult.data ?? []).map((s: any) => ({
    sale_no: s.transno,
    cust_no: s.custno,
    employee_code: s.empno,
    sale_date: s.salesdate,
    total: totals.get(s.transno) ?? 0,
    is_deleted: s.is_deleted,
    stamp: s.stamp,
    customer: { cust_name: s.customer?.custname ?? s.custno },
    employee: { full_name: fullName(s.employee) || s.empno },
    sale_detail: canViewDetails ? linesBySale.get(s.transno) ?? [] : [],
    payment: paymentsBySale.get(s.transno) ?? [],
  })).filter((s: any) => !q || `${s.sale_no} ${s.cust_no} ${s.customer.cust_name} ${s.employee.full_name}`.toLowerCase().includes(q));

  const customers = ((customersResult.data ?? []) as HopeCustomer[]).map(customerToApi);
  const employees = (employeesResult.data ?? []).map((e: any) => ({ employee_code: e.empno, full_name: fullName(e) || e.empno }));
  return NextResponse.json({ sales, customers, employees });
}

export async function POST(request: Request) {
  const auth = await requireAppUser(); if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_sale"])) return NextResponse.json({ error: "You do not have permission to add sales." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.cust_no !== "string" || typeof body.employee_code !== "string" || typeof body.sale_date !== "string" || !Array.isArray(body.lines)) return NextResponse.json({ error: "Provide a customer, salesperson, date, and line items." }, { status: 400 });
  if (!body.lines.length || body.lines.some((line: any) => typeof line.prod_code !== "string" || !Number.isInteger(line.quantity) || line.quantity < 1)) return NextResponse.json({ error: "Every line needs an active product and a whole quantity above zero." }, { status: 400 });
  // create_sale_with_details (supabase/migrations/20261209140000) inserts into
  // sales/salesdetail and continues the TR000001 series.
  const { data, error } = await auth.admin.rpc("create_sale_with_details", { p_actor: auth.user.id, p_cust_no: body.cust_no, p_employee_code: body.employee_code, p_sale_date: body.sale_date, p_lines: body.lines });
  if (error) return NextResponse.json({ error: error.message.includes("effective price") ? "A selected product has no price effective on the sales date." : "Could not save this sale. Check the customer, salesperson, products, and quantities." }, { status: 400 });
  return NextResponse.json({ sale: data?.[0] }, { status: 201 });
}
