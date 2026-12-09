/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase nested relation rows arrive as JSON. */
import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";

const reportRights: Record<string, string> = {
  "top-customers": "view_top_customers", "product-master": "view_product_master_list",
  "top-products": "view_top_products", "active-employees": "view_active_employees",
  "all-employees": "view_all_employees", "job-history": "view_employee_job_history", "top-sales": "view_top_sales",
};

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  const { report } = await params;
  if (!reportRights[report] || !await hasAnyRight(auth, [reportRights[report]])) {
    return NextResponse.json({ error: "You do not have permission to view this report." }, { status: 403 });
  }
  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? "1900-01-01";
  const to = url.searchParams.get("to") ?? "2999-12-31";
  const rawTopN = url.searchParams.get("topN");
  const parsedTopN = rawTopN === null || rawTopN === "" ? 10 : Number(rawTopN);
  const employee = url.searchParams.get("employee") ?? "";
  const db = auth.admin;
  let rows: any[] = [];

  if (report === "product-master") {
    const { data, error } = await db.from("product_master_list").select("prod_code,description,unit,current_price").order("prod_code").limit(1000);
    if (error) return NextResponse.json({ error: "Could not load product report." }, { status: 500 });
    rows = (data ?? []).map((product: any) => ({ code: product.prod_code, description: product.description, unit: product.unit, price: product.current_price }));
  }

  if (report === "active-employees" || report === "all-employees") {
    const view = report === "active-employees" ? "active_employees_report" : "all_employees_report";
    const { data, error } = await db.from(view).select("employee_code,full_name,hire_date,separation_date,job_code,job_title,department_code,department_name,effective_date,salary").order("employee_code").limit(1000);
    if (error) return NextResponse.json({ error: "Could not load employee report." }, { status: 500 });
    rows = (data ?? []).map((item: any) => ({ ...item, job_history: item.job_code ? { job: { job_code: item.job_code, title: item.job_title }, department: { name: item.department_name }, effective_date: item.effective_date } : null }));
  }

  if (report === "job-history") {
    const { data: employees } = await db.from("employee").select("employee_code,full_name").eq("is_deleted", false).order("full_name").limit(1000);
    if (!employee) return NextResponse.json({ rows: [], employees: employees ?? [] });
    const { data, error } = await db.from("employee_job_history_report").select("effective_date,salary,job_title,department_name").eq("employee_code", employee).order("effective_date").limit(1000);
    if (error) return NextResponse.json({ error: "Could not load employee job history." }, { status: 500 });
    const history = (data ?? []).map((item: any) => ({ ...item, job: { title: item.job_title }, department: { name: item.department_name } }));
    return NextResponse.json({ rows: history, employees: employees ?? [] });
  }

  const topFunctions: Record<string, string> = {
    "top-customers": "report_top_customers", "top-products": "report_top_products", "top-sales": "report_top_sales",
  };
  if (topFunctions[report]) {
    if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
      return NextResponse.json({ error: "Enter a valid report date range." }, { status: 400 });
    }
    if (!Number.isInteger(parsedTopN) || parsedTopN < 1 || parsedTopN > 100) {
      return NextResponse.json({ error: "Top N must be a whole number between 1 and 100." }, { status: 400 });
    }
    const { data, error } = await db.rpc(topFunctions[report], { p_from: from, p_to: to, p_limit: parsedTopN });
    if (error) return NextResponse.json({ error: "Could not load sales report." }, { status: 500 });
    rows = data ?? [];
    if (report === "top-customers") {
      rows = rows.map((row: any) => ({
        code: row.code,
        name: row.name,
        total: Number(row.total) || 0,
        transactions: Number(row.transactions) || 0,
        count: Number(row.transactions) || 0,
      }));
      const totalSales = Math.round((rows.reduce((sum: number, item: any) => sum + item.total, 0) + Number.EPSILON) * 100) / 100;
      const totalTransactions = rows.reduce((sum: number, item: any) => sum + item.transactions, 0);
      return NextResponse.json({
        rows,
        summary: {
          customerCount: rows.length,
          totalSales,
          totalTransactions,
          from,
          to,
          topN: parsedTopN,
        },
      });
    }
    if (report === "top-products") rows = rows.map((row: any) => ({ ...row, quantity: Number(row.quantity) }));
    if (report === "top-sales") rows = rows.map((row: any) => ({ ...row, customer: { cust_name: row.customer_name } }));
  }
  return NextResponse.json({ rows });
}
