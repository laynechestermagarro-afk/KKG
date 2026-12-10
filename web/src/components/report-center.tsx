/* eslint-disable @typescript-eslint/no-explicit-any -- Report rows are shaped by report key after parsing API JSON. */
"use client";

import { useEffect, useState } from "react";
import { KkgLogoMark } from "@/components/kkg-logo";

type Role = "Superadmin" | "Admin" | "User";
type ReportKey = "top-customers" | "product-master" | "top-products" | "active-employees" | "all-employees" | "job-history" | "top-sales";
type Report = { key: ReportKey; name: string; question: string; right: string; filters: "top" | "employee" | "none"; columns: string[] };
type TopCustomerSummary = { customerCount: number; totalSales: number; totalTransactions: number; from: string; to: string; topN: number };

const reports: Report[] = [
  { key: "product-master", name: "Product Master List", question: "What active products and prices are in our catalog?", right: "view_product_master_list", filters: "none", columns: ["Product code", "Description", "Unit", "Current price"] },
  { key: "active-employees", name: "Active Employees", question: "Who is currently employed and in which role?", right: "view_active_employees", filters: "none", columns: ["Employee no.", "Employee", "Hire date", "Department", "Job title"] },
  { key: "all-employees", name: "All Employees", question: "What is the complete active and separated employee roster?", right: "view_all_employees", filters: "none", columns: ["Employee no.", "Employee", "Hire date", "Separation date", "Employment"] },
  { key: "job-history", name: "Employee Job History", question: "How has an employee's role and salary changed over time?", right: "view_employee_job_history", filters: "employee", columns: ["Effective date", "Job title", "Department", "Salary"] },
  { key: "top-customers", name: "Top Customers", question: "Who buys the most within the selected date range?", right: "view_top_customers", filters: "top", columns: ["Rank", "Customer No.", "Customer", "Sales Total", "Transactions"] },
  { key: "top-products", name: "Top Products", question: "Which products generate the highest sales volume?", right: "view_top_products", filters: "top", columns: ["Rank", "Product", "Quantity sold", "Sales amount"] },
  { key: "top-sales", name: "Top Sales", question: "Which individual sales transactions are the largest?", right: "view_top_sales", filters: "top", columns: ["Rank", "Transaction", "Sale date", "Customer", "Total"] },
];

const input = "h-10 w-full rounded-lg border border-white/15 bg-[#080c16] px-3 text-sm text-slate-100 outline-none focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/20";
const money = (n: unknown) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);
const date = (s: unknown) => (s ? new Date(`${String(s).slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");

function formatLocalIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getDefaultDateRange(): { from: string; to: string } {
  const now = new Date();
  return { from: `${now.getFullYear()}-01-01`, to: formatLocalIso(now) };
}

function toRows(key: ReportKey, items: any[]): string[][] {
  return items.map((r, i) => {
    switch (key) {
      case "product-master": return [r.code, r.description, r.unit, r.price == null ? "—" : money(r.price)];
      case "active-employees": return [r.employee_code, r.full_name, date(r.hire_date), r.job_history?.department?.name ?? "—", r.job_history?.job?.title ?? "—"];
      case "all-employees": return [r.employee_code, r.full_name, date(r.hire_date), date(r.separation_date), r.separation_date ? "Separated" : "Active"];
      case "job-history": return [date(r.effective_date), r.job?.title ?? "—", r.department?.name ?? "—", money(r.salary)];
      case "top-customers": return [String(i + 1), r.code ?? "—", r.name, money(r.total), String(r.count ?? r.transactions ?? 0)];
      case "top-products": return [String(i + 1), r.name, String(r.quantity), money(r.total)];
      case "top-sales": return [String(i + 1), r.sale_no, date(r.sale_date), r.customer?.cust_name ?? r.cust_no, money(r.total)];
    }
  });
}

type Audit = { eventId?: string; date: string; time: string; user: string; action: string; entity: string; id: string; details: string };

export function ReportCenter({ role, grantedRights = [] }: { role: Role; grantedRights?: string[] }) {
  const initialReport: ReportKey = role === "User"
    ? (reports.find((r) => grantedRights.includes(r.right))?.key ?? "product-master")
    : "product-master";
  const initialDates = getDefaultDateRange();

  const [selected, setSelected] = useState<ReportKey>(initialReport);
  const [from, setFrom] = useState(initialDates.from);
  const [to, setTo] = useState(initialDates.to);
  const [topN, setTopN] = useState("10");
  const [employee, setEmployee] = useState("");
  const [employees, setEmployees] = useState<any[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [summary, setSummary] = useState<TopCustomerSummary | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [auditView, setAuditView] = useState(false);
  const [auditRows, setAuditRows] = useState<Audit[]>([]);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditAction, setAuditAction] = useState("");
  const [auditEntity, setAuditEntity] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const report = reports.find((r) => r.key === selected)!;
  const allowed = role !== "User" || grantedRights.includes(report.right);
  const invalid = report.filters === "top" && (!from || !to || from > to || !Number.isInteger(Number(topN)) || Number(topN) < 1 || Number(topN) > 100);

  function applyDatePreset(preset: "month" | "last30" | "ytd") {
    const now = new Date();
    const today = formatLocalIso(now);
    if (preset === "month") {
      setFrom(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
      setTo(today);
    } else if (preset === "last30") {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      setFrom(formatLocalIso(start));
      setTo(today);
    } else {
      setFrom(`${now.getFullYear()}-01-01`);
      setTo(today);
    }
    setHasRun(false);
    setSummary(null);
  }

  async function runReport() {
    if (!allowed || invalid) return;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (report.filters === "top") {
        params.set("from", from);
        params.set("to", to);
        params.set("topN", topN);
      }
      if (report.filters === "employee") params.set("employee", employee);
      const res = await fetch(`/api/reports/${selected}?${params}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw Error(data.error ?? "Could not load report.");
      setRows(toRows(selected, data.rows ?? []));
      setSummary(selected === "top-customers" && data.summary ? data.summary : null);
      setHasRun(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load report.");
      setRows([]);
      setSummary(null);
    } finally {
      setBusy(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (report.filters === "none") void Promise.resolve().then(runReport); else { void Promise.resolve().then(() => { setHasRun(false); setRows([]); setSummary(null); }); } }, [selected]);
  useEffect(() => { if (selected !== "job-history") return; void fetch("/api/reports/job-history", { cache: "no-store" }).then((r) => r.json()).then((b) => { const list = b.employees ?? []; setEmployees(list); setEmployee(list[0]?.employee_code ?? ""); }); }, [selected]);
  useEffect(() => { if (!auditView || role !== "Superadmin") return; const params = new URLSearchParams({ q: auditQuery, action: auditAction, entity: auditEntity, from: auditFrom, to: auditTo }); void fetch(`/api/admin/audit?${params}`, { cache: "no-store" }).then(async (r) => { const b = await r.json(); if (!r.ok) throw Error(b.error); setAuditRows(b.rows ?? []); }).catch((e) => setError(e instanceof Error ? e.message : "Could not load audit log.")); }, [auditView, role, auditQuery, auditAction, auditEntity, auditFrom, auditTo]);

  return (
    <main className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-cyan-400">Insights / Reporting</p>
          <h1 className="mt-2 text-3xl font-bold text-white">{auditView ? "Audit log" : "Reports"}</h1>
          <p className="mt-1 text-sm text-slate-400">{auditView ? "Review recorded account and business changes." : "Run live business reports and print or save the results as PDF."}</p>
        </div>
        {role === "Superadmin" && (
          <button className="h-10 rounded-lg border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-slate-100 transition hover:border-cyan-400/40 hover:bg-white/[0.1]" onClick={() => { setAuditView(!auditView); setError(""); }}>
            {auditView ? "Back to reports" : "View audit log"}
          </button>
        )}
      </header>
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {!auditView ? (
        <>
          <section className="rounded-xl border bg-white p-5 print:hidden">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-semibold">Report
                <select className={`${input} mt-2`} value={selected} onChange={(e) => setSelected(e.target.value as ReportKey)}>
                  {reports.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name}{role === "User" && !grantedRights.includes(r.right) ? " · Access not granted" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col justify-end rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Report question</span>
                <p className="mt-0.5 text-sm font-medium text-slate-700">{report.question}</p>
              </div>
              {report.filters === "top" ? (
                <>
                  <label className="text-xs font-semibold">From date
                    <input className={`${input} mt-2`} type="date" value={from} onChange={(e) => { setFrom(e.target.value); setHasRun(false); setSummary(null); }} />
                  </label>
                  <label className="text-xs font-semibold">To date
                    <input className={`${input} mt-2`} type="date" value={to} onChange={(e) => { setTo(e.target.value); setHasRun(false); setSummary(null); }} />
                  </label>
                  <label className="text-xs font-semibold">Top N
                    <input className={`${input} mt-2`} type="number" min="1" max="100" value={topN} onChange={(e) => { setTopN(e.target.value); setHasRun(false); setSummary(null); }} />
                  </label>
                  <div className="flex flex-wrap items-end gap-2">
                    <button type="button" onClick={() => applyDatePreset("month")} className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">This month</button>
                    <button type="button" onClick={() => applyDatePreset("last30")} className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Last 30 days</button>
                    <button type="button" onClick={() => applyDatePreset("ytd")} className="h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Year to date</button>
                  </div>
                </>
              ) : report.filters === "employee" ? (
                <label className="text-xs font-semibold">Employee
                  <select className={`${input} mt-2`} value={employee} onChange={(e) => { setEmployee(e.target.value); setHasRun(false); }}>
                    {employees.map((e) => <option key={e.employee_code} value={e.employee_code}>{e.full_name} · {e.employee_code}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
            {report.filters !== "none" && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button disabled={!allowed || invalid || busy} onClick={() => void runReport()} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">
                  {busy ? "Loading…" : "Run report"}
                </button>
                {report.filters === "top" && (
                  <button type="button" onClick={() => { const defaults = getDefaultDateRange(); setFrom(defaults.from); setTo(defaults.to); setTopN("10"); setHasRun(false); setSummary(null); }} className="h-10 rounded-lg border border-slate-200 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    Reset
                  </button>
                )}
                {invalid && <span className="text-xs text-rose-700">Use a valid date range and Top N from 1 to 100.</span>}
                {!allowed && <span className="text-xs text-amber-800">An administrator must grant this report right.</span>}
              </div>
            )}
          </section>

          <section className="report-print-area overflow-hidden rounded-xl border bg-white">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <div className="flex items-center gap-3.5">
                <KkgLogoMark size="sm" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-sky-700">KKG · Report</p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">{report.name}</h2>
                  <p className="text-xs text-slate-500">
                    {report.filters === "top" ? `${from} through ${to} · Top ${topN}` : report.filters === "employee" ? employee : "Current records"}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 print:hidden">
                <button disabled={!hasRun || !allowed} onClick={() => window.print()} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Print</button>
                <button disabled={!hasRun || !allowed} onClick={() => window.print()} className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-40">Save as PDF</button>
              </div>
            </header>

            {selected === "top-customers" && hasRun && allowed && summary && (
              <div className="grid gap-3 border-b border-white/10 bg-white/[0.02] px-5 py-4 sm:grid-cols-3">
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3.5">
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 to-sky-500" />
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">Ranked customers</p>
                  <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-white">{summary.customerCount}</p>
                </div>
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3.5">
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-400 to-teal-500" />
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">Combined sales</p>
                  <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-emerald-300">{money(summary.totalSales)}</p>
                </div>
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0b1120] px-4 py-3.5">
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-400 to-violet-500" />
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">Transactions</p>
                  <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-white">{summary.totalTransactions}</p>
                </div>
              </div>
            )}

            {!allowed ? (
              <p className="p-10 text-center text-sm text-amber-800">You do not have access to this report.</p>
            ) : !hasRun ? (
              <p className="p-10 text-center text-sm text-slate-500">Run the report to load current data.</p>
            ) : rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50">
                      {report.columns.map((c) => <th key={c} className="px-5 py-3 font-semibold text-slate-600">{c}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-t">
                        {r.map((v, j) => <td key={j} className="px-5 py-3">{v}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-10 text-center text-sm text-slate-500">No records matched those filters.</p>
            )}
            <footer className="border-t bg-slate-50 px-5 py-3 text-xs text-slate-500">
              {rows.length} rows · Generated {new Date().toLocaleString()}
            </footer>
          </section>
          <p className="text-xs text-slate-500 print:hidden">Save as PDF opens your browser print dialog. Choose “Save as PDF”.</p>
        </>
      ) : (
        <section className="overflow-hidden rounded-xl border bg-white">
          <div className="grid gap-3 border-b bg-slate-50 p-5 md:grid-cols-3">
            <input className={input} placeholder="Search actor, record, details" value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} />
            <select className={input} value={auditAction} onChange={(e) => setAuditAction(e.target.value)}><option value="">All actions</option>{[...new Set(auditRows.map((r) => r.action))].map((v) => <option key={v}>{v}</option>)}</select>
            <select className={input} value={auditEntity} onChange={(e) => setAuditEntity(e.target.value)}><option value="">All entities</option>{[...new Set(auditRows.map((r) => r.entity))].map((v) => <option key={v}>{v}</option>)}</select>
            <input className={input} type="date" value={auditFrom} onChange={(e) => setAuditFrom(e.target.value)} />
            <input className={input} type="date" value={auditTo} onChange={(e) => setAuditTo(e.target.value)} />
            <button type="button" onClick={() => { setAuditQuery(""); setAuditAction(""); setAuditEntity(""); setAuditFrom(""); setAuditTo(""); setError(""); }} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">Clear filters</button>
          </div>
          {auditRows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">{["Time", "User", "Action", "Entity", "Record ID", "Details"].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr>
                </thead>
                <tbody>
                  {auditRows.map((r, i) => {
                    const rowKey = r.eventId ?? `${r.id}-${i}`;
                    return (
                      <tr key={rowKey} className="border-t">
                        <td className="px-4 py-3">{r.time}</td>
                        <td className="px-4 py-3">{r.user}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${r.action === "DELETE" ? "bg-rose-500/15 text-rose-300" : r.action === "ADD" ? "bg-emerald-500/15 text-emerald-300" : "bg-cyan-500/15 text-cyan-300"}`}>
                            {r.action}
                          </span>
                        </td>
                        <td className="px-4 py-3">{r.entity}</td>
                        <td className="px-4 py-3">{r.id}</td>
                        <td className="max-w-md px-4 py-3">
                          <button className="text-left" aria-expanded={expanded === rowKey} onClick={() => setExpanded(expanded === rowKey ? null : rowKey)}>
                            {expanded === rowKey ? r.details : `${r.details.slice(0, 60)}${r.details.length > 60 ? "…" : ""}`}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-10 text-center text-sm text-slate-500">No audit events match these filters.</p>
          )}
          <footer className="border-t bg-slate-50 px-5 py-3 text-xs text-slate-500">{auditRows.length} events · Newest first · Superadmin only</footer>
        </section>
      )}
    </main>
  );
}
