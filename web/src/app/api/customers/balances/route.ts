import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { calculateDueDate, getBalanceStatus, type BalanceStatus } from "@/lib/payment-balances";

const BALANCE_READ_RIGHTS = [
  "view_sale_detail",
  "edit_sale",
  "add_sale",
  "add_customer",
  "edit_customer",
  "delete_customer",
];

// Live HOPE view payment_balance: one row per active sale with its total,
// payments, balance and due date (sales date + payterm days).
type SaleBalanceRow = {
  transno: string;
  salesdate: string;
  custno: string;
  custname: string | null;
  payterm: string | null;
  due_date: string;
  total_amount: number | string;
  amount_paid: number | string;
  balance: number | string;
};

type SalespersonRow = { transno: string; empname: string | null };

type CustomerTermsRow = {
  custno: string;
  custname: string | null;
  payterm: string | null;
  is_deleted: boolean;
};

export type CustomerBalanceSummary = {
  cust_no: string;
  cust_name: string;
  pay_terms: string;
  is_deleted: boolean;
  sales_count: number;
  open_sales_count: number;
  total_sales: number;
  total_paid: number;
  outstanding_balance: number;
  overdue_balance: number;
  status: "Settled" | "Open" | "Overdue";
};

export type TransactionBalanceItem = {
  sale_no: string;
  cust_no: string;
  cust_name: string;
  pay_terms: string;
  salesperson: string;
  sale_date: string;
  due_date: string;
  total: number;
  paid_total: number;
  balance: number;
  status: BalanceStatus;
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;

  if (!await hasAnyRight(auth, BALANCE_READ_RIGHTS)) {
    return NextResponse.json({ error: "You do not have permission to view customer balances." }, { status: 403 });
  }

  const url = new URL(request.url);
  const custNoFilter = (url.searchParams.get("cust_no") ?? "").trim();
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const today = new Date().toISOString().slice(0, 10);

  let saleQuery = auth.admin
    .from("payment_balance")
    .select("transno,salesdate,custno,custname,payterm,due_date,total_amount,amount_paid,balance")
    .order("salesdate", { ascending: false })
    .limit(1000);
  if (custNoFilter) {
    saleQuery = saleQuery.eq("custno", custNoFilter);
  }

  let salespersonQuery = auth.admin
    .from("sales_total")
    .select("transno,empname")
    .limit(1000);
  if (custNoFilter) {
    salespersonQuery = salespersonQuery.eq("custno", custNoFilter);
  }

  let customerQuery = auth.admin
    .from("customer")
    .select("custno,custname,payterm,is_deleted")
    .order("custname")
    .limit(1000);
  if (custNoFilter) {
    customerQuery = customerQuery.eq("custno", custNoFilter);
  }

  const [
    { data: saleData, error: saleError },
    { data: salespersonData, error: salespersonError },
    { data: customerData, error: customerError },
  ] = await Promise.all([saleQuery, salespersonQuery, customerQuery]);

  if (saleError || salespersonError || customerError) {
    return NextResponse.json({ error: "Could not load customer balances." }, { status: 500 });
  }

  const customerMap = new Map<string, { cust_no: string; cust_name: string; pay_terms: string; is_deleted: boolean }>();
  for (const row of (customerData ?? []) as CustomerTermsRow[]) {
    customerMap.set(row.custno, { cust_no: row.custno, cust_name: row.custname ?? "", pay_terms: row.payterm ?? "COD", is_deleted: row.is_deleted });
  }
  const salespeople = new Map<string, string>();
  for (const row of (salespersonData ?? []) as SalespersonRow[]) {
    salespeople.set(row.transno, row.empname ?? "");
  }

  const transactions: TransactionBalanceItem[] = ((saleData ?? []) as SaleBalanceRow[])
    .map((row) => {
      const terms = row.payterm ?? customerMap.get(row.custno)?.pay_terms ?? "COD";
      const total = roundMoney(Number(row.total_amount) || 0);
      const paid = roundMoney(Number(row.amount_paid) || 0);
      const balance = Math.max(0, roundMoney(Number(row.balance) || 0));
      const dueDate = row.due_date ?? calculateDueDate(row.salesdate, terms);
      return {
        sale_no: row.transno,
        cust_no: row.custno,
        cust_name: row.custname ?? "",
        pay_terms: terms,
        salesperson: salespeople.get(row.transno) ?? "",
        sale_date: row.salesdate,
        due_date: dueDate,
        total,
        paid_total: paid,
        balance,
        status: getBalanceStatus(balance, dueDate, today),
      };
    });

  const customerBuckets = new Map<string, CustomerBalanceSummary>();
  for (const tx of transactions) {
    const meta = customerMap.get(tx.cust_no);
    const current = customerBuckets.get(tx.cust_no) ?? {
      cust_no: tx.cust_no,
      cust_name: tx.cust_name,
      pay_terms: tx.pay_terms,
      is_deleted: meta?.is_deleted ?? false,
      sales_count: 0,
      open_sales_count: 0,
      total_sales: 0,
      total_paid: 0,
      outstanding_balance: 0,
      overdue_balance: 0,
      status: "Settled" as const,
    };
    current.sales_count += 1;
    if (tx.balance > 0) current.open_sales_count += 1;
    current.total_sales = roundMoney(current.total_sales + tx.total);
    current.total_paid = roundMoney(current.total_paid + tx.paid_total);
    current.outstanding_balance = roundMoney(current.outstanding_balance + tx.balance);
    if (tx.status === "Overdue") {
      current.overdue_balance = roundMoney(current.overdue_balance + tx.balance);
    }
    current.status = current.overdue_balance > 0
      ? "Overdue"
      : current.outstanding_balance > 0
        ? "Open"
        : "Settled";
    customerBuckets.set(tx.cust_no, current);
  }

  // When querying a specific customer with zero sales, still return their zeroed balance card.
  if (custNoFilter && customerMap.has(custNoFilter) && !customerBuckets.has(custNoFilter)) {
    const meta = customerMap.get(custNoFilter)!;
    customerBuckets.set(custNoFilter, {
      cust_no: meta.cust_no,
      cust_name: meta.cust_name,
      pay_terms: meta.pay_terms,
      is_deleted: meta.is_deleted,
      sales_count: 0,
      open_sales_count: 0,
      total_sales: 0,
      total_paid: 0,
      outstanding_balance: 0,
      overdue_balance: 0,
      status: "Settled",
    });
  }

  const filteredTransactions = query
    ? transactions.filter((tx) =>
        `${tx.sale_no} ${tx.cust_no} ${tx.cust_name} ${tx.pay_terms} ${tx.due_date}`.toLowerCase().includes(query))
    : transactions;

  const filteredCustomers = [...customerBuckets.values()]
    .filter((item) => !query || `${item.cust_no} ${item.cust_name} ${item.pay_terms}`.toLowerCase().includes(query))
    .sort((left, right) => right.outstanding_balance - left.outstanding_balance || left.cust_name.localeCompare(right.cust_name));

  const summary = {
    openSalesCount: filteredTransactions.filter((tx) => tx.balance > 0).length,
    totalSales: roundMoney(filteredTransactions.reduce((sum, tx) => sum + tx.total, 0)),
    totalPaid: roundMoney(filteredTransactions.reduce((sum, tx) => sum + tx.paid_total, 0)),
    totalOutstanding: roundMoney(filteredTransactions.reduce((sum, tx) => sum + tx.balance, 0)),
    overdueBalance: roundMoney(
      filteredTransactions.filter((tx) => tx.status === "Overdue").reduce((sum, tx) => sum + tx.balance, 0),
    ),
  };

  return NextResponse.json({
    transactions: filteredTransactions,
    customers: filteredCustomers,
    summary,
  });
}
