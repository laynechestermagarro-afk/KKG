"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";

type HRTab = "Employees" | "Jobs" | "Departments";
type RecordStatus = "Active" | "Inactive";
type Role = "Superadmin" | "Admin" | "User";

type Department = {
  code: string;
  name: string;
  description: string;
  status: RecordStatus;
  stamp: string;
};

type Job = {
  code: string;
  title: string;
  departmentCode: string;
  description: string;
  status: RecordStatus;
  stamp: string;
};

type Employee = {
  code: string;
  name: string;
  hireDate: string;
  separationDate: string;
  status: RecordStatus;
  stamp: string;
};

type EmployeeAssignment = {
  employeeCode: string;
  departmentCode: string;
  jobCode: string;
  departmentName?: string;
  jobTitle?: string;
};

type JobHistoryEntry = {
  id: string;
  employeeCode: string;
  jobCode: string;
  departmentCode: string;
  effectiveDate: string;
  salary: number;
  status: RecordStatus;
  stamp: string;
};

type ApiDepartment = {
  department_code: string;
  name: string;
  description: string | null;
  is_deleted: boolean;
  stamp: string | null;
};

type ApiJob = {
  job_code: string;
  title: string;
  department_code: string;
  description: string | null;
  is_deleted: boolean;
  stamp: string | null;
};

type ApiEmployee = {
  employee_code: string;
  full_name: string;
  hire_date: string;
  separation_date: string | null;
  is_deleted: boolean;
  stamp: string | null;
};

type ApiAssignment = {
  employee_code: string;
  job_code: string;
  department_code: string;
  job_title?: string;
  department_name?: string;
};

type ApiJobHistory = {
  id: string;
  employee_code: string;
  job_code: string;
  department_code: string;
  effective_date: string;
  salary: number | string;
  is_deleted: boolean;
  stamp: string | null;
};

type DirectoryForm =
  | { kind: "department"; record: Department | null }
  | { kind: "job"; record: Job | null };

type StatusConfirmation =
  | { kind: "employee"; record: Employee }
  | { kind: "department"; record: Department }
  | { kind: "job"; record: Job }
  | { kind: "job_history"; record: JobHistoryEntry; label: string };

function mapDepartment(row: ApiDepartment): Department {
  return {
    code: row.department_code,
    name: row.name,
    description: row.description ?? "",
    status: row.is_deleted ? "Inactive" : "Active",
    stamp: row.stamp ?? "",
  };
}

function mapJob(row: ApiJob): Job {
  return {
    code: row.job_code,
    title: row.title,
    departmentCode: row.department_code,
    description: row.description ?? "",
    status: row.is_deleted ? "Inactive" : "Active",
    stamp: row.stamp ?? "",
  };
}

function mapEmployee(row: ApiEmployee): Employee {
  return {
    code: row.employee_code,
    name: row.full_name,
    hireDate: row.hire_date,
    separationDate: row.separation_date ?? "",
    status: row.is_deleted ? "Inactive" : "Active",
    stamp: row.stamp ?? "",
  };
}

function mapAssignment(row: ApiAssignment): EmployeeAssignment {
  return {
    employeeCode: row.employee_code,
    jobCode: row.job_code,
    departmentCode: row.department_code,
    jobTitle: row.job_title,
    departmentName: row.department_name,
  };
}

function mapJobHistory(row: ApiJobHistory): JobHistoryEntry {
  return {
    id: String(row.id),
    employeeCode: row.employee_code,
    jobCode: row.job_code,
    departmentCode: row.department_code,
    effectiveDate: row.effective_date,
    salary: Number(row.salary),
    status: row.is_deleted ? "Inactive" : "Active",
    stamp: row.stamp ?? "",
  };
}

async function readHrError(response: Response) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : "The request could not be completed. Try again.";
}

function formatEmployeeDate(value: string) {
  if (!value) return "Not recorded";
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function employeeInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

function DirectoryEmptyIcon({ kind }: { kind: "employee" | "job" | "department" }) {
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {kind === "employee" ? (
        <><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/></>
      ) : kind === "job" ? (
        <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"/></>
      ) : (
        <><path d="M3 21h18M5 21V5l7-3 7 3v16M9 8h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1"/></>
      )}
    </svg>
  );
}

function localDateString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatSalary(amount: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(amount);
}

function JobHistoryTimeline({
  employee,
  entries,
  jobs,
  departments,
  canView,
  canManage,
  canAdd,
  canEdit,
  canDelete,
  loading,
  error,
  onAdd,
  onEdit,
  onDelete,
}: {
  employee: Employee;
  entries: JobHistoryEntry[];
  jobs: Job[];
  departments: Department[];
  canView: boolean;
  canManage: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  loading: boolean;
  error: string;
  onAdd: () => void;
  onEdit: (entry: JobHistoryEntry) => void;
  onDelete: (entry: JobHistoryEntry, label: string) => void;
}) {
  const visibleEntries = entries
    .filter((entry) => entry.status === "Active")
    .sort((left, right) => right.effectiveDate.localeCompare(left.effectiveDate));
  const currentEntry = visibleEntries.find((entry) => entry.effectiveDate <= localDateString());

  if (!canView) {
    return (
      <section aria-labelledby="job-history-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.04)] sm:p-6">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>
          </span>
          <div>
            <h3 id="job-history-title" className="text-[15px] font-bold text-slate-900">Job history restricted</h3>
            <p className="mt-1 text-[13px] leading-5 text-slate-600">Your account does not have the <strong>View Job History</strong> permission. Ask an administrator to grant access.</p>
            <p className="mt-2 text-[12px] text-slate-500">History details and compensation are hidden.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="job-history-title" className="overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white shadow-[0_8px_24px_rgba(15,23,42,.04)]">
      <header className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 id="job-history-title" className="text-[16px] font-bold text-slate-900">Job history</h3>
          <p className="mt-1 text-[12px] text-slate-500">Effective-dated roles, transfers, promotions, and compensation for {employee.name}.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-fit rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-[#1d4ed8]">{visibleEntries.length} {visibleEntries.length === 1 ? "record" : "records"}</span>
          {canAdd && (
            <button type="button" onClick={onAdd} className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[#2563eb] px-3 text-[11px] font-bold text-white transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
              <span aria-hidden="true" className="text-sm leading-none">+</span>Add entry
            </button>
          )}
        </div>
      </header>
      {error && <p role="alert" className="mx-5 mt-4 rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-800 sm:mx-6">{error}</p>}
      {loading ? (
        <div role="status" className="px-5 py-10 text-center text-[13px] text-slate-500">Loading job history…</div>
      ) : visibleEntries.length ? (
        <ol aria-label={`Job history timeline for ${employee.name}`} className="relative space-y-0 px-5 py-6 before:absolute before:bottom-10 before:left-[31px] before:top-9 before:w-px before:bg-slate-200 sm:px-6">
          {visibleEntries.map((entry, index) => {
            const job = jobs.find((item) => item.code === entry.jobCode);
            const department = departments.find((item) => item.code === entry.departmentCode);
            const previousEntry = visibleEntries[index + 1];
            const isCurrent = currentEntry?.id === entry.id;
            const isScheduled = entry.effectiveDate > localDateString();
            const changeLabel = isScheduled
              ? "Scheduled"
              : !previousEntry
                ? "First assignment"
                : entry.jobCode !== previousEntry.jobCode || entry.departmentCode !== previousEntry.departmentCode
                  ? "Role change"
                  : entry.salary !== previousEntry.salary
                    ? "Compensation update"
                    : "Assignment update";
            const entryLabel = `${job?.title ?? entry.jobCode} · ${formatEmployeeDate(entry.effectiveDate)}`;

            return (
              <li key={entry.id} className="relative pb-5 pl-9 last:pb-0">
                <span aria-hidden="true" className={`absolute left-[1px] top-6 z-10 h-3.5 w-3.5 rounded-full ring-4 ring-white ${isCurrent ? "bg-blue-600" : "bg-slate-300"}`}/>
                <article aria-label={`${isCurrent ? "Current role" : changeLabel}: ${job?.title ?? "Job title unavailable"}`} className={`rounded-xl border p-4 sm:p-5 ${isCurrent ? "border-blue-200 bg-blue-50/50 shadow-[0_4px_14px_rgba(37,99,235,.06)]" : "border-slate-100 bg-white"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-slate-600">Effective {formatEmployeeDate(entry.effectiveDate)}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isCurrent && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-bold text-blue-800">Current</span>}
                      {(!isCurrent || changeLabel !== "Assignment update") && <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isScheduled ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"}`}>{changeLabel}</span>}
                      {canEdit && <button type="button" onClick={() => onEdit(entry)} className="rounded-[7px] px-2 py-1 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}
                      {canDelete && <button type="button" onClick={() => onDelete(entry, entryLabel)} className="rounded-[7px] px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">Delete</button>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h4 className="text-[15px] font-bold text-slate-900">{job?.title ?? entry.jobCode}</h4>
                      <p className="mt-1 text-[13px] text-slate-600">{department?.name ?? entry.departmentCode}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-slate-500">Salary</p>
                      <p className="mt-1 text-[16px] font-bold tabular-nums text-slate-900">{formatSalary(entry.salary)}</p>
                    </div>
                  </div>
                  {canManage && entry.stamp && <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">Last activity · {entry.stamp}</p>}
                </article>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="px-5 py-10 text-center">
          <p className="text-[14px] font-semibold text-slate-800">No job history recorded</p>
          <p className="mt-1 text-[12px] text-slate-500">Add a promotion or transfer entry to build this employee&apos;s timeline.</p>
          {canAdd && (
            <button type="button" onClick={onAdd} className="mt-3 h-9 rounded-[8px] bg-[#2563eb] px-3.5 text-[11px] font-bold text-white hover:bg-[#1d4ed8]">Add first entry</button>
          )}
        </div>
      )}
      <p className="border-t border-slate-100 px-5 py-3 text-[11px] leading-5 text-slate-500 sm:px-6">The latest active entry effective on or before today is the current assignment. Salary is visible only with the View Job History permission.</p>
    </section>
  );
}

export function ModalDialog({
  role,
  labelledBy,
  describedBy,
  onDismiss,
  returnFocusElement,
  className,
  children,
}: {
  role: "dialog" | "alertdialog";
  labelledBy: string;
  describedBy?: string;
  onDismiss: () => void;
  returnFocusElement: HTMLElement | null;
  className: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const activeDialog = dialog;

    const focusableElements = () => Array.from(activeDialog.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
    )).filter((element) => element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0);
    const initialFocus = activeDialog.querySelector<HTMLElement>("[autofocus]") ?? focusableElements()[0] ?? activeDialog;
    initialFocus.focus();

    function trapKeyboardFocus(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismissRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = focusableElements();
      if (!focusable.length) {
        event.preventDefault();
        activeDialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      if (!activeDialog.contains(activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && (activeElement === first || activeElement === activeDialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", trapKeyboardFocus, true);
    return () => {
      document.removeEventListener("keydown", trapKeyboardFocus, true);
      if (returnFocusElement?.isConnected) returnFocusElement.focus();
      else document.getElementById("hr-panel")?.focus();
    };
  }, [returnFocusElement]);

  return (
    <div
      ref={dialogRef}
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      className={className}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismissRef.current();
      }}
    >
      {children}
    </div>
  );
}

export function HROrganizationScreens({
  activeTab,
  onTabChange,
  role,
  canViewJobHistory,
  grantedRights = [],
}: {
  activeTab: HRTab;
  onTabChange: (tab: HRTab) => void;
  role: Role;
  canViewJobHistory: boolean;
  grantedRights?: readonly string[];
}) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assignments, setAssignments] = useState<EmployeeAssignment[]>([]);
  const [jobHistory, setJobHistory] = useState<JobHistoryEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Active" | "Inactive" | "All">("Active");
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [employeeRecordFilter, setEmployeeRecordFilter] = useState<"Active" | "Inactive" | "All">("Active");
  const [employmentFilter, setEmploymentFilter] = useState<"Current" | "Separated" | "All">("All");
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string | null>(null);
  const [employeeForm, setEmployeeForm] = useState<{ record: Employee | null } | null>(null);
  const [employeeFormError, setEmployeeFormError] = useState("");
  const [historyForm, setHistoryForm] = useState<{ employeeCode: string; entry: JobHistoryEntry | null } | null>(null);
  const [historyFormError, setHistoryFormError] = useState("");
  const [historyJobCode, setHistoryJobCode] = useState("");
  const [historyDeptCode, setHistoryDeptCode] = useState("");
  const [form, setForm] = useState<DirectoryForm | null>(null);
  const [formError, setFormError] = useState("");
  const [confirmation, setConfirmation] = useState<StatusConfirmation | null>(null);
  const [notice, setNotice] = useState("");
  const [dialogTriggerElement, setDialogTriggerElement] = useState<HTMLElement | null>(null);

  const canRight = useCallback((code: string) => role !== "User" || grantedRights.includes(code), [grantedRights, role]);
  const canManageDepartments = canRight("edit_department") || canRight("delete_department");
  const canManageJobs = canRight("edit_job") || canRight("delete_job");
  const canManageEmployees = canRight("edit_employee") || canRight("delete_employee");
  const canFilterDepartments = canRight("edit_department");
  const canFilterJobs = canRight("edit_job");
  const canFilterEmployees = canRight("edit_employee");
  const canViewHistory = role !== "User" || canViewJobHistory || grantedRights.includes("view_job_history");

  const isDepartmentView = activeTab === "Departments";
  const isJobView = activeTab === "Jobs";
  const isEmployeeView = activeTab === "Employees";
  const canFilterTab = isDepartmentView ? canFilterDepartments : canFilterJobs;
  const canManageTab = isDepartmentView ? canManageDepartments : canManageJobs;
  const recordName = isDepartmentView ? "department" : "job";
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const normalizedEmployeeQuery = employeeQuery.trim().toLocaleLowerCase();

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    setLoadError("");
    try {
      const [deptRes, jobRes, empRes] = await Promise.all([
        fetch("/api/hr/departments?status=All", { cache: "no-store" }),
        fetch("/api/hr/jobs?status=All", { cache: "no-store" }),
        fetch("/api/hr/employees?status=All", { cache: "no-store" }),
      ]);
      if (!deptRes.ok) throw new Error(await readHrError(deptRes));
      if (!jobRes.ok) throw new Error(await readHrError(jobRes));
      if (!empRes.ok) throw new Error(await readHrError(empRes));
      const [deptBody, jobBody, empBody] = await Promise.all([deptRes.json(), jobRes.json(), empRes.json()]);
      setDepartments((deptBody.departments as ApiDepartment[]).map(mapDepartment));
      setJobs((jobBody.jobs as ApiJob[]).map(mapJob));
      setEmployees((empBody.employees as ApiEmployee[]).map(mapEmployee));
      setAssignments((empBody.assignments as ApiAssignment[]).map(mapAssignment));
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load Human Resources records.");
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadDirectory);
  }, [loadDirectory]);

  const loadEmployeeHistory = useCallback(async (employeeCode: string) => {
    if (!canViewHistory) {
      setJobHistory([]);
      setHistoryError("");
      return;
    }
    setLoadingHistory(true);
    setHistoryError("");
    try {
      const res = await fetch(`/api/hr/employees/${encodeURIComponent(employeeCode)}/job-history`, { cache: "no-store" });
      if (!res.ok) throw new Error(await readHrError(res));
      const body = await res.json();
      setJobHistory((body.history as ApiJobHistory[]).map(mapJobHistory));
    } catch (cause) {
      setHistoryError(cause instanceof Error ? cause.message : "Could not load job history.");
      setJobHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [canViewHistory]);

  useEffect(() => {
    if (!selectedEmployeeCode) return;
    void Promise.resolve().then(() => loadEmployeeHistory(selectedEmployeeCode));
  }, [selectedEmployeeCode, loadEmployeeHistory]);

  const visibleDepartments = departments.filter((department) => {
    const matchesStatus = canFilterDepartments ? statusFilter === "All" || department.status === statusFilter : department.status === "Active";
    const matchesQuery = [department.code, department.name, department.description]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
    return matchesStatus && matchesQuery;
  });
  const visibleJobs = jobs.filter((job) => {
    const departmentName = departments.find((department) => department.code === job.departmentCode)?.name ?? "";
    const matchesStatus = canFilterJobs ? statusFilter === "All" || job.status === statusFilter : job.status === "Active";
    const matchesQuery = [job.code, job.title, job.description, departmentName]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
    return matchesStatus && matchesQuery;
  });

  const activeDepartments = departments.filter((department) => department.status === "Active").length;
  const activeJobs = jobs.filter((job) => job.status === "Active").length;
  const assignedPeople = assignments.filter((a) => employees.some((e) => e.code === a.employeeCode && e.status === "Active")).length;
  const foundSelectedEmployee = employees.find((employee) => employee.code === selectedEmployeeCode);
  const selectedEmployee = foundSelectedEmployee && (canFilterEmployees || foundSelectedEmployee.status === "Active")
    ? foundSelectedEmployee
    : null;
  const selectedAssignment = selectedEmployee
    ? assignments.find((assignment) => assignment.employeeCode === selectedEmployee.code)
    : undefined;
  const selectedDepartment = selectedAssignment
    ? departments.find((department) => department.code === selectedAssignment.departmentCode)
    : undefined;
  const selectedJob = selectedAssignment
    ? jobs.find((job) => job.code === selectedAssignment.jobCode)
    : undefined;

  const activeEmployeeRecords = employees.filter((employee) => employee.status === "Active").length;
  const inactiveEmployeeRecords = employees.length - activeEmployeeRecords;
  const currentEmployees = employees.filter((employee) => !employee.separationDate && employee.status === "Active").length;
  const separatedEmployees = employees.filter((employee) => Boolean(employee.separationDate) && employee.status === "Active").length;
  const visibleEmployees = employees.filter((employee) => {
    if (!canFilterEmployees && employee.status !== "Active") return false;
    if (canFilterEmployees && employeeRecordFilter !== "All" && employee.status !== employeeRecordFilter) return false;
    if (employmentFilter !== "All") {
      const employmentStatus = employee.separationDate ? "Separated" : "Current";
      if (employmentStatus !== employmentFilter) return false;
    }
    const assignment = assignments.find((item) => item.employeeCode === employee.code);
    const departmentName = departments.find((item) => item.code === assignment?.departmentCode)?.name ?? assignment?.departmentName ?? "";
    const jobTitle = jobs.find((item) => item.code === assignment?.jobCode)?.title ?? assignment?.jobTitle ?? "";
    return `${employee.code} ${employee.name} ${departmentName} ${jobTitle}`
      .toLocaleLowerCase()
      .includes(normalizedEmployeeQuery);
  });

  const employeeEmptyTitle = employees.length === 0
    ? "No employee records yet"
    : !canFilterEmployees && !normalizedEmployeeQuery
      ? "No active employees available"
      : "No employees match your search or filters";
  const employeeEmptyDescription = employees.length === 0
    ? "Add an employee to start building the directory."
    : !canFilterEmployees && !normalizedEmployeeQuery
      ? "There are no active employee records available."
      : "Try a different search or clear the employee filters.";
  const departmentCounts = {
    Active: activeDepartments,
    Inactive: departments.length - activeDepartments,
    All: departments.length,
  };
  const jobCounts = {
    Active: activeJobs,
    Inactive: jobs.length - activeJobs,
    All: jobs.length,
  };
  const counts = isDepartmentView ? departmentCounts : jobCounts;
  const visibleCount = isDepartmentView ? visibleDepartments.length : visibleJobs.length;
  const recordCount = isDepartmentView ? departments.length : jobs.length;
  const totalCount = canFilterTab
    ? recordCount
    : isDepartmentView ? activeDepartments : activeJobs;
  const heading = isDepartmentView ? "Departments" : isJobView ? "Jobs" : selectedEmployee ? "Employee profile" : "Employees";
  const description = isDepartmentView
    ? "Organize teams and keep department records consistent."
    : isJobView
      ? "Define job titles and their home departments."
      : selectedEmployee
        ? "Review essential employee details, current assignment, and job history."
        : "Search employee records while keeping employment and record status distinct.";

  function changeTab(tab: HRTab) {
    onTabChange(tab);
    setQuery("");
    setStatusFilter("Active");
    setEmployeeQuery("");
    setEmployeeRecordFilter("Active");
    setEmploymentFilter("All");
    setSelectedEmployeeCode(null);
    setNotice("");
  }

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const tabs: HRTab[] = ["Employees", "Jobs", "Departments"];
    const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!offset) return;
    event.preventDefault();
    const nextTab = tabs[(currentIndex + offset + tabs.length) % tabs.length];
    changeTab(nextTab);
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[data-hr-tab="${nextTab}"]`)
      ?.focus();
  }

  function rememberDialogTrigger() {
    const activeElement = document.activeElement;
    setDialogTriggerElement(activeElement instanceof HTMLElement ? activeElement : null);
  }

  function openEmployeeForm(record: Employee | null = null) {
    rememberDialogTrigger();
    setEmployeeForm({ record });
    setEmployeeFormError("");
    setNotice("");
  }

  function closeEmployeeForm() {
    setEmployeeForm(null);
    setEmployeeFormError("");
  }

  function openHistoryForm(employeeCode: string, entry: JobHistoryEntry | null = null) {
    rememberDialogTrigger();
    const firstActiveJob = jobs.find((item) => item.status === "Active");
    const defaultJob = entry?.jobCode ?? firstActiveJob?.code ?? "";
    const defaultDept = entry?.departmentCode ?? jobs.find((item) => item.code === defaultJob)?.departmentCode ?? departments.find((item) => item.status === "Active")?.code ?? "";
    setHistoryJobCode(defaultJob);
    setHistoryDeptCode(defaultDept);
    setHistoryForm({ employeeCode, entry });
    setHistoryFormError("");
    setNotice("");
  }

  function closeHistoryForm() {
    setHistoryForm(null);
    setHistoryFormError("");
  }

  async function saveEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employeeForm) return;

    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const hireDate = String(values.get("hireDate") ?? "");
    const separationDate = String(values.get("separationDate") ?? "");
    const isEditing = employeeForm.record !== null;

    if (!name) { setEmployeeFormError("Enter an employee name before saving."); return; }
    if (!hireDate) { setEmployeeFormError("Choose a hire date before saving."); return; }
    if (separationDate && separationDate < hireDate) {
      setEmployeeFormError("The separation date cannot be before the hire date.");
      return;
    }

    setBusy(true);
    setEmployeeFormError("");
    try {
      const response = await fetch(
        isEditing ? `/api/hr/employees/${encodeURIComponent(employeeForm.record!.code)}` : "/api/hr/employees",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            full_name: name,
            hire_date: hireDate,
            separation_date: separationDate || null,
          }),
        },
      );
      if (!response.ok) throw new Error(await readHrError(response));
      const body = await response.json();
      const record = mapEmployee(body.employee as ApiEmployee);
      setEmployees((current) => isEditing
        ? current.map((employee) => employee.code === record.code ? record : employee)
        : [record, ...current]);
      setNotice(`${record.name} was ${isEditing ? "updated" : "added"}.`);
      setEmployeeForm(null);
      if (!isEditing) {
        setEmployeeQuery("");
        setEmployeeRecordFilter("Active");
        setEmploymentFilter("All");
      }
    } catch (cause) {
      setEmployeeFormError(cause instanceof Error ? cause.message : "Could not save employee.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreEmployee(record: Employee) {
    setBusy(true);
    setLoadError("");
    try {
      const response = await fetch(`/api/hr/employees/${encodeURIComponent(record.code)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (!response.ok) throw new Error(await readHrError(response));
      const body = await response.json();
      const updated = mapEmployee(body.employee as ApiEmployee);
      setEmployees((current) => current.map((employee) => employee.code === updated.code ? updated : employee));
      setNotice(`${record.name} was restored. Employment dates were not changed.`);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not restore employee.");
    } finally {
      setBusy(false);
    }
  }

  function openForm(kind: "department" | "job", record: Department | Job | null = null) {
    rememberDialogTrigger();
    if (kind === "department") {
      setForm({ kind, record: record && "name" in record ? record : null });
    } else {
      setForm({ kind, record: record && "title" in record ? record : null });
    }
    setFormError("");
    setNotice("");
  }

  function openConfirmation(record: StatusConfirmation) {
    rememberDialogTrigger();
    setConfirmation(record);
  }

  function closeForm() {
    setForm(null);
    setFormError("");
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const values = new FormData(event.currentTarget);
    const isEditing = form.record !== null;

    setBusy(true);
    setFormError("");
    try {
      if (form.kind === "department") {
        const name = String(values.get("name") ?? "").trim();
        const descriptionValue = String(values.get("description") ?? "").trim();
        if (!name) { setFormError("Enter a department name before saving."); setBusy(false); return; }

        const response = await fetch(
          isEditing ? `/api/hr/departments/${encodeURIComponent(form.record!.code)}` : "/api/hr/departments",
          {
            method: isEditing ? "PATCH" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name, description: descriptionValue }),
          },
        );
        if (!response.ok) throw new Error(await readHrError(response));
        const body = await response.json();
        const record = mapDepartment(body.department as ApiDepartment);
        setDepartments((current) => isEditing
          ? current.map((department) => department.code === record.code ? record : department)
          : [record, ...current]);
        setNotice(`${record.name} was ${isEditing ? "updated" : "added"}.`);
      } else {
        const title = String(values.get("title") ?? "").trim();
        const departmentCode = String(values.get("departmentCode") ?? "");
        const descriptionValue = String(values.get("description") ?? "").trim();
        if (!title) { setFormError("Enter a job title before saving."); setBusy(false); return; }
        if (!departmentCode) { setFormError("Choose an active department for this job."); setBusy(false); return; }

        const response = await fetch(
          isEditing ? `/api/hr/jobs/${encodeURIComponent(form.record!.code)}` : "/api/hr/jobs",
          {
            method: isEditing ? "PATCH" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, department_code: departmentCode, description: descriptionValue }),
          },
        );
        if (!response.ok) throw new Error(await readHrError(response));
        const body = await response.json();
        const record = mapJob(body.job as ApiJob);
        setJobs((current) => isEditing
          ? current.map((job) => job.code === record.code ? record : job)
          : [record, ...current]);
        setNotice(`${record.title} was ${isEditing ? "updated" : "added"}.`);
      }

      if (!isEditing) {
        setQuery("");
        setStatusFilter("Active");
      }
      closeForm();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save record.");
    } finally {
      setBusy(false);
    }
  }

  async function saveJobHistory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!historyForm) return;
    const values = new FormData(event.currentTarget);
    const effectiveDate = String(values.get("effectiveDate") ?? "");
    const salary = Number(values.get("salary"));
    if (!effectiveDate || !historyJobCode || !historyDeptCode || !Number.isFinite(salary) || salary <= 0) {
      setHistoryFormError("Choose an active job, department, effective date, and positive salary.");
      return;
    }

    setBusy(true);
    setHistoryFormError("");
    try {
      const isEditing = historyForm.entry !== null;
      const response = await fetch(
        `/api/hr/employees/${encodeURIComponent(historyForm.employeeCode)}/job-history`,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...(isEditing ? { id: historyForm.entry!.id } : {}),
            job_code: historyJobCode,
            department_code: historyDeptCode,
            effective_date: effectiveDate,
            salary,
          }),
        },
      );
      if (!response.ok) throw new Error(await readHrError(response));
      setNotice(`Job history entry effective ${effectiveDate} was ${isEditing ? "updated" : "added"}.`);
      closeHistoryForm();
      await Promise.all([loadEmployeeHistory(historyForm.employeeCode), loadDirectory()]);
    } catch (cause) {
      setHistoryFormError(cause instanceof Error ? cause.message : "Could not save job history.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreDepartment(record: Department) {
    setBusy(true);
    setLoadError("");
    try {
      const response = await fetch(`/api/hr/departments/${encodeURIComponent(record.code)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (!response.ok) throw new Error(await readHrError(response));
      const body = await response.json();
      const updated = mapDepartment(body.department as ApiDepartment);
      setDepartments((current) => current.map((department) => department.code === updated.code ? updated : department));
      setNotice(`${record.name} was restored.`);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not restore department.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreJob(record: Job) {
    setBusy(true);
    setLoadError("");
    try {
      const response = await fetch(`/api/hr/jobs/${encodeURIComponent(record.code)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (!response.ok) throw new Error(await readHrError(response));
      const body = await response.json();
      const updated = mapJob(body.job as ApiJob);
      setJobs((current) => current.map((job) => job.code === updated.code ? updated : job));
      setNotice(`${record.title} was restored.`);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not restore job.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeactivation() {
    if (!confirmation) return;
    setBusy(true);
    setLoadError("");
    try {
      if (confirmation.kind === "employee") {
        const record = confirmation.record;
        const response = await fetch(`/api/hr/employees/${encodeURIComponent(record.code)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "delete" }),
        });
        if (!response.ok) throw new Error(await readHrError(response));
        const body = await response.json();
        const updated = mapEmployee(body.employee as ApiEmployee);
        setEmployees((current) => current.map((employee) => employee.code === updated.code ? updated : employee));
        setNotice(`${record.name}'s record was deactivated. Employment dates were not changed.`);
      } else if (confirmation.kind === "department") {
        const record = confirmation.record;
        const response = await fetch(`/api/hr/departments/${encodeURIComponent(record.code)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "delete" }),
        });
        if (!response.ok) throw new Error(await readHrError(response));
        const body = await response.json();
        const updated = mapDepartment(body.department as ApiDepartment);
        setDepartments((current) => current.map((department) => department.code === updated.code ? updated : department));
        setNotice(`${record.name} was deactivated.`);
      } else if (confirmation.kind === "job") {
        const record = confirmation.record;
        const response = await fetch(`/api/hr/jobs/${encodeURIComponent(record.code)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "delete" }),
        });
        if (!response.ok) throw new Error(await readHrError(response));
        const body = await response.json();
        const updated = mapJob(body.job as ApiJob);
        setJobs((current) => current.map((job) => job.code === updated.code ? updated : job));
        setNotice(`${record.title} was deactivated.`);
      } else {
        const entry = confirmation.record;
        const response = await fetch(
          `/api/hr/employees/${encodeURIComponent(entry.employeeCode)}/job-history?id=${encodeURIComponent(entry.id)}`,
          { method: "DELETE" },
        );
        if (!response.ok) throw new Error(await readHrError(response));
        setNotice(`Job history entry effective ${entry.effectiveDate} was deleted.`);
        await Promise.all([loadEmployeeHistory(entry.employeeCode), loadDirectory()]);
      }
      setConfirmation(null);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not complete update.");
      setConfirmation(null);
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "mt-1.5 h-11 w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70";
  const tabNames: HRTab[] = ["Employees", "Jobs", "Departments"];
  const filterNames = ["Active", "Inactive", "All"] as const;

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 md:p-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Organization / human resources</p>
          <h1 className="mt-2 text-[26px] font-bold tracking-tight text-slate-900 sm:text-[28px]">{heading}</h1>
          <p className="mt-1.5 text-[13px] text-slate-500 sm:text-[14px]">{description}</p>
        </div>
        {canRight("add_department") && isDepartmentView && (
          <button type="button" onClick={() => openForm("department")} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-lg leading-none">+</span>Add department
          </button>
        )}
        {canRight("add_job") && isJobView && (
          <button type="button" onClick={() => openForm("job")} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-lg leading-none">+</span>Add job
          </button>
        )}
        {canRight("add_employee") && isEmployeeView && !selectedEmployee && (
          <button type="button" onClick={() => openEmployeeForm()} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-lg leading-none">+</span>Add employee
          </button>
        )}
        {isEmployeeView && selectedEmployee && (
          <button type="button" onClick={() => setSelectedEmployeeCode(null)} className="inline-flex h-11 items-center justify-center rounded-[10px] border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            Back to employees
          </button>
        )}
      </section>

      {loadError && <div role="alert" className="rounded-[12px] border border-rose-400/30 bg-rose-500/12 px-4 py-3 text-[12px] text-rose-200">{loadError}</div>}
      {notice && (
        <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[12px] border border-emerald-400/30 bg-emerald-500/12 px-4 py-3 text-[12px] text-emerald-200">
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss update" onClick={() => setNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-200 hover:bg-emerald-500/20">×</button>
        </div>
      )}

      <div role="tablist" aria-label="Human Resources sections" className="flex gap-1 overflow-x-auto border-b border-white/10">
        {tabNames.map((tab, index) => (
          <button
            key={tab}
            id={`hr-tab-${tab}`}
            data-hr-tab={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls="hr-panel"
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => changeTab(tab)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={`shrink-0 border-b-2 px-4 py-3.5 text-[13px] font-semibold transition ${activeTab === tab ? "border-cyan-400 text-cyan-300" : "border-transparent text-slate-400 hover:text-slate-100"}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div id="hr-panel" role="tabpanel" aria-labelledby={`hr-tab-${activeTab}`} tabIndex={0} className="space-y-5 outline-none">
        {loadingDirectory && !employees.length && !departments.length && !jobs.length ? (
          <div role="status" className="rounded-2xl border border-white/10 bg-[#0d1322] px-6 py-12 text-center text-[13px] text-slate-400">Loading Human Resources directory…</div>
        ) : activeTab === "Employees" ? selectedEmployee ? (
          <>
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1322] shadow-[0_14px_36px_rgba(2,6,23,0.45)]">
              <header className="flex flex-col gap-4 border-b border-white/10 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-center gap-4">
                  <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/25 font-mono text-[18px] font-bold text-cyan-300 ring-1 ring-cyan-400/30">{employeeInitials(selectedEmployee.name)}</span>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-cyan-400">Employment record</p>
                    <h2 className="mt-1 truncate text-[21px] font-bold tracking-tight text-white sm:text-[23px]">{selectedEmployee.name}</h2>
                    <p className="mt-1 font-mono text-[12px] text-slate-400">{selectedEmployee.code}</p>
                    <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${selectedEmployee.separationDate ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                      {selectedEmployee.separationDate ? "Separated" : "Current employee"}
                    </span>
                  </div>
                </div>
                {canManageEmployees && (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {canRight("edit_employee") && <button type="button" onClick={() => openEmployeeForm(selectedEmployee)} className="h-10 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit profile</button>}
                    {selectedEmployee.status === "Active" ? (
                      canRight("delete_employee") && <button type="button" onClick={() => openConfirmation({ kind: "employee", record: selectedEmployee })} className="h-10 rounded-[8px] border border-rose-200 bg-white px-3.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">Deactivate record</button>
                    ) : (
                      canRight("edit_employee") && <button type="button" onClick={() => void restoreEmployee(selectedEmployee)} className="h-10 rounded-[8px] border border-emerald-200 bg-white px-3.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">Restore record</button>
                    )}
                  </div>
                )}
              </header>
              <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <section aria-labelledby="employee-details-title" className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 sm:p-5">
                  <h3 id="employee-details-title" className="text-[14px] font-bold text-slate-900">Employment details</h3>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                    <div><dt className="text-[11px] font-semibold text-slate-500">Hire date</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{formatEmployeeDate(selectedEmployee.hireDate)}</dd></div>
                    <div><dt className="text-[11px] font-semibold text-slate-500">Separation date</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{selectedEmployee.separationDate ? formatEmployeeDate(selectedEmployee.separationDate) : "—"}</dd></div>
                    {canManageEmployees && <div><dt className="text-[11px] font-semibold text-slate-500">Record status</dt><dd className="mt-1"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${selectedEmployee.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"}`}>{selectedEmployee.status}</span></dd></div>}
                    {canManageEmployees && <div><dt className="text-[11px] font-semibold text-slate-500">Last activity</dt><dd className="mt-1 text-[12px] leading-5 text-slate-700">{selectedEmployee.stamp || "—"}</dd></div>}
                  </dl>
                </section>
                <section aria-labelledby="employee-assignment-title" className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 sm:p-5">
                  <h3 id="employee-assignment-title" className="text-[14px] font-bold text-slate-900">{selectedEmployee.separationDate ? "Most recent assignment" : "Current assignment"}</h3>
                  {selectedAssignment ? (
                    <dl className="mt-4 space-y-4">
                      <div><dt className="text-[11px] font-semibold text-slate-500">Job title</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{selectedJob?.title ?? selectedAssignment.jobTitle ?? "No active job title"}</dd></div>
                      <div><dt className="text-[11px] font-semibold text-slate-500">Department</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{selectedDepartment?.name ?? selectedAssignment.departmentName ?? "No active department"}</dd></div>
                    </dl>
                  ) : <p className="mt-4 text-[12px] leading-5 text-slate-600">{selectedEmployee.separationDate ? "No job assignment is recorded." : "No current job assignment is recorded."}</p>}
                </section>
              </div>
            </section>
            <JobHistoryTimeline
              employee={selectedEmployee}
              entries={jobHistory}
              jobs={jobs}
              departments={departments}
              canView={canViewHistory}
              canManage={canManageEmployees}
              canAdd={canViewHistory && canRight("add_job_history")}
              canEdit={canViewHistory && canRight("edit_job_history")}
              canDelete={canViewHistory && canRight("delete_job_history")}
              loading={loadingHistory}
              error={historyError}
              onAdd={() => openHistoryForm(selectedEmployee.code, null)}
              onEdit={(entry) => openHistoryForm(selectedEmployee.code, entry)}
              onDelete={(entry, label) => openConfirmation({ kind: "job_history", record: entry, label })}
            />
          </>
        ) : (
          <>
            <section aria-label="Employee summary" className={`grid gap-3 ${canFilterEmployees ? "sm:grid-cols-3" : "sm:grid-cols-1"}`}>
              {canFilterEmployees ? (
                <>
                  <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                    <p className="text-[12px] font-semibold text-slate-500">Employee records</p>
                    <p className="mt-2 text-[28px] font-bold tracking-tight text-slate-900">{employees.length}</p>
                    <p className="mt-1 text-[12px] text-slate-500">{activeEmployeeRecords} active · {inactiveEmployeeRecords} inactive records</p>
                  </article>
                  <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                    <p className="text-[12px] font-semibold text-slate-500">Current employees</p>
                    <p className="mt-2 text-[28px] font-bold tracking-tight text-emerald-700">{currentEmployees}</p>
                    <p className="mt-1 text-[12px] text-slate-500">Based on an empty separation date</p>
                  </article>
                  <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                    <p className="text-[12px] font-semibold text-slate-500">Separated employees</p>
                    <p className="mt-2 text-[28px] font-bold tracking-tight text-slate-900">{separatedEmployees}</p>
                    <p className="mt-1 text-[12px] text-slate-500">Employment dates are separate from record status</p>
                  </article>
                </>
              ) : (
                <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                  <p className="text-[12px] font-semibold text-slate-500">Active employees</p>
                  <p className="mt-2 text-[28px] font-bold tracking-tight text-emerald-700">{visibleEmployees.length}</p>
                  <p className="mt-1 text-[12px] text-slate-500">Active employee records visible to your account</p>
                </article>
              )}
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white shadow-[0_8px_24px_rgba(15,23,42,.04)]">
              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-[16px] font-bold text-slate-900">Employee directory</h2>
                  <p className="mt-1 text-[12px] text-slate-500">Search by employee number, name, job title, or department.</p>
                </div>
                <div className="relative block w-full lg:max-w-[320px]">
                  <label htmlFor="employee-directory-search" className="sr-only">Search employees</label>
                  <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                  <input id="employee-directory-search" value={employeeQuery} onChange={(event) => setEmployeeQuery(event.target.value)} placeholder="Search employees..." className={`${inputClass} pl-10 ${employeeQuery ? "pr-10" : ""}`}/>
                  {employeeQuery && <button type="button" aria-label="Clear employee search" onClick={() => setEmployeeQuery("")} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m18 6-12 12M6 6l12 12"/></svg></button>}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 xl:flex-row xl:items-center xl:justify-between">
                {canFilterEmployees ? (
                  <div role="group" aria-label="Filter employee records by record status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                    {(["Active", "Inactive", "All"] as const).map((filter) => {
                      const count = filter === "All" ? employees.length : filter === "Active" ? activeEmployeeRecords : inactiveEmployeeRecords;
                      return <button key={filter} type="button" aria-pressed={employeeRecordFilter === filter} onClick={() => setEmployeeRecordFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${employeeRecordFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{filter}<span className="ml-1.5 opacity-70">{count}</span></button>;
                    })}
                  </div>
                ) : <p className="text-[12px] font-semibold text-slate-500">Active employee records</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">Employment</span>
                  <div role="group" aria-label="Filter employees by employment status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                    {(["Current", "Separated", "All"] as const).map((filter) => {
                      const base = canFilterEmployees ? employees : employees.filter((e) => e.status === "Active");
                      const count = filter === "All" ? base.length : filter === "Current" ? base.filter((e) => !e.separationDate).length : base.filter((e) => Boolean(e.separationDate)).length;
                      return <button key={filter} type="button" aria-pressed={employmentFilter === filter} onClick={() => setEmploymentFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${employmentFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{filter}<span className="ml-1.5 opacity-70">{count}</span></button>;
                    })}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">Showing <strong className="text-slate-800">{visibleEmployees.length}</strong> of {canFilterEmployees ? employees.length : activeEmployeeRecords} records</p>
              </div>

              <div className="overflow-x-auto">
                {visibleEmployees.length > 0 ? (
                  <table className={`w-full text-left ${canManageEmployees ? "min-w-[1080px]" : "min-w-[720px]"}`}>
                    <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500">
                      <th className="px-5">Employee</th><th className="px-4">Department</th><th className="px-4">Job title</th><th className="px-4">Hire date</th><th className="px-4">Employment</th>
                      {canManageEmployees && <><th className="px-4">Record status</th><th className="px-4">Last activity</th></>}<th className="px-5 text-right">Actions</th>
                    </tr></thead>
                    <tbody>{visibleEmployees.map((employee) => {
                      const assignment = assignments.find((item) => item.employeeCode === employee.code);
                      const department = departments.find((item) => item.code === assignment?.departmentCode);
                      const job = jobs.find((item) => item.code === assignment?.jobCode);
                      return (
                        <tr key={employee.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${employee.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                          <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{employee.name}</span><span className="mt-0.5 block text-[12px] text-slate-500">{employee.code}</span></td>
                          <td className="px-4 py-3 text-slate-600">{department?.name ?? assignment?.departmentName ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{job?.title ?? assignment?.jobTitle ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{formatEmployeeDate(employee.hireDate)}</td>
                          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${employee.separationDate ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{employee.separationDate ? `Separated · ${formatEmployeeDate(employee.separationDate)}` : "Current"}</span></td>
                          {canManageEmployees && <><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${employee.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"}`}>{employee.status}</span></td><td className="px-4 py-3 text-[12px] text-slate-500">{employee.stamp || "—"}</td></>}
                          <td className="px-5 py-3"><div className="flex items-center justify-end gap-1">
                            <button type="button" aria-label={`View profile for ${employee.name}`} onClick={() => setSelectedEmployeeCode(employee.code)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">View profile</button>
                            {canRight("edit_employee") && <button type="button" aria-label={`Edit ${employee.name}`} onClick={() => openEmployeeForm(employee)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}
                            {employee.status === "Active"
                              ? canRight("delete_employee") && <button type="button" aria-label={`Deactivate ${employee.name}`} onClick={() => openConfirmation({ kind: "employee", record: employee })} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button>
                              : canRight("edit_employee") && <button type="button" aria-label={`Restore ${employee.name}`} onClick={() => void restoreEmployee(employee)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}
                          </div></td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                ) : (
                  <div className="px-5 py-12 text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100"><DirectoryEmptyIcon kind="employee"/></span>
                    <p className="mt-3 text-[14px] font-semibold text-slate-800">{employeeEmptyTitle}</p>
                    <p className="mt-1 text-[12px] text-slate-500">{employeeEmptyDescription}</p>
                    {canRight("add_employee") && employees.length === 0
                      ? <button type="button" onClick={() => openEmployeeForm()} className="mt-4 h-10 rounded-[8px] bg-[#2563eb] px-3.5 text-[12px] font-bold text-white hover:bg-[#1d4ed8]">Add first employee</button>
                      : (employeeQuery.trim() || employmentFilter !== "All" || (canFilterEmployees && employeeRecordFilter !== "All")) && <button type="button" onClick={() => { setEmployeeQuery(""); setEmployeeRecordFilter("All"); setEmploymentFilter("All"); }} className="mt-4 h-10 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50">Clear search and filters</button>}
                  </div>
                )}
              </div>
              <div className="border-t border-slate-100 px-5 py-3 text-[11px] leading-5 text-slate-500">A separation date describes employment; record status controls soft deletion. Changes are saved to the shared Human Resources database.</div>
            </section>
          </>
        ) : (
          <>
            <section aria-label={`${heading} summary`} className={`grid gap-3 ${canFilterTab ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {canFilterTab ? (
                <>
                  <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                    <p className="text-[12px] font-semibold text-slate-500">{isDepartmentView ? "Total departments" : "Total job titles"}</p>
                    <p className="mt-2 text-[28px] font-bold tracking-tight text-slate-900">{recordCount}</p>
                    <p className="mt-1 text-[12px] text-slate-500">Active and inactive records</p>
                  </article>
                  <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                    <p className="text-[12px] font-semibold text-slate-500">Active {isDepartmentView ? "departments" : "job titles"}</p>
                    <p className="mt-2 text-[28px] font-bold tracking-tight text-emerald-700">{isDepartmentView ? activeDepartments : activeJobs}</p>
                    <p className="mt-1 text-[12px] text-slate-500">Available for new assignments</p>
                  </article>
                </>
              ) : (
                <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                  <p className="text-[12px] font-semibold text-slate-500">Available {isDepartmentView ? "departments" : "job titles"}</p>
                  <p className="mt-2 text-[28px] font-bold tracking-tight text-emerald-700">{totalCount}</p>
                  <p className="mt-1 text-[12px] text-slate-500">Active records available to review</p>
                </article>
              )}
              <article className="rounded-2xl border border-[#e7eaf0] bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,.035)]">
                <p className="text-[12px] font-semibold text-slate-500">People assigned</p>
                <p className="mt-2 text-[28px] font-bold tracking-tight text-slate-900">{assignedPeople}</p>
                <p className="mt-1 text-[12px] text-slate-500">Based on current assignments</p>
              </article>
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white shadow-[0_8px_24px_rgba(15,23,42,.04)]">
              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-[16px] font-bold text-slate-900">{isDepartmentView ? "Department directory" : "Job catalog"}</h2>
                  <p className="mt-1 text-[12px] text-slate-500">{isDepartmentView ? "Search by code, name, or description." : "Search by code, job title, department, or description."}</p>
                </div>
                <div className="relative block w-full lg:max-w-[320px]">
                  <label htmlFor="hr-directory-search" className="sr-only">Search {isDepartmentView ? "departments" : "jobs"}</label>
                  <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                  <input id="hr-directory-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${isDepartmentView ? "departments" : "jobs"}...`} className={`${inputClass} pl-10 ${query ? "pr-10" : ""}`}/>
                  {query && <button type="button" aria-label={`Clear ${isDepartmentView ? "department" : "job"} search`} onClick={() => setQuery("")} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m18 6-12 12M6 6l12 12"/></svg></button>}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
                {canFilterTab ? (
                  <div role="group" aria-label={`Filter ${isDepartmentView ? "departments" : "jobs"} by status`} className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                    {filterNames.map((filter) => (
                      <button key={filter} type="button" aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${statusFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                        {filter}<span className="ml-1.5 opacity-70">{counts[filter]}</span>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-[12px] font-semibold text-slate-500">Active records only</p>}
                <p className="text-[12px] text-slate-500">Showing <strong className="text-slate-800">{visibleCount}</strong> of {canFilterTab && statusFilter !== "All" ? counts[statusFilter] : totalCount}</p>
              </div>

              <div className="overflow-x-auto">
                {visibleCount > 0 ? (
                  isDepartmentView ? (
                    <table className="w-full min-w-[860px] text-left">
                      <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500"><th className="px-5">Department</th><th className="px-4">Description</th><th className="px-4">Employees</th><th className="px-4">Status</th><th className="px-4">Last activity</th>{canManageTab && <th className="px-5 text-right">Actions</th>}</tr></thead>
                      <tbody>{visibleDepartments.map((department) => (
                        <tr key={department.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${department.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                          <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{department.name}</span><span className="mt-0.5 block text-[12px] text-slate-500">{department.code}</span></td>
                          <td className="max-w-[260px] px-4 py-3 text-slate-600">{department.description || "No description"}</td>
                          <td className="px-4 py-3 text-slate-700">{assignments.filter((assignment) => assignment.departmentCode === department.code).length}</td>
                          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${department.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{department.status}</span></td>
                          <td className="px-4 py-3 text-[12px] text-slate-500">{department.stamp || "—"}</td>
                          {canManageTab && <td className="px-5 py-3"><div className="flex items-center justify-end gap-1">{canRight("edit_department") && <button type="button" aria-label={`Edit ${department.name}`} onClick={() => openForm("department", department)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}{department.status === "Active" ? canRight("delete_department") && <button type="button" aria-label={`Deactivate ${department.name}`} onClick={() => openConfirmation({ kind: "department", record: department })} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button> : canRight("edit_department") && <button type="button" aria-label={`Restore ${department.name}`} onClick={() => void restoreDepartment(department)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}</div></td>}
                        </tr>
                      ))}</tbody>
                    </table>
                  ) : (
                    <table className="w-full min-w-[860px] text-left">
                      <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500"><th className="px-5">Job title</th><th className="px-4">Department</th><th className="px-4">Employees</th><th className="px-4">Status</th><th className="px-4">Last activity</th>{canManageTab && <th className="px-5 text-right">Actions</th>}</tr></thead>
                      <tbody>{visibleJobs.map((job) => {
                        const department = departments.find((item) => item.code === job.departmentCode);
                        return (
                          <tr key={job.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${job.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                            <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{job.title}</span><span className="mt-0.5 block text-[12px] text-slate-500">{job.code}{job.description ? ` · ${job.description}` : ""}</span></td>
                            <td className="px-4 py-3 text-slate-700">{department?.name ?? "Unassigned"}</td>
                            <td className="px-4 py-3 text-slate-700">{assignments.filter((assignment) => assignment.jobCode === job.code).length}</td>
                            <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${job.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{job.status}</span></td>
                            <td className="px-4 py-3 text-[12px] text-slate-500">{job.stamp || "—"}</td>
                            {canManageTab && <td className="px-5 py-3"><div className="flex items-center justify-end gap-1">{canRight("edit_job") && <button type="button" aria-label={`Edit ${job.title}`} onClick={() => openForm("job", job)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}{job.status === "Active" ? canRight("delete_job") && <button type="button" aria-label={`Deactivate ${job.title}`} onClick={() => openConfirmation({ kind: "job", record: job })} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button> : canRight("edit_job") && <button type="button" aria-label={`Restore ${job.title}`} onClick={() => void restoreJob(job)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}</div></td>}
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )
                ) : (
                  <div className="px-5 py-12 text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100"><DirectoryEmptyIcon kind={isDepartmentView ? "department" : "job"}/></span>
                    <p className="mt-3 text-[14px] font-semibold text-slate-800">{recordCount === 0 ? `No ${recordName} records yet` : !canFilterTab && totalCount === 0 ? `No active ${recordName}s available` : `No ${recordName}s match your search`}</p>
                    <p className="mt-1 text-[12px] text-slate-500">{recordCount === 0 ? `Add a ${recordName} to start building this directory.` : !canFilterTab && totalCount === 0 ? `There are no active ${recordName} records available.` : "Try another search or status filter."}</p>
                    <div className="mt-4 flex justify-center gap-2">
                      {recordCount === 0 && ((isDepartmentView && canRight("add_department")) || (isJobView && canRight("add_job")))
                        ? <button type="button" onClick={() => openForm(isDepartmentView ? "department" : "job")} className="h-9 rounded-[8px] bg-[#2563eb] px-3.5 text-[11px] font-bold text-white hover:bg-[#1d4ed8]">{isDepartmentView ? "Add first department" : "Add first job"}</button>
                        : (query.trim() || (canFilterTab && statusFilter !== "All")) ? <button type="button" onClick={() => { setQuery(""); setStatusFilter("All"); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Clear search and filters</button> : null}
                    </div>
                  </div>
                )}
              </div>
              <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">Directory changes are saved to the shared Human Resources database. Job records intentionally exclude salary details.</div>
            </section>
          </>
        )}
      </div>

      {employeeForm && (
        <ModalDialog role="dialog" labelledBy="employee-form-title" onDismiss={closeEmployeeForm} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form onSubmit={(event) => void saveEmployee(event)} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Human resources</p>
                <h2 id="employee-form-title" className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{employeeForm.record ? "Edit employee" : "Add employee"}</h2>
                <p className="mt-1 text-[12px] text-slate-500">Maintain employee identity and employment dates.</p>
              </div>
              <button type="button" aria-label="Close employee form" onClick={closeEmployeeForm} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {employeeFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2.5 text-[12px] font-medium text-rose-700">{employeeFormError}</p>}
              <label className="block text-[12px] font-semibold text-slate-700">
                Employee number
                <input readOnly value={employeeForm.record?.code ?? "Assigned on save"} className={`${inputClass} bg-slate-50`}/>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">Assigned automatically and cannot be changed.</span>
              </label>
              <label className="block text-[12px] font-semibold text-slate-700">
                Employee name
                <input key={employeeForm.record?.code ?? "new-employee"} name="name" required autoFocus defaultValue={employeeForm.record?.name ?? ""} onChange={() => setEmployeeFormError("")} placeholder="Enter full name" maxLength={120} className={inputClass}/>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-[12px] font-semibold text-slate-700">
                  Hire date
                  <input name="hireDate" type="date" required defaultValue={employeeForm.record?.hireDate ?? ""} onChange={() => setEmployeeFormError("")} className={inputClass}/>
                </label>
                <label className="block text-[12px] font-semibold text-slate-700">
                  Separation date <span className="font-normal text-slate-500">(optional)</span>
                  <input name="separationDate" type="date" defaultValue={employeeForm.record?.separationDate ?? ""} onChange={() => setEmployeeFormError("")} className={inputClass}/>
                </label>
              </div>
              <p className="rounded-[9px] border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-[11px] leading-5 text-blue-900">Employment dates are separate from soft-delete status. A separation date cannot be before the hire date. Current job assignments are managed through job history.</p>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeEmployeeForm} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={busy} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[11px] font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50">{busy ? "Saving…" : employeeForm.record ? "Save changes" : "Create employee"}</button>
            </footer>
          </form>
        </ModalDialog>
      )}

      {historyForm && (
        <ModalDialog role="dialog" labelledBy="history-form-title" onDismiss={closeHistoryForm} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form onSubmit={(event) => void saveJobHistory(event)} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Job history · {historyForm.employeeCode}</p>
                <h2 id="history-form-title" className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{historyForm.entry ? "Edit job history entry" : "Add promotion or transfer"}</h2>
                <p className="mt-1 text-[12px] text-slate-500">Record an effective-dated job assignment and salary.</p>
              </div>
              <button type="button" aria-label="Close job history form" onClick={closeHistoryForm} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {historyFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2.5 text-[12px] font-medium text-rose-700">{historyFormError}</p>}
              <label className="block text-[12px] font-semibold text-slate-700">
                Effective date
                <input name="effectiveDate" type="date" required autoFocus defaultValue={historyForm.entry?.effectiveDate ?? localDateString()} onChange={() => setHistoryFormError("")} className={inputClass}/>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">Only one entry per employee is allowed on the same effective date.</span>
              </label>
              <label className="block text-[12px] font-semibold text-slate-700">
                Job title
                <select name="jobCode" required value={historyJobCode} onChange={(event) => {
                  const nextJobCode = event.target.value;
                  setHistoryJobCode(nextJobCode);
                  const matchedJob = jobs.find((item) => item.code === nextJobCode);
                  if (matchedJob && !historyForm.entry) setHistoryDeptCode(matchedJob.departmentCode);
                  setHistoryFormError("");
                }} className={inputClass}>
                  <option value="" disabled>Select an active job</option>
                  {jobs.filter((job) => job.status === "Active").map((job) => <option key={job.code} value={job.code}>{job.title} · {job.code}</option>)}
                </select>
              </label>
              <label className="block text-[12px] font-semibold text-slate-700">
                Department
                <select name="departmentCode" required value={historyDeptCode} onChange={(event) => { setHistoryDeptCode(event.target.value); setHistoryFormError(""); }} className={inputClass}>
                  <option value="" disabled>Select an active department</option>
                  {departments.filter((department) => department.status === "Active").map((department) => <option key={department.code} value={department.code}>{department.name} · {department.code}</option>)}
                </select>
              </label>
              <label className="block text-[12px] font-semibold text-slate-700">
                Salary (PHP)
                <input name="salary" type="number" min="0.01" step="0.01" required defaultValue={historyForm.entry?.salary ?? ""} onChange={() => setHistoryFormError("")} placeholder="0.00" className={inputClass}/>
              </label>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeHistoryForm} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={busy} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[11px] font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50">{busy ? "Saving…" : historyForm.entry ? "Save changes" : "Add entry"}</button>
            </footer>
          </form>
        </ModalDialog>
      )}

      {form && (
        <ModalDialog role="dialog" labelledBy="hr-form-title" onDismiss={closeForm} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form onSubmit={(event) => void saveRecord(event)} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{form.kind === "department" ? "Organization structure" : "Role catalog"}</p>
                <h2 id="hr-form-title" className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{form.record ? `Edit ${form.kind}` : `Add ${form.kind}`}</h2>
                <p className="mt-1 text-[12px] text-slate-500">Changes are saved to the shared Human Resources database.</p>
              </div>
              <button type="button" aria-label={`Close ${form.kind} form`} onClick={closeForm} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {formError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2.5 text-[12px] font-medium text-rose-700">{formError}</p>}
              <label className="block text-[12px] font-semibold text-slate-700">
                {form.kind === "department" ? "Department code" : "Job code"}
                <input readOnly value={form.record?.code ?? "Assigned on save"} className={`${inputClass} bg-slate-50`}/>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">Assigned automatically and cannot be changed.</span>
              </label>
              {form.kind === "department" ? (
                <>
                  <label className="block text-[12px] font-semibold text-slate-700">Department name
                    <input key={form.record?.code ?? "new-department"} name="name" required autoFocus defaultValue={form.record?.name ?? ""} onChange={() => setFormError("")} placeholder="e.g. Customer Support" maxLength={100} className={inputClass}/>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Description <span className="font-normal text-slate-500">(optional)</span>
                    <textarea name="description" rows={3} maxLength={300} defaultValue={form.record?.description ?? ""} placeholder="Describe the department's purpose" className={`${inputClass} h-auto min-h-[88px] resize-y py-2.5`}/>
                  </label>
                </>
              ) : (
                <>
                  <label className="block text-[12px] font-semibold text-slate-700">Job title
                    <input key={form.record?.code ?? "new-job"} name="title" required autoFocus defaultValue={form.record?.title ?? ""} onChange={() => setFormError("")} placeholder="e.g. Operations Coordinator" maxLength={100} className={inputClass}/>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Department
                    <select name="departmentCode" required defaultValue={form.record?.departmentCode ?? ""} onChange={() => setFormError("")} className={inputClass}>
                      <option value="" disabled>Select a department</option>
                      {departments.filter((department) => department.status === "Active" || department.code === (form.kind === "job" ? form.record?.departmentCode : "")).map((department) => <option key={department.code} value={department.code}>{department.name}</option>)}
                    </select>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Description <span className="font-normal text-slate-500">(optional)</span>
                    <textarea name="description" rows={3} maxLength={300} defaultValue={form.record?.description ?? ""} placeholder="Describe the role's responsibilities" className={`${inputClass} h-auto min-h-[88px] resize-y py-2.5`}/>
                  </label>
                </>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeForm} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={busy} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[11px] font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50">{busy ? "Saving…" : form.record ? "Save changes" : `Create ${form.kind}`}</button>
            </footer>
          </form>
        </ModalDialog>
      )}

      {confirmation && (
        <ModalDialog role="alertdialog" labelledBy="hr-confirm-title" describedBy="hr-confirm-description" onDismiss={() => setConfirmation(null)} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <section className="w-full max-w-[420px] rounded-[15px] border border-white/70 bg-white p-5 shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <p className="text-[9px] font-bold uppercase tracking-[.14em] text-rose-700">{confirmation.kind === "job_history" ? "Confirm deletion" : "Confirm status change"}</p>
            <h2 id="hr-confirm-title" className="mt-2 text-[18px] font-bold text-slate-900">{confirmation.kind === "job_history" ? "Delete job history entry?" : `Deactivate ${confirmation.kind === "employee" ? "employee record" : confirmation.kind}?`}</h2>
            <p id="hr-confirm-description" className="mt-2 text-[13px] leading-5 text-slate-600">
              <strong>{confirmation.kind === "job" ? confirmation.record.title : confirmation.kind === "job_history" ? confirmation.label : confirmation.record.name}</strong>
              {confirmation.kind === "job_history"
                ? " will be removed from the employee's active job timeline. Historical records remain retained in the database."
                : " will be marked inactive and retained in the database. This changes only record status; employment dates and existing references remain unchanged."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmation(null)} className="h-9 rounded-[8px] border border-slate-200 px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void confirmDeactivation()} className="h-9 rounded-[8px] bg-rose-600 px-3.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50">{busy ? "Saving…" : confirmation.kind === "job_history" ? "Delete entry" : "Deactivate"}</button>
            </div>
          </section>
        </ModalDialog>
      )}
    </div>
  );
}
