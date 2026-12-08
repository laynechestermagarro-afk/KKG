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

const inputClass = "h-10 w-full rounded-[9px] border border-slate-200 bg-white px-3 text-[12px] text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

export function ReportCenter({ role }: { role: Role }) {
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
  const grantedReports = role === "User" ? ["Top Customers", "Product Master List"] : reports.map((report) => report.name);
  const canOpenReport = grantedReports.includes(selectedReport.name);
  const invalidTopFilters = selectedReport.filters === "top" && (!fromDate || !toDate || fromDate > toDate || !Number.isInteger(Number(topN)) || Number(topN) < 1 || Number(topN) > 100);
  const reportRows = selectedReport.filters === "top"
    ? selectedReport.rows.slice(0, Math.max(1, Math.min(100, Number(topN) || 10)))
    : selectedReport.key === "job-history" && employee === "E-002"
      ? [["Aug 1, 2022", "Sales Executive", "Sales", "$62,000"], ["Jan 1, 2024", "Sales Executive", "Sales", "$68,000"]]
      : selectedReport.key === "job-history" && employee === "E-003"
        ? [["Feb 13, 2023", "Accountant", "Finance", "$70,000"]]
        : selectedReport.rows;
  const visibleAuditRows = useMemo(() => sampleAuditRows.filter((row) => {
    const queryMatch = `${row.user} ${row.action} ${row.entity} ${row.id} ${row.details}`.toLowerCase().includes(auditQuery.trim().toLowerCase());
    return queryMatch && (auditAction === "All actions" || row.action === auditAction) && (auditEntity === "All entities" || row.entity === auditEntity) && (auditUser === "All users" || row.user === auditUser) && (!auditFrom || row.date >= auditFrom) && (!auditTo || row.date <= auditTo);
  }), [auditAction, auditEntity, auditFrom, auditQuery, auditTo, auditUser]);

  function printReport() {
    window.print();
  }

  function clearAuditFilters() {
    setAuditQuery(""); setAuditAction("All actions"); setAuditEntity("All entities"); setAuditUser("All users"); setAuditFrom(""); setAuditTo("");
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Insights / reporting</p>
          <h1 className="mt-2 text-[26px] font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="mt-1 text-[12px] text-slate-500">Build a report from Hope, Inc. records and print or save a PDF copy.</p>
        </div>
        {role === "Superadmin" && <button type="button" onClick={() => setView(view === "reports" ? "audit" : "reports")} className="inline-flex h-10 items-center justify-center gap-2 rounded-[9px] border border-slate-200 bg-white px-3.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><span aria-hidden="true">◷</span>{view === "reports" ? "Open audit log" : "Back to reports"}</button>}
      </header>

      {view === "audit" && role === "Superadmin" ? (
        <AuditViewer query={auditQuery} setQuery={setAuditQuery} action={auditAction} setAction={setAuditAction} entity={auditEntity} setEntity={setAuditEntity} user={auditUser} setUser={setAuditUser} fromDate={auditFrom} setFromDate={setAuditFrom} toDate={auditTo} setToDate={setAuditTo} rows={visibleAuditRows} clearFilters={clearAuditFilters} expanded={expandedAudit} setExpanded={setExpandedAudit}/>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,.035)] sm:p-5 print:hidden">
            <div className="grid gap-4 lg:grid-cols-[minmax(250px,1.3fr)_minmax(0,2fr)] lg:items-end">
              <label className="block"><span className="mb-1.5 block text-[10px] font-bold text-slate-600">Choose a report</span><select aria-label="Choose a report" value={selectedKey} onChange={(event) => { const nextKey = event.target.value as ReportKey; setSelectedKey(nextKey); setHasRun(reports.find((report) => report.key === nextKey)?.filters === "none"); }} className={inputClass}>{reports.map((report) => <option key={report.key} value={report.key}>{report.name}{!grantedReports.includes(report.name) ? " · Access not granted" : ""}</option>)}</select></label>
              <p className="pb-2 text-[11px] leading-5 text-slate-500">{selectedReport.question}</p>
            </div>
            {selectedReport.filters !== "none" && <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_.8fr_auto] lg:items-end">
              {selectedReport.filters === "top" && <>
                <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-600">From date</span><input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setHasRun(false); }} className={inputClass}/></label>
                <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-600">To date</span><input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setHasRun(false); }} className={inputClass}/></label>
                <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-slate-600">Top N</span><input type="number" min="1" max="100" step="1" value={topN} onChange={(event) => { setTopN(event.target.value); setHasRun(false); }} className={inputClass}/></label>
              </>}
              {selectedReport.filters === "employee" && <label className="block sm:col-span-2"><span className="mb-1.5 block text-[10px] font-semibold text-slate-600">Employee</span><select value={employee} onChange={(event) => { setEmployee(event.target.value); setHasRun(false); }} className={inputClass}><option value="E-001">Juan Reyes · E-001</option><option value="E-002">Maria Santos · E-002</option><option value="E-003">Lea Cruz · E-003</option></select></label>}
              <div className="flex gap-2 sm:col-span-2 lg:col-span-1"><button type="button" onClick={() => setHasRun(true)} disabled={!canOpenReport || invalidTopFilters} className="h-10 flex-1 rounded-[9px] bg-[#2563eb] px-4 text-[11px] font-bold text-white shadow-[0_5px_12px_rgba(37,99,235,.15)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-45">Run report</button><button type="button" onClick={() => { setFromDate("2026-10-01"); setToDate("2026-10-31"); setTopN("10"); setEmployee("E-001"); setHasRun(false); }} className="h-10 rounded-[9px] border border-slate-200 px-3 text-[10px] font-bold text-slate-600 hover:bg-slate-50">Reset</button></div>
            </div>}
            {invalidTopFilters && <p role="alert" className="mt-3 text-[10px] font-medium text-rose-700">Choose a valid date range and a whole-number Top N from 1 to 100.</p>}
          </section>

          {!canOpenReport ? <section role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-lg text-amber-800">⌑</span><h2 className="mt-3 text-[14px] font-bold text-amber-950">You don’t have access to this report</h2><p className="mx-auto mt-1 max-w-md text-[11px] leading-5 text-amber-900/75">Ask an administrator to grant the “{selectedReport.name}” report right. Report results are hidden until access is granted.</p></section> : (
            <section className="report-print-area overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,.035)]">
              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div><p className="text-[9px] font-bold uppercase tracking-[.14em] text-slate-400">Hope, Inc. · Report</p><h2 className="mt-1 text-[18px] font-bold text-slate-900">{selectedReport.name}</h2><p className="mt-1 text-[10px] text-slate-500">{selectedReport.filters === "top" ? `${fromDate || "—"} to ${toDate || "—"} · Top ${topN || "—"}` : selectedReport.filters === "employee" ? `${employee === "E-001" ? "Juan Reyes" : employee === "E-002" ? "Maria Santos" : "Lea Cruz"} · ${employee}` : "Active records"}</p></div>
                <div className="flex gap-2 print:hidden"><button type="button" disabled={!hasRun} onClick={printReport} className="h-9 rounded-[8px] border border-slate-200 px-3 text-[10px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">Print</button><button type="button" disabled={!hasRun} onClick={printReport} className="h-9 rounded-[8px] bg-[#2563eb] px-3 text-[10px] font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-40">Save as PDF</button></div>
              </div>
              {!hasRun ? <div className="px-5 py-12 text-center"><p className="text-[12px] font-bold text-slate-800">Filters changed</p><p className="mt-1 text-[10px] text-slate-500">Run the report to refresh results with the selected inputs.</p></div> : reportRows.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr className="h-10 bg-slate-50 text-[9px] uppercase tracking-[.08em] text-slate-500">{selectedReport.columns.map((column) => <th key={column} className="px-4 font-bold first:pl-5 last:pr-5">{column}</th>)}</tr></thead><tbody>{reportRows.map((row, index) => <tr key={`${row[0]}-${index}`} className="h-12 border-t border-slate-100 text-[11px]">{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`} className={`px-4 first:pl-5 last:pr-5 ${cellIndex === 0 ? "font-semibold text-slate-600" : "text-slate-700"}`}>{cell}</td>)}</tr>)}</tbody></table></div><footer className="flex flex-col gap-1 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[9px] text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>{reportRows.length} {reportRows.length === 1 ? "row" : "rows"}</span><span>Generated {new Date().toLocaleString()}</span></footer></> : <div className="px-5 py-12 text-center"><p className="text-[12px] font-bold text-slate-800">No results for these filters</p><p className="mt-1 text-[10px] text-slate-500">Change the dates or Top N value and run the report again.</p></div>}
              <p className="border-t border-blue-100 bg-blue-50/50 px-5 py-2.5 text-[9px] text-blue-900/70 print:hidden">Preview data for design review. Connect the report query to live records before production.</p>
            </section>
          )}
          <p className="text-[9px] leading-4 text-slate-400 print:hidden">Tip: “Save as PDF” opens your browser’s print dialog. Choose “Save as PDF” as the destination.</p>
        </>
      )}
    </div>
  );
}

function AuditViewer({ query, setQuery, action, setAction, entity, setEntity, user, setUser, fromDate, setFromDate, toDate, setToDate, rows, clearFilters, expanded, setExpanded }: {
  query: string; setQuery: (value: string) => void; action: string; setAction: (value: string) => void; entity: string; setEntity: (value: string) => void; user: string; setUser: (value: string) => void; fromDate: string; setFromDate: (value: string) => void; toDate: string; setToDate: (value: string) => void; rows: typeof sampleAuditRows; clearFilters: () => void; expanded: string | null; setExpanded: (value: string | null) => void;
}) {
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,.035)]">
    <header className="border-b border-slate-100 px-5 py-4 sm:px-6"><p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Superadmin only</p><h2 className="mt-1 text-[18px] font-bold text-slate-900">Audit log</h2><p className="mt-1 text-[10px] text-slate-500">Review account and record changes with actor, action, and timestamp.</p></header>
    <div className="grid gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-2 lg:grid-cols-7">
      <label className="block lg:col-span-2"><span className="sr-only">Search audit log</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search record ID or details" className={inputClass}/></label>
      <label className="block"><span className="sr-only">Filter by user</span><select value={user} onChange={(event) => setUser(event.target.value)} className={inputClass}><option>All users</option>{[...new Set(sampleAuditRows.map((row) => row.user))].map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="block"><span className="sr-only">Filter by action</span><select value={action} onChange={(event) => setAction(event.target.value)} className={inputClass}><option>All actions</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option></select></label>
      <label className="block"><span className="sr-only">Filter by entity</span><select value={entity} onChange={(event) => setEntity(event.target.value)} className={inputClass}><option>All entities</option>{[...new Set(sampleAuditRows.map((row) => row.entity))].map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="block"><span className="sr-only">From date</span><input type="date" aria-label="From date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className={inputClass}/></label>
      <div className="flex gap-2"><label className="block min-w-0 flex-1"><span className="sr-only">To date</span><input type="date" aria-label="To date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={inputClass}/></label><button type="button" onClick={clearFilters} className="h-10 rounded-[9px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 hover:bg-slate-50">Clear</button></div>
    </div>
    {rows.length ? <><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left"><thead><tr className="h-10 bg-white text-[9px] uppercase tracking-[.08em] text-slate-500"><th className="px-4 pl-5">Time</th><th className="px-3">User</th><th className="px-3">Action</th><th className="px-3">Entity</th><th className="px-3">Record ID</th><th className="px-4">Details</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.time}-${row.id}`} className="border-t border-slate-100 text-[10px] hover:bg-slate-50/60"><td className="whitespace-nowrap px-4 py-3 pl-5 text-slate-500">{row.time}</td><td className="px-3 py-3 font-medium text-slate-700">{row.user}</td><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[8px] font-bold ${row.action === "INSERT" ? "bg-emerald-50 text-emerald-700" : row.action === "DELETE" ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}>{row.action}</span></td><td className="px-3 py-3 font-mono text-[9px] text-slate-600">{row.entity}</td><td className="px-3 py-3 font-semibold text-slate-700">{row.id}</td><td className="max-w-[300px] px-4 py-3"><button type="button" aria-expanded={expanded === row.id} onClick={() => setExpanded(expanded === row.id ? null : row.id)} className="text-left leading-5 text-slate-600 hover:text-blue-700">{expanded === row.id ? row.details : `${row.details.slice(0, 48)}${row.details.length > 48 ? "…" : ""}`}</button></td></tr>)}</tbody></table></div><footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[9px] text-slate-500"><span>{rows.length} events</span><span>Newest first</span></footer></> : <div className="px-5 py-12 text-center"><p className="text-[12px] font-bold text-slate-800">No audit events match these filters</p><p className="mt-1 text-[10px] text-slate-500">Clear a filter or try another search.</p></div>}
    <p className="border-t border-amber-100 bg-amber-50/60 px-5 py-2.5 text-[9px] text-amber-900/75">Preview events for design review. Audit records should be read-only and loaded from the protected audit log.</p>
  </section>;
}
