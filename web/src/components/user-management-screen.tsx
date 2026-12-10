"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ModalDialog } from "@/components/hr-organization-screens";

type Role = "Superadmin" | "Admin" | "User";
type UserStatus = "Pending" | "Active" | "Inactive";
type ManagedUser = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  status: UserStatus;
  blocked: boolean;
  must_set_password: boolean;
  created_at: string;
  status_stamp: string | null;
};
type Filter = "All" | "Active" | "Pending" | "Blocked";
type RightsModule = { name: string; rights: { code: string; label: string }[] };

const rightsModules: RightsModule[] = [
  { name: "Customer", rights: [{ code: "add_customer", label: "Add Customer" }, { code: "edit_customer", label: "Edit Customer" }, { code: "delete_customer", label: "Delete Customer" }] },
  { name: "Product", rights: [{ code: "add_product", label: "Add Product" }, { code: "edit_product", label: "Edit Product" }, { code: "delete_product", label: "Delete Product" }, { code: "add_price", label: "Add Price" }, { code: "edit_price", label: "Edit Price" }, { code: "delete_price", label: "Delete Price" }] },
  { name: "Human Resources", rights: [{ code: "add_job", label: "Add Job" }, { code: "edit_job", label: "Edit Job" }, { code: "delete_job", label: "Delete Job" }, { code: "add_department", label: "Add Department" }, { code: "edit_department", label: "Edit Department" }, { code: "delete_department", label: "Delete Department" }, { code: "add_employee", label: "Add Employee" }, { code: "edit_employee", label: "Edit Employee" }, { code: "delete_employee", label: "Delete Employee" }, { code: "view_job_history", label: "View Job History" }, { code: "add_job_history", label: "Add Job History" }, { code: "edit_job_history", label: "Edit Job History" }, { code: "delete_job_history", label: "Delete Job History" }] },
  { name: "Sales", rights: [{ code: "add_sale", label: "Add Sale" }, { code: "edit_sale", label: "Edit Sale" }, { code: "delete_sale", label: "Delete Sale" }, { code: "view_sale_detail", label: "View Sale Detail" }, { code: "add_sale_detail", label: "Add Sale Detail" }, { code: "edit_sale_detail", label: "Edit Sale Detail" }, { code: "delete_sale_detail", label: "Delete Sale Detail" }] },
  { name: "Reports", rights: [{ code: "view_top_customers", label: "Top Customers" }, { code: "view_product_master_list", label: "Product Master List" }, { code: "view_top_products", label: "Top Products" }, { code: "view_active_employees", label: "Active Employees" }, { code: "view_all_employees", label: "All Employees" }, { code: "view_employee_job_history", label: "Employee Job History" }, { code: "view_top_sales", label: "Top Sales" }] },
];
const allRights = rightsModules.flatMap((module) => module.rights.map((right) => right.code));
const fieldClass = "mt-1.5 h-11 w-full rounded-[9px] border border-white/15 bg-[#080c16] px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/20";

async function readError(response: Response) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : "The request could not be completed. Try again.";
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function accountStatus(user: ManagedUser) {
  if (user.blocked) return "Blocked";
  return user.status;
}

export function UserManagementScreen({ role }: { role: Role }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formUser, setFormUser] = useState<ManagedUser | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [rightsUser, setRightsUser] = useState<ManagedUser | null>(null);
  const [rights, setRights] = useState<string[]>([]);
  const [rightsModule, setRightsModule] = useState(rightsModules[0].name);
  const [triggerElement, setTriggerElement] = useState<HTMLElement | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const body = await response.json();
      setUsers(body.users as ManagedUser[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadUsers); }, [loadUsers]);

  const visibleUsers = useMemo(() => users.filter((user) => {
    if (filter === "Active" && (user.status !== "Active" || user.blocked)) return false;
    if (filter === "Pending" && user.status !== "Pending") return false;
    if (filter === "Blocked" && !user.blocked) return false;
    return `${user.full_name} ${user.email} ${user.role}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [filter, query, users]);

  const counts = useMemo(() => ({
    All: users.length,
    Active: users.filter((user) => user.status === "Active" && !user.blocked).length,
    Pending: users.filter((user) => user.status === "Pending").length,
    Blocked: users.filter((user) => user.blocked).length,
  }), [users]);

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = {
      full_name: String(form.get("full_name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      role: String(form.get("role") ?? "User"),
    };
    try {
      const requestBody = formUser
        ? {
            full_name: payload.full_name,
            ...(role === "Superadmin" && formUser.role !== "Superadmin" && payload.role !== formUser.role
              ? { role: payload.role }
              : {}),
          }
        : payload;
      const response = await fetch(formUser ? `/api/admin/users/${formUser.id}` : "/api/admin/users", {
        method: formUser ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice(formUser ? "User details updated." : "Invitation sent. The new account is pending approval.");
      setShowAdd(false); setFormUser(null);
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this account.");
    } finally { setBusy(false); }
  }

  async function updateUser(user: ManagedUser, patch: Record<string, unknown>, successMessage: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice(successMessage); await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this account.");
    } finally { setBusy(false); }
  }

  async function openRights(user: ManagedUser) {
    setBusy(true); setError(""); setNotice(""); setRightsModule(rightsModules[0].name);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/permissions`, { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const body = await response.json();
      setRights(body.rights as string[]); setRightsUser(user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load permissions.");
    } finally { setBusy(false); }
  }

  async function saveRights() {
    if (!rightsUser) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${rightsUser.id}/permissions`, {
        method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rights }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice("Access rights saved and recorded in the audit log."); setRightsUser(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save permissions.");
    } finally { setBusy(false); }
  }

  const activeModule = rightsModules.find((module) => module.name === rightsModule) ?? rightsModules[0];
  const moduleRightCodes = activeModule.rights.map((item) => item.code);
  const selectedModuleRights = moduleRightCodes.filter((code) => rights.includes(code));

  return <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Administration / access control</p><h1 className="mt-2 text-[26px] font-bold tracking-tight text-slate-900">Users &amp; access</h1><p className="mt-1 text-sm text-slate-500">Manage accounts, approvals, status, and per-action permissions.</p></div>
      <button type="button" onClick={(event) => { setTriggerElement(event.currentTarget); setFormUser(null); setShowAdd(true); }} className="h-11 rounded-xl bg-[#2563eb] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d4ed8]">Add user</button>
    </header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
    {notice && <div role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

    <section aria-label="Account summary" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
      {([
        { label: "Total accounts", value: counts.All, bar: "from-cyan-400 to-sky-500" },
        { label: "Active", value: counts.Active, bar: "from-emerald-400 to-teal-500" },
        { label: "Pending approval", value: counts.Pending, bar: "from-amber-400 to-orange-500" },
        { label: "Blocked", value: counts.Blocked, bar: "from-rose-400 to-pink-500" },
      ]).map((stat) => (
        <article key={stat.label} className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1322] p-4 shadow-sm transition hover:border-cyan-400/35">
          <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${stat.bar} opacity-85`} />
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{stat.label}</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-white">{stat.value}</p>
        </article>
      ))}
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 lg:flex-row lg:items-end lg:justify-between sm:px-6"><div><h2 className="text-base font-bold text-slate-900">Account directory</h2><p className="mt-1 text-sm text-slate-500">Admins see User accounts only. Superadmins can review all roles.</p></div><label className="block w-full lg:max-w-sm"><span className="mb-1.5 block text-xs font-semibold text-slate-700">Search accounts</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, or role" className={fieldClass}/></label></header>
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-5 py-2 sm:px-6" role="group" aria-label="Filter accounts by status">{(["All", "Active", "Pending", "Blocked"] as const).map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-semibold ${filter === value ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}>{value}<span className="rounded-full bg-white px-2 py-0.5 text-[10px]">{counts[value]}</span></button>)}</div>
      {loading ? <div role="status" className="px-6 py-12 text-center text-sm text-slate-500">Loading accounts…</div> : visibleUsers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left"><thead><tr className="h-12 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><th className="px-6">Account</th><th className="px-4">Role</th><th className="px-4">Status</th><th className="px-4">Created</th><th className="px-6 text-right">Actions</th></tr></thead><tbody>{visibleUsers.map((user) => <tr key={user.id} className="border-t border-slate-100 text-sm hover:bg-slate-50/60"><td className="px-6 py-4"><span className="block font-semibold text-slate-800">{user.full_name}</span><span className="mt-0.5 block text-xs text-slate-500">{user.email}</span></td><td className="px-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${user.role === "Admin" ? "bg-indigo-50 text-indigo-700" : user.role === "Superadmin" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-700"}`}>{user.role}</span></td><td className="px-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${user.blocked ? "bg-rose-50 text-rose-700" : user.status === "Pending" ? "bg-amber-50 text-amber-800" : user.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{accountStatus(user)}</span>{user.must_set_password && <span className="ml-2 text-[11px] text-slate-500">Password setup required</span>}</td><td className="px-4 text-xs text-slate-500">{formatDate(user.created_at)}</td><td className="px-6"><div className="flex justify-end gap-2">{role === "Superadmin" && user.status === "Pending" && <button type="button" disabled={busy} onClick={() => void updateUser(user, { approve: true }, "Account approved.")} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">Approve</button>}{(role === "Superadmin" || user.role === "User") && <><button type="button" disabled={busy} onClick={(event) => { setTriggerElement(event.currentTarget); setFormUser(user); setShowAdd(true); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Edit</button><button type="button" disabled={busy} onClick={() => void openRights(user)} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50">Rights</button><button type="button" disabled={busy} onClick={() => void updateUser(user, { blocked: !user.blocked }, user.blocked ? "Account unblocked." : "Account blocked.")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">{user.blocked ? "Unblock" : "Block"}</button></>}</div></td></tr>)}</tbody></table></div> : <div className="px-6 py-14 text-center"><p className="text-sm font-semibold text-slate-800">{users.length ? "No accounts match these filters" : "No accounts yet"}</p><p className="mt-1 text-xs text-slate-500">{users.length ? "Change the search or status filter." : "Add a user to send an invitation."}</p></div>}
      <footer className="border-t border-slate-100 bg-slate-50/50 px-6 py-3 text-xs text-slate-500">Account changes and rights updates are written to the database and audit log.</footer>
    </section>

    {showAdd && <ModalDialog role="dialog" labelledBy="user-form-title" onDismiss={() => { setShowAdd(false); setFormUser(null); }} returnFocusElement={triggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><form onSubmit={submitUser} className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#0d1322] shadow-2xl"><header className="border-b border-white/10 px-6 py-5"><p className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-cyan-400">Account administration</p><h2 id="user-form-title" className="mt-1 text-lg font-bold text-white">{formUser ? "Edit user" : "Invite a user"}</h2><p className="mt-1 text-sm text-slate-400">{formUser ? "Update account details and role." : "An invitation email will let the user set a password. New accounts need Superadmin approval."}</p></header><div className="space-y-4 p-6"><label className="block text-sm font-medium text-slate-200">Full name<input name="full_name" required minLength={2} maxLength={100} defaultValue={formUser?.full_name ?? ""} className={fieldClass}/></label>{!formUser && <label className="block text-sm font-medium text-slate-200">Work email<input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass}/></label>}{role === "Superadmin" && formUser?.role !== "Superadmin" && <label className="block text-sm font-medium text-slate-200">Role<select name="role" defaultValue={formUser?.role ?? "User"} className={fieldClass}><option>User</option><option>Admin</option></select></label>}</div><footer className="flex justify-end gap-2 border-t border-white/10 bg-white/[0.03] px-6 py-4"><button type="button" onClick={() => { setShowAdd(false); setFormUser(null); }} className="h-10 rounded-lg border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-slate-200 hover:bg-white/[0.1]">Cancel</button><button type="submit" disabled={busy} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : formUser ? "Save changes" : "Send invitation"}</button></footer></form></ModalDialog>}

    {rightsUser && <ModalDialog role="dialog" labelledBy="rights-dialog-title" onDismiss={() => setRightsUser(null)} returnFocusElement={triggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"><section className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0d1322] shadow-2xl"><header className="flex items-start justify-between border-b border-white/10 px-6 py-5"><div><p className="font-mono text-xs font-semibold text-cyan-400">{rightsUser.full_name} · {rightsUser.email}</p><h2 id="rights-dialog-title" className="mt-1 text-lg font-bold text-white">Module rights</h2><p className="mt-1 text-sm text-slate-400">Select individual actions. Changes are recorded in the audit log.</p></div><button type="button" onClick={() => setRightsUser(null)} aria-label="Close rights dialog" className="h-9 w-9 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">×</button></header><div className="grid min-h-0 flex-1 md:grid-cols-[220px_1fr]"><nav aria-label="Rights modules" className="flex gap-1 overflow-x-auto border-b border-white/10 bg-white/[0.03] p-3 md:flex-col md:border-b-0 md:border-r">{rightsModules.map((module) => { const granted = module.rights.filter((item) => rights.includes(item.code)).length; return <button type="button" key={module.name} aria-current={rightsModule === module.name ? "page" : undefined} onClick={() => setRightsModule(module.name)} className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${rightsModule === module.name ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30" : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"}`}>{module.name}<span className="font-mono text-xs text-slate-400">{granted}/{module.rights.length}</span></button>; })}</nav><div className="min-h-0 overflow-y-auto p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-base font-bold text-white">{activeModule.name}</h3><p className="mt-1 text-sm text-slate-400">Choose the actions this account may use.</p></div><div className="flex gap-2"><button type="button" onClick={() => setRights((current) => [...new Set([...current, ...moduleRightCodes])])} className="h-9 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]">All</button><button type="button" onClick={() => setRights((current) => current.filter((code) => !moduleRightCodes.includes(code)))} className="h-9 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]">None</button></div></div><label className="mt-5 flex items-center gap-3 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white"><input type="checkbox" checked={selectedModuleRights.length === moduleRightCodes.length} ref={(element) => { if (element) element.indeterminate = selectedModuleRights.length > 0 && selectedModuleRights.length < moduleRightCodes.length; }} onChange={(event) => setRights((current) => event.target.checked ? [...new Set([...current, ...moduleRightCodes])] : current.filter((code) => !moduleRightCodes.includes(code)))} className="h-4 w-4 accent-cyan-400"/>{activeModule.name} module <span className="ml-auto font-mono text-xs font-medium text-slate-400">{selectedModuleRights.length} of {moduleRightCodes.length}</span></label><div className="mt-3 grid gap-2 sm:grid-cols-2">{activeModule.rights.map((item) => <label key={item.code} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-slate-200 transition hover:border-cyan-400/30 hover:bg-cyan-500/10"><input type="checkbox" checked={rights.includes(item.code)} onChange={() => setRights((current) => current.includes(item.code) ? current.filter((code) => code !== item.code) : [...current, item.code])} className="h-4 w-4 accent-cyan-400"/>{item.label}</label>)}</div></div></div><footer className="flex items-center justify-between border-t border-white/10 bg-white/[0.03] px-6 py-4"><span className="font-mono text-xs text-slate-400">{rights.length} of {allRights.length} rights granted</span><div className="flex gap-2"><button type="button" onClick={() => setRightsUser(null)} className="h-10 rounded-lg border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-slate-200 hover:bg-white/[0.1]">Cancel</button><button type="button" onClick={() => void saveRights()} disabled={busy} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save rights"}</button></div></footer></section></ModalDialog>}
  </div>;
}
