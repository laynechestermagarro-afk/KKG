"use client";

import { useMemo, useState } from "react";

type Role = "Superadmin" | "Admin" | "User";
type ReportKey = "top-customers" | "product-master" | "top-products" | "active-employees" | "all-employees" | "job-history" | "top-sales";

type ReportDefinition = {
  key: ReportKey;
  name: string;
  question: string;
  columns: string[];
  rows: string[][];
  filters: "top" | "employee" | "none";
};

const reports: ReportDefinition[] = [
  { key: "top-customers", name: "Top Customers", question: "Who buys the most?", filters: "top", columns: ["Rank", "Customer", "Sales", "Transactions"], rows: [["1", "Acme Corporation", "$510.00", "3"], ["2", "Globex Industries", "$234.50", "1"], ["3", "Soylent LLC", "$140.00", "1"]] },
  { key: "product-master", name: "Product Master List", question: "What do we sell and at what current price?", filters: "none", columns: ["Product code", "Description", "Unit", "Current price"], rows: [["P-001", "Industrial Widget A", "pcs", "$13.75"], ["P-002", "Steel Bracket Heavy", "pcs", "$48.50"], ["P-003", "Lubricant 01 SL", "can", "$28.00"], ["P-004", "Copper Wire 2.5mm", "meter", "—"]] },
  { key: "top-products", name: "Top Products", question: "Which products earn the most?", filters: "top", columns: ["Rank", "Product", "Quantity sold", "Sales amount"], rows: [["1", "Industrial Widget A", "10", "$412.50"], ["2", "Steel Bracket Heavy", "5", "$235.00"], ["3", "Lubricant 01 SL", "5", "$140.00"], ["4", "Copper Wire 2.5mm", "2", "$97.00"]] },
  { key: "active-employees", name: "Active Employees", question: "Who currently works here?", filters: "none", columns: ["Employee no.", "Employee", "Hire date", "Department", "Job title"], rows: [["E-001", "Juan Reyes", "Apr 19, 2021", "Engineering", "Software Engineer"], ["E-002", "Maria Santos", "Aug 1, 2022", "Sales", "Sales Executive"], ["E-003", "Lea Cruz", "Feb 13, 2023", "Finance", "Accountant"]] },
  { key: "all-employees", name: "All Employees", question: "Everyone, including separated employees", filters: "none", columns: ["Employee no.", "Employee", "Hire date", "Separation date", "Employment"], rows: [["E-001", "Juan Reyes", "Apr 19, 2021", "—", "Active"], ["E-002", "Maria Santos", "Aug 1, 2022", "—", "Active"], ["E-003", "Lea Cruz", "Feb 13, 2023", "—", "Active"], ["E-004", "García", "Jun 15, 2020", "Dec 31, 2025", "Separated"]] },
  { key: "job-history", name: "Employee Job History", question: "How did one employee’s job and salary change?", filters: "employee", columns: ["Effective date", "Job title", "Department", "Salary"], rows: [["Apr 19, 2021", "Junior Developer", "Engineering", "$52,000"], ["Feb 1, 2023", "Software Engineer", "Engineering", "$72,000"], ["Jan 1, 2025", "Software Engineer", "Engineering", "$84,000"]] },
  { key: "top-sales", name: "Top Sales", question: "Which individual sales are the biggest?", filters: "top", columns: ["Rank", "Transaction", "Sale date", "Customer", "Total"], rows: [["1", "T-002", "Oct 2, 2026", "Globex Industries", "$510.00"], ["2", "T-001", "Oct 1, 2026", "Acme Corporation", "$234.50"], ["3", "T-003", "Oct 3, 2026", "Soylent LLC", "$140.00"]] },
];

const sampleAuditRows = [
  { date: "2026-12-08", time: "Dec 8, 2026 · 10:42 AM", user: "lisa@hope.local", action: "UPDATE", entity: "user_permission", id: "alex@hope.local", details: "right_code: REPORT_TOP_CUSTOMERS · granted: true" },
  { date: "2026-12-08", time: "Dec 8, 2026 · 10:18 AM", user: "admin@hope.local", action: "INSERT", entity: "sales", id: "T-004", details: "customer: C-001 · total: $128.00" },
  { date: "2026-12-07", time: "Dec 7, 2026 · 4:05 PM", user: "alex@hope.local", action: "UPDATE", entity: "customer", id: "C-002", details: "status: Active · payment terms: Net 45" },
  { date: "2026-12-07", time: "Dec 7, 2026 · 2:31 PM", user: "lisa@hope.local", action: "UPDATE", entity: "app_user", id: "maya@hope.local", details: "status: Active · approval completed" },
  { date: "2026-12-06", time: "Dec 6, 2026 · 9:12 AM", user: "system", action: "INSERT", entity: "product", id: "P-004", details: "Copper Wire 2.5mm · unit: meter" },
];

const inputClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70";

const reportRightByKey: Record<ReportKey, string> = {
  "top-customers": "view_top_customers",
  "product-master": "view_product_master_list",
  "top-products": "view_top_products",
  "active-employees": "view_active_employees",
  "all-employees": "view_all_employees",
  "job-history": "view_employee_job_history",
  "top-sales": "view_top_sales",
};

export function ReportCenter({ role, grantedRights = [] }: { role: Role; grantedRights?: string[] }) {
  const [view, setView] = useState<"reports" | "audit">("reports");
  const [selectedKey, setSelectedKey] = useState<ReportKey>("top-customers");
  const [fromDate, setFromDate] = useState("2026-10-01");
  const [toDate, setToDate] = useState("2026-10-31");
  const [topN, setTopN] = useState("10");
  const [employee, setEmployee] = useState("E-001");
  const [hasRun, setHasRun] = useState(true);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditAction, setAuditAction] = useState("All actions");
  const [auditEntity, setAuditEntity] = useState("All entities");
  const [auditUser, setAuditUser] = useState("All users");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [expandedAudit, setExpandedAudit] = useState<string | null>(null);

  const selectedReport = reports.find((report) => report.key === selectedKey) ?? reports[0];
  const grantedReports = role === "User"
    ? reports.filter((report) => grantedRights.includes(reportRightByKey[report.key])).map((report) => report.name)
    : reports.map((report) => report.name);
  const canOpenReport = grantedReports.includes(selectedReport.name);
  const invalidTopFilters = selectedReport.filters === "top" && (!fromDate || !toDate || fromDate > toDate || !Number.isInteger(Number(topN)) || Number(topN) < 1 || Number(topN) > 100);
  const invalidAuditRange = Boolean(auditFrom && auditTo && auditFrom > auditTo);
  const reportRows = selectedReport.filters === "top"
    ? selectedReport.rows.slice(0, Math.max(1, Math.min(100, Number(topN) || 10)))
    : selectedReport.key === "job-history" && employee === "E-002"
      ? [["Aug 1, 2022", "Sales Executive", "Sales", "$62,000"], ["Jan 1, 2024", "Sales Executive", "Sales", "$68,000"]]
      : selectedReport.key === "job-history" && employee === "E-003"
        ? [["Feb 13, 2023", "Accountant", "Finance", "$70,000"]]
        : selectedReport.rows;
  const visibleAuditRows = useMemo(() => sampleAuditRows.filter((row) => {
    const queryMatch = `${row.user} ${row.action} ${row.entity} ${row.id} ${row.details}`.toLowerCase().includes(auditQuery.trim().toLowerCase());
    return !invalidAuditRange && queryMatch && (auditAction === "All actions" || row.action === auditAction) && (auditEntity === "All entities" || row.entity === auditEntity) && (auditUser === "All users" || row.user === auditUser) && (!auditFrom || row.date >= auditFrom) && (!auditTo || row.date <= auditTo);
  }), [auditAction, auditEntity, auditFrom, auditQuery, auditTo, auditUser, invalidAuditRange]);

  function printReport() {
    window.print();
  }

  function clearAuditFilters() {
    setAuditQuery(""); setAuditAction("All actions"); setAuditEntity("All entities"); setAuditUser("All users"); setAuditFrom(""); setAuditTo("");
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-8">
      <header className="flex flex-col gap-5 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563eb]"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19V5m0 14h17M8 15l3-4 3 2 5-7"/></svg></span><span>Insights</span><span className="text-slate-300">/</span><span>Reporting</span></div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Reports</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">Explore business performance and workforce records. Run a report, then print or save a clean PDF.</p>
        </div>
        {role === "Superadmin" && <button type="button" onClick={() => setView(view === "reports" ? "audit" : "reports")} className="inline-flex h-11 items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><svg aria-hidden="true" className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 8v4l2.5 2.5M20 12a8 8 0 1 1-2.34-5.66L20 8"/></svg>{view === "reports" ? "View audit log" : "Back to reports"}</button>}
      </header>

      {view === "audit" && role === "Superadmin" ? (
        <AuditViewer query={auditQuery} setQuery={setAuditQuery} action={auditAction} setAction={setAuditAction} entity={auditEntity} setEntity={setAuditEntity} user={auditUser} setUser={setAuditUser} fromDate={auditFrom} setFromDate={setAuditFrom} toDate={auditTo} setToDate={setAuditTo} invalidRange={invalidAuditRange} rows={visibleAuditRows} clearFilters={clearAuditFilters} expanded={expandedAudit} setExpanded={setExpandedAudit}/>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)] sm:p-6 print:hidden">
            <div className="grid gap-5 lg:grid-cols-[minmax(280px,1.1fr)_minmax(0,1.5fr)] lg:items-end">
              <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Choose a report</span><select aria-label="Choose a report" value={selectedKey} onChange={(event) => { const nextKey = event.target.value as ReportKey; setSelectedKey(nextKey); setHasRun(reports.find((report) => report.key === nextKey)?.filters === "none"); }} className={inputClass}>{reports.map((report) => <option key={report.key} value={report.key}>{report.name}{!grantedReports.includes(report.name) ? " · Access not granted" : ""}</option>)}</select></label>
              <div className="rounded-xl bg-slate-50 px-4 py-3.5"><p className="text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">Report purpose</p><p className="mt-1 text-sm leading-5 text-slate-700">{selectedReport.question}</p></div>
            </div>
            {selectedReport.filters !== "none" && <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_.75fr_auto] lg:items-end">
              {selectedReport.filters === "top" && <>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">From date</span><input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setHasRun(false); }} className={inputClass}/></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">To date</span><input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setHasRun(false); }} className={inputClass}/></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Show top</span><div className="relative"><input type="number" min="1" max="100" step="1" value={topN} onChange={(event) => { setTopN(event.target.value); setHasRun(false); }} className={`${inputClass} pr-12`}/><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">rows</span></div></label>
              </>}
              {selectedReport.filters === "employee" && <label className="block sm:col-span-2"><span className="mb-2 block text-xs font-semibold text-slate-700">Employee</span><select value={employee} onChange={(event) => { setEmployee(event.target.value); setHasRun(false); }} className={inputClass}><option value="E-001">Juan Reyes · E-001</option><option value="E-002">Maria Santos · E-002</option><option value="E-003">Lea Cruz · E-003</option></select></label>}
              <div className="flex gap-2 sm:col-span-2 lg:col-span-1"><button type="button" onClick={() => setHasRun(true)} disabled={!canOpenReport || invalidTopFilters} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-4 text-sm font-semibold text-white shadow-sm shadow-blue-900/10 transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-45"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>Run report</button><button type="button" onClick={() => { setFromDate("2026-10-01"); setToDate("2026-10-31"); setTopN("10"); setEmployee("E-001"); setHasRun(false); }} className="h-11 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">Reset</button></div>
            </div>}
            {invalidTopFilters && <p role="alert" className="mt-3 text-xs font-medium text-rose-700">Choose a valid date range and a whole-number Top N from 1 to 100.</p>}
          </section>

          {!canOpenReport ? <section role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-7 text-center shadow-sm"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-xl text-amber-800">⌑</span><h2 className="mt-4 text-base font-bold text-amber-950">You don’t have access to this report</h2><p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-amber-900/75">Ask an administrator to grant the “{selectedReport.name}” report right. Report results are hidden until access is granted.</p></section> : (
            <section className="report-print-area overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,.045)]">
              <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/></svg></span><p className="text-xs font-semibold text-slate-500">Hope, Inc. <span className="mx-1.5 text-slate-300">/</span> Report</p></div><h2 className="mt-3 text-xl font-bold tracking-tight text-slate-950">{selectedReport.name}</h2><p className="mt-1.5 text-xs text-slate-500">{selectedReport.filters === "top" ? `${fromDate || "—"} to ${toDate || "—"} · Top ${topN || "—"}` : selectedReport.filters === "employee" ? `${employee === "E-001" ? "Juan Reyes" : employee === "E-002" ? "Maria Santos" : "Lea Cruz"} · ${employee}` : "Active records"}</p></div>
                <div className="flex gap-2 print:hidden"><button type="button" disabled={!hasRun} onClick={printReport} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/></svg>Print</button><button type="button" disabled={!hasRun} onClick={printReport} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563eb] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1d4ed8] disabled:opacity-40"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v4h14v-4"/></svg>Save as PDF</button></div>
              </div>
              {!hasRun ? <div className="px-5 py-16 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">↻</span><p className="mt-4 text-sm font-semibold text-slate-800">Filters changed</p><p className="mt-1 text-xs text-slate-500">Run the report to refresh results with the selected inputs.</p></div> : reportRows.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr className="h-11 bg-slate-50/80 text-[11px] uppercase tracking-[.07em] text-slate-500">{selectedReport.columns.map((column) => <th key={column} className="px-5 font-semibold first:pl-6 last:pr-6">{column}</th>)}</tr></thead><tbody>{reportRows.map((row, index) => <tr key={`${row[0]}-${index}`} className="h-14 border-t border-slate-100 text-sm transition-colors hover:bg-slate-50/70">{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`} className={`px-5 first:pl-6 last:pr-6 ${cellIndex === 0 ? "font-semibold text-slate-500" : "text-slate-700"}`}>{cell}</td>)}</tr>)}</tbody></table></div><footer className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span className="font-medium">{reportRows.length} {reportRows.length === 1 ? "row" : "rows"}</span><span>Generated {new Date().toLocaleString()}</span></footer></> : <div className="px-5 py-16 text-center"><p className="text-sm font-semibold text-slate-800">No results for these filters</p><p className="mt-1.5 text-xs text-slate-500">Change the dates or Top N value and run the report again.</p></div>}
              <p className="flex items-start gap-2.5 border-t border-blue-100 bg-blue-50/60 px-6 py-3 text-xs leading-5 text-blue-900/75 print:hidden"><span className="mt-0.5 text-blue-600">ⓘ</span><span><strong className="font-semibold">Preview data.</strong> Connect the report query to live records before production.</span></p>
            </section>
          )}
          <p className="flex items-center gap-2 text-xs text-slate-500 print:hidden"><svg aria-hidden="true" className="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>Save as PDF opens your browser’s print dialog. Choose “Save as PDF” as the destination.</p>
        </>
      )}
    </div>
  );
}

function AuditViewer({ query, setQuery, action, setAction, entity, setEntity, user, setUser, fromDate, setFromDate, toDate, setToDate, invalidRange, rows, clearFilters, expanded, setExpanded }: {
  query: string; setQuery: (value: string) => void; action: string; setAction: (value: string) => void; entity: string; setEntity: (value: string) => void; user: string; setUser: (value: string) => void; fromDate: string; setFromDate: (value: string) => void; toDate: string; setToDate: (value: string) => void; invalidRange: boolean; rows: typeof sampleAuditRows; clearFilters: () => void; expanded: string | null; setExpanded: (value: string | null) => void;
}) {
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,.045)]">
    <header className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 8v4l3 2M20 12a8 8 0 1 1-2.34-5.66L20 8"/></svg></span><span className="text-xs font-semibold text-violet-700">Restricted activity</span></div><h2 className="mt-3 text-xl font-bold tracking-tight text-slate-950">Audit log</h2><p className="mt-1.5 text-sm text-slate-500">Review account and record changes with actor, action, and timestamp.</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-100 bg-violet-50/70 px-3 py-1.5 text-xs font-semibold text-violet-800"><span className="h-1.5 w-1.5 rounded-full bg-violet-500"/>Superadmin only</span></header>
    <div className="grid gap-4 border-b border-slate-100 bg-slate-50/60 p-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
      <label className="block xl:col-span-2"><span className="mb-2 block text-xs font-semibold text-slate-700">Search</span><div className="relative"><svg aria-hidden="true" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="User, record ID, details" className={`${inputClass} pl-10`}/></div></label>
      <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">User</span><select value={user} onChange={(event) => setUser(event.target.value)} className={inputClass}><option>All users</option>{[...new Set(sampleAuditRows.map((row) => row.user))].map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Action</span><select value={action} onChange={(event) => setAction(event.target.value)} className={inputClass}><option>All actions</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option></select></label>
      <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Entity</span><select value={entity} onChange={(event) => setEntity(event.target.value)} className={inputClass}><option>All entities</option>{[...new Set(sampleAuditRows.map((row) => row.entity))].map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">From date</span><input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className={inputClass}/></label>
      <div className="flex items-end gap-2"><label className="block min-w-0 flex-1"><span className="mb-2 block text-xs font-semibold text-slate-700">To date</span><input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={inputClass}/></label><button type="button" onClick={clearFilters} className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50">Clear</button></div>
    </div>
    {invalidRange && <p role="alert" className="border-b border-rose-100 bg-rose-50 px-6 py-3 text-xs font-medium text-rose-700">The end date must be the same as or later than the start date.</p>}
    {rows.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead><tr className="h-12 bg-white text-[11px] uppercase tracking-[.07em] text-slate-500"><th className="px-5 pl-6 font-semibold">Time</th><th className="px-4 font-semibold">User</th><th className="px-4 font-semibold">Action</th><th className="px-4 font-semibold">Entity</th><th className="px-4 font-semibold">Record ID</th><th className="px-5 font-semibold">Details</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.time}-${row.id}`} className="border-t border-slate-100 text-sm transition-colors hover:bg-slate-50/70"><td className="whitespace-nowrap px-5 py-4 pl-6 text-xs text-slate-500">{row.time}</td><td className="px-4 py-4 font-medium text-slate-700">{row.user}</td><td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${row.action === "INSERT" ? "bg-emerald-50 text-emerald-700" : row.action === "DELETE" ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}>{row.action}</span></td><td className="px-4 py-4 font-mono text-xs text-slate-600">{row.entity}</td><td className="px-4 py-4 font-semibold text-slate-700">{row.id}</td><td className="max-w-[340px] px-5 py-4"><button type="button" aria-expanded={expanded === row.id} onClick={() => setExpanded(expanded === row.id ? null : row.id)} className="group flex w-full items-center gap-2 text-left text-xs leading-5 text-slate-600 hover:text-blue-700"><span className="min-w-0 flex-1">{expanded === row.id ? row.details : `${row.details.slice(0, 48)}${row.details.length > 48 ? "…" : ""}`}</span><span aria-hidden="true" className="shrink-0 text-slate-400 transition group-hover:text-blue-600">{expanded === row.id ? "⌃" : "⌄"}</span></button></td></tr>)}</tbody></table></div><footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-4 text-xs text-slate-500"><span className="font-medium">{rows.length} events</span><span>Newest first</span></footer></> : <div className="px-5 py-16 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">⌕</span><p className="mt-4 text-sm font-semibold text-slate-800">{invalidRange ? "Choose a valid date range" : "No audit events match these filters"}</p><p className="mt-1 text-xs text-slate-500">{invalidRange ? "Enter an end date on or after the start date." : "Clear a filter or try another search."}</p><button type="button" onClick={clearFilters} className="mt-4 h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Clear filters</button></div>}
    <p className="flex items-start gap-2.5 border-t border-amber-100 bg-amber-50/60 px-6 py-3 text-xs leading-5 text-amber-900/75"><span className="mt-0.5 text-amber-700">ⓘ</span><span><strong className="font-semibold">Preview events.</strong> Audit records are read-only and should load from the protected audit log.</span></p>
  </section>;
}
