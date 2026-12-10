/* eslint-disable @typescript-eslint/no-explicit-any -- Report function rows arrive as JSON. */
import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { isValidIsoDate } from "@/lib/date-bounds";

// Every report reads a live HOPE report function
// (supabase/migrations/20261208100500_sales_payment_reports.sql) and is shaped
// into the fields components/report-center.tsx shows.

const reportRights: Record<string, string> = {
  "top-customers": "view_top_customers", "product-master": "view_product_master_list",
  "top-products": "view_top_products", "active-employees": "view_active_employees",
  "all-employees": "view_all_employees", "job-history": "view_employee_job_history", "top-sales": "view_top_sales",
};

const fullName = (row: any) => [row.firstname, row.lastname].filter(Boolean).join(" ") || row.empno;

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
    const { data, error } = await db.rpc("report_product_master", { p_include_deleted: false });
    if (error) return NextResponse.json({ error: "Could not load product report." }, { status: 500 });
    rows = (data ?? []).map((product: any) => ({ code: product.prodcode, description: product.description, unit: product.unit, price: product.current_price }));
  }

  if (report === "active-employees" || report === "all-employees") {
    const { data, error } = await db.rpc("report_employees", { p_include_deleted: false });
    if (error) return NextResponse.json({ error: "Could not load employee report." }, { status: 500 });
    rows = (data ?? [])
      .filter((item: any) => report === "all-employees" || item.status === "Active")
      .map((item: any) => ({
        employee_code: item.empno,
        full_name: fullName(item),
        hire_date: item.hiredate,
        separation_date: item.sepdate,
        job_history: item.jobcode ? { job: { job_code: item.jobcode, title: item.jobdesc }, department: { name: item.deptname }, effective_date: item.job_effdate } : null,
        salary: item.salary,
      }));
  }

  if (report === "job-history") {
    const { data: employeeRows } = await db.from("employee").select("empno,firstname,lastname").eq("is_deleted", false).order("lastname").limit(1000);
    const employees = (employeeRows ?? []).map((e: any) => ({ employee_code: e.empno, full_name: fullName(e) }));
    if (!employee) return NextResponse.json({ rows: [], employees });
    const { data, error } = await db.rpc("report_employee_job_history", { p_empno: employee, p_include_deleted: false });
    if (error) return NextResponse.json({ error: "Could not load employee job history." }, { status: 500 });
    const history = (data ?? []).map((item: any) => ({ effective_date: item.effdate, salary: item.salary, job: { title: item.jobdesc }, department: { name: item.deptname } }));
    return NextResponse.json({ rows: history, employees });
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
    const { data, error } = await db.rpc(topFunctions[report], { p_from: from, p_to: to, p_top_n: parsedTopN });
    if (error) return NextResponse.json({ error: "Could not load sales report." }, { status: 500 });
    rows = data ?? [];
    if (report === "top-customers") {
      rows = rows.map((row: any) => ({
        code: row.custno,
        name: row.custname,
        total: Number(row.total_amount) || 0,
        transactions: Number(row.sales_count) || 0,
        count: Number(row.sales_count) || 0,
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
    if (report === "top-products") rows = rows.map((row: any) => ({ code: row.prodcode, name: row.description, unit: row.unit, quantity: Number(row.total_quantity) || 0, total: Number(row.total_amount) || 0 }));
    if (report === "top-sales") rows = rows.map((row: any) => ({ sale_no: row.transno, sale_date: row.salesdate, cust_no: row.custno, customer: { cust_name: row.custname }, salesperson: row.empname, total: Number(row.total_amount) || 0 }));
  }
  return NextResponse.json({ rows });
}
