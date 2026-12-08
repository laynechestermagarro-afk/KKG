"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";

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

type DirectoryForm =
  | { kind: "department"; record: Department | null }
  | { kind: "job"; record: Job | null };

type StatusConfirmation =
  | { kind: "employee"; record: Employee }
  | { kind: "department"; record: Department }
  | { kind: "job"; record: Job };

const employeeAssignments = [
  { employeeCode: "E-001", departmentCode: "D-001", jobCode: "J-001" },
  { employeeCode: "E-002", departmentCode: "D-002", jobCode: "J-002" },
  { employeeCode: "E-003", departmentCode: "D-003", jobCode: "J-003" },
];

const initialDepartments: Department[] = [
  { code: "D-001", name: "Engineering", description: "Product engineering and technical operations.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "D-002", name: "Sales", description: "Customer relationships and commercial growth.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "D-003", name: "Finance", description: "Accounting, controls, and financial planning.", status: "Active", stamp: "EDITED · Admin · Nov 14, 2026" },
  { code: "D-004", name: "Operations", description: "Business operations and workplace services.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
];

const initialJobs: Job[] = [
  { code: "J-001", title: "Software Engineer", departmentCode: "D-001", description: "Build and maintain internal systems.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "J-002", title: "Sales Executive", departmentCode: "D-002", description: "Support customer accounts and sales activity.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "J-003", title: "Accountant", departmentCode: "D-003", description: "Maintain accurate financial records.", status: "Active", stamp: "EDITED · Admin · Nov 14, 2026" },
  { code: "J-004", title: "Operations Coordinator", departmentCode: "D-004", description: "Coordinate day-to-day operations.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "J-005", title: "Junior Developer", departmentCode: "D-001", description: "Early-career software development role.", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
];

const initialEmployees: Employee[] = [
  { code: "E-001", name: "Juan Reyes", hireDate: "2021-04-19", separationDate: "", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "E-002", name: "Maria Santos", hireDate: "2022-08-01", separationDate: "", status: "Active", stamp: "CREATED · System · Oct 1, 2026" },
  { code: "E-003", name: "Lea Cruz", hireDate: "2023-02-13", separationDate: "", status: "Active", stamp: "EDITED · Admin · Nov 14, 2026" },
  { code: "E-004", name: "García", hireDate: "2020-06-15", separationDate: "2025-12-31", status: "Inactive", stamp: "DEACTIVATED · Admin · Jan 2, 2026" },
];

const initialJobHistory: JobHistoryEntry[] = [
  { id: "JH-001", employeeCode: "E-001", jobCode: "J-005", departmentCode: "D-001", effectiveDate: "2021-04-19", salary: 52000, status: "Active", stamp: "CREATED · Admin · Apr 19, 2021" },
  { id: "JH-002", employeeCode: "E-001", jobCode: "J-001", departmentCode: "D-001", effectiveDate: "2023-02-01", salary: 72000, status: "Active", stamp: "CREATED · Admin · Feb 1, 2023" },
  { id: "JH-003", employeeCode: "E-001", jobCode: "J-001", departmentCode: "D-001", effectiveDate: "2025-01-01", salary: 84000, status: "Active", stamp: "EDITED · Admin · Jan 1, 2025" },
  { id: "JH-004", employeeCode: "E-002", jobCode: "J-002", departmentCode: "D-002", effectiveDate: "2022-08-01", salary: 62000, status: "Active", stamp: "CREATED · Admin · Aug 1, 2022" },
  { id: "JH-005", employeeCode: "E-002", jobCode: "J-002", departmentCode: "D-002", effectiveDate: "2024-01-01", salary: 68000, status: "Active", stamp: "EDITED · Admin · Jan 1, 2024" },
  { id: "JH-006", employeeCode: "E-003", jobCode: "J-003", departmentCode: "D-003", effectiveDate: "2023-02-13", salary: 70000, status: "Active", stamp: "CREATED · Admin · Feb 13, 2023" },
];

function nextCode(records: { code: string }[], prefix: string) {
  const lastNumber = records.reduce((highest, record) => {
    const number = Number(record.code.match(/\d+$/)?.[0] ?? 0);
    return Math.max(highest, number);
  }, 0);
  return `${prefix}-${String(lastNumber + 1).padStart(3, "0")}`;
}

function makeStamp(action: "CREATED" | "EDITED" | "DEACTIVATED" | "RESTORED", role: Role) {
  const actor = role === "Superadmin" ? "System" : "Admin";
  return `${action} · ${actor} · ${new Date().toLocaleString()}`;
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
    maximumFractionDigits: 0,
  }).format(amount);
}

function JobHistoryTimeline({
  employee,
  entries,
  jobs,
  departments,
  canView,
  canManage,
}: {
  employee: Employee;
  entries: JobHistoryEntry[];
  jobs: Job[];
  departments: Department[];
  canView: boolean;
  canManage: boolean;
}) {
  const visibleEntries = entries
    .filter((entry) => canManage || entry.status === "Active")
    .sort((left, right) => right.effectiveDate.localeCompare(left.effectiveDate));
  const currentEntry = visibleEntries.find((entry) => entry.status === "Active" && entry.effectiveDate <= localDateString());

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
      <header className="flex flex-col gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 id="job-history-title" className="text-[16px] font-bold text-slate-900">Job history</h3>
          <p className="mt-1 text-[12px] text-slate-500">Effective-dated roles and compensation for {employee.name}.</p>
        </div>
        <span className="w-fit rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-[#1d4ed8]">{visibleEntries.length} {visibleEntries.length === 1 ? "record" : "records"}</span>
      </header>
      {visibleEntries.length ? (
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

            return (
              <li key={entry.id} className="relative pb-5 pl-9 last:pb-0">
                <span aria-hidden="true" className={`absolute left-[1px] top-6 z-10 h-3.5 w-3.5 rounded-full ring-4 ring-white ${isCurrent ? "bg-blue-600" : "bg-slate-300"}`}/>
                <article aria-label={`${isCurrent ? "Current role" : changeLabel}: ${job?.title ?? "Job title unavailable"}`} className={`rounded-xl border p-4 sm:p-5 ${isCurrent ? "border-blue-200 bg-blue-50/50 shadow-[0_4px_14px_rgba(37,99,235,.06)]" : entry.status === "Inactive" ? "border-slate-200 bg-slate-50/80" : "border-slate-100 bg-white"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-slate-600">Effective {formatEmployeeDate(entry.effectiveDate)}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isCurrent && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-bold text-blue-800">Current</span>}
                      {(!isCurrent || changeLabel !== "Assignment update") && <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isScheduled ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"}`}>{changeLabel}</span>}
                      {canManage && <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${entry.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"}`}>{entry.status}</span>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h4 className="text-[15px] font-bold text-slate-900">{job?.title ?? "Job title unavailable"}</h4>
                      <p className="mt-1 text-[13px] text-slate-600">{department?.name ?? "Department unavailable"}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-slate-500">Salary</p>
                      <p className="mt-1 text-[16px] font-bold tabular-nums text-slate-900">{formatSalary(entry.salary)}</p>
                    </div>
                  </div>
                  {canManage && <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">Last activity · {entry.stamp}</p>}
                </article>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="px-5 py-10 text-center">
          <p className="text-[14px] font-semibold text-slate-800">No job history recorded</p>
          <p className="mt-1 text-[12px] text-slate-500">History entries will appear here when they are available.</p>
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
}: {
  activeTab: HRTab;
  onTabChange: (tab: HRTab) => void;
  role: Role;
  canViewJobHistory: boolean;
}) {
  const [departments, setDepartments] = useState(initialDepartments);
  const [jobs, setJobs] = useState(initialJobs);
  const [employees, setEmployees] = useState(initialEmployees);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Active" | "Inactive" | "All">("Active");
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [employeeRecordFilter, setEmployeeRecordFilter] = useState<"Active" | "Inactive" | "All">("Active");
  const [employmentFilter, setEmploymentFilter] = useState<"Current" | "Separated" | "All">("All");
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string | null>(null);
  const [employeeForm, setEmployeeForm] = useState<{ record: Employee | null } | null>(null);
  const [employeeFormError, setEmployeeFormError] = useState("");
  const [form, setForm] = useState<DirectoryForm | null>(null);
  const [formError, setFormError] = useState("");
  const [confirmation, setConfirmation] = useState<StatusConfirmation | null>(null);
  const [notice, setNotice] = useState("");
  const [dialogTriggerElement, setDialogTriggerElement] = useState<HTMLElement | null>(null);
  const canManage = role !== "User";
  const isDepartmentView = activeTab === "Departments";
  const isJobView = activeTab === "Jobs";
  const isEmployeeView = activeTab === "Employees";
  const recordName = isDepartmentView ? "department" : "job";
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const normalizedEmployeeQuery = employeeQuery.trim().toLocaleLowerCase();

  const visibleDepartments = departments.filter((department) => {
    const matchesStatus = canManage ? statusFilter === "All" || department.status === statusFilter : department.status === "Active";
    const matchesQuery = [department.code, department.name, department.description]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
    return matchesStatus && matchesQuery;
  });
  const visibleJobs = jobs.filter((job) => {
    const departmentName = departments.find((department) => department.code === job.departmentCode)?.name ?? "";
    const matchesStatus = canManage ? statusFilter === "All" || job.status === statusFilter : job.status === "Active";
    const matchesQuery = [job.code, job.title, job.description, departmentName]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
    return matchesStatus && matchesQuery;
  });
  const activeDepartments = departments.filter((department) => department.status === "Active").length;
  const activeJobs = jobs.filter((job) => job.status === "Active").length;
  const assignedPeople = employeeAssignments.length;
  const foundSelectedEmployee = employees.find((employee) => employee.code === selectedEmployeeCode);
  const selectedEmployee = foundSelectedEmployee && (canManage || (foundSelectedEmployee.status === "Active" && !foundSelectedEmployee.separationDate))
    ? foundSelectedEmployee
    : null;
  const selectedAssignment = selectedEmployee
    ? employeeAssignments.find((assignment) => assignment.employeeCode === selectedEmployee.code)
    : undefined;
  const selectedHistory = selectedEmployee
    ? initialJobHistory
      .filter((entry) => entry.employeeCode === selectedEmployee.code && entry.status === "Active" && entry.effectiveDate <= localDateString())
      .sort((left, right) => right.effectiveDate.localeCompare(left.effectiveDate))[0]
    : undefined;
  const selectedDepartment = selectedHistory
    ? departments.find((department) => department.code === selectedHistory.departmentCode)
    : selectedAssignment
      ? departments.find((department) => department.code === selectedAssignment.departmentCode)
      : undefined;
  const selectedJob = selectedHistory
    ? jobs.find((job) => job.code === selectedHistory.jobCode)
    : selectedAssignment
      ? jobs.find((job) => job.code === selectedAssignment.jobCode)
      : undefined;
  const activeEmployeeRecords = employees.filter((employee) => employee.status === "Active").length;
  const inactiveEmployeeRecords = employees.length - activeEmployeeRecords;
  const currentEmployees = employees.filter((employee) => !employee.separationDate).length;
  const separatedEmployees = employees.filter((employee) => Boolean(employee.separationDate)).length;
  const visibleEmployees = employees.filter((employee) => {
    if (!canManage && (employee.status !== "Active" || employee.separationDate)) return false;
    if (canManage && employeeRecordFilter !== "All" && employee.status !== employeeRecordFilter) return false;
    if (canManage && employmentFilter !== "All") {
      const employmentStatus = employee.separationDate ? "Separated" : "Current";
      if (employmentStatus !== employmentFilter) return false;
    }
    const assignment = employeeAssignments.find((item) => item.employeeCode === employee.code);
    const departmentName = departments.find((item) => item.code === assignment?.departmentCode)?.name ?? "";
    const jobTitle = jobs.find((item) => item.code === assignment?.jobCode)?.title ?? "";
    return `${employee.code} ${employee.name} ${departmentName} ${jobTitle}`
      .toLocaleLowerCase()
      .includes(normalizedEmployeeQuery);
  });
  const employeeEmptyTitle = employees.length === 0
    ? "No employee records yet"
    : !canManage && !normalizedEmployeeQuery
      ? "No current employees available"
      : "No employees match your search or filters";
  const employeeEmptyDescription = employees.length === 0
    ? "Add an employee to start building the directory."
    : !canManage && !normalizedEmployeeQuery
      ? "There are no active employee records without a separation date in this preview."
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
  const totalCount = canManage
    ? recordCount
    : isDepartmentView ? activeDepartments : activeJobs;
  const heading = isDepartmentView ? "Departments" : isJobView ? "Jobs" : selectedEmployee ? "Employee profile" : "Employees";
  const description = isDepartmentView
    ? "Organize teams and keep department records consistent."
    : isJobView
      ? "Define job titles and their home departments."
      : selectedEmployee
        ? "Review essential employee details and current assignment."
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

  function saveEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employeeForm) return;

    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const hireDate = String(values.get("hireDate") ?? "");
    const separationDate = String(values.get("separationDate") ?? "");
    const isEditing = employeeForm.record !== null;

    if (!name) {
      setEmployeeFormError("Enter an employee name before saving.");
      return;
    }
    if (!hireDate) {
      setEmployeeFormError("Choose a hire date before saving.");
      return;
    }
    if (separationDate && separationDate < hireDate) {
      setEmployeeFormError("The separation date cannot be before the hire date.");
      return;
    }

    const record: Employee = {
      code: employeeForm.record?.code ?? nextCode(employees, "E"),
      name,
      hireDate,
      separationDate,
      status: employeeForm.record?.status ?? "Active",
      stamp: makeStamp(isEditing ? "EDITED" : "CREATED", role),
    };
    setEmployees((current) => employeeForm.record
      ? current.map((employee) => employee.code === employeeForm.record?.code ? record : employee)
      : [record, ...current]);
    setNotice(`${record.name} was ${isEditing ? "updated" : "added"}.`);
    setEmployeeForm(null);
    setEmployeeFormError("");
    if (!isEditing) {
      setEmployeeQuery("");
      setEmployeeRecordFilter("Active");
      setEmploymentFilter("All");
    }
  }

  function restoreEmployee(record: Employee) {
    setEmployees((current) => current.map((employee) => employee.code === record.code
      ? { ...employee, status: "Active", stamp: makeStamp("RESTORED", role) }
      : employee));
    setNotice(`${record.name} was restored. Employment dates were not changed.`);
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

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const values = new FormData(event.currentTarget);
    const isEditing = form.record !== null;

    if (form.kind === "department") {
      const name = String(values.get("name") ?? "").trim();
      if (!name) {
        setFormError("Enter a department name before saving.");
        return;
      }
      const record: Department = {
        code: form.record?.code ?? nextCode(departments, "D"),
        name,
        description: String(values.get("description") ?? "").trim(),
        status: form.record?.status ?? "Active",
        stamp: makeStamp(isEditing ? "EDITED" : "CREATED", role),
      };
      setDepartments((current) => form.record
        ? current.map((department) => department.code === form.record?.code ? record : department)
        : [record, ...current]);
      setNotice(`${record.name} was ${isEditing ? "updated" : "added"}.`);
    } else {
      const title = String(values.get("title") ?? "").trim();
      const departmentCode = String(values.get("departmentCode") ?? "");
      if (!title) {
        setFormError("Enter a job title before saving.");
        return;
      }
      if (!departments.some((department) => department.code === departmentCode && department.status === "Active")) {
        setFormError("Choose an active department for this job.");
        return;
      }
      const record: Job = {
        code: form.record?.code ?? nextCode(jobs, "J"),
        title,
        departmentCode,
        description: String(values.get("description") ?? "").trim(),
        status: form.record?.status ?? "Active",
        stamp: makeStamp(isEditing ? "EDITED" : "CREATED", role),
      };
      setJobs((current) => form.record
        ? current.map((job) => job.code === form.record?.code ? record : job)
        : [record, ...current]);
      setNotice(`${record.title} was ${isEditing ? "updated" : "added"}.`);
    }

    if (!isEditing) {
      setQuery("");
      setStatusFilter("Active");
    }
    closeForm();
  }

  function restoreDepartment(record: Department) {
    setDepartments((current) => current.map((department) => department.code === record.code
      ? { ...department, status: "Active", stamp: makeStamp("RESTORED", role) }
      : department));
    setNotice(`${record.name} was restored.`);
  }

  function restoreJob(record: Job) {
    setJobs((current) => current.map((job) => job.code === record.code
      ? { ...job, status: "Active", stamp: makeStamp("RESTORED", role) }
      : job));
    setNotice(`${record.title} was restored.`);
  }

  function confirmDeactivation() {
    if (!confirmation) return;
    if (confirmation.kind === "employee") {
      const record = confirmation.record;
      setEmployees((current) => current.map((employee) => employee.code === record.code
        ? { ...employee, status: "Inactive", stamp: makeStamp("DEACTIVATED", role) }
        : employee));
      setNotice(`${record.name}'s record was deactivated. Employment dates were not changed.`);
    } else if (confirmation.kind === "department") {
      const record = confirmation.record;
      setDepartments((current) => current.map((department) => department.code === record.code
        ? { ...department, status: "Inactive", stamp: makeStamp("DEACTIVATED", role) }
        : department));
      setNotice(`${record.name} was deactivated.`);
    } else {
      const record = confirmation.record;
      setJobs((current) => current.map((job) => job.code === record.code
        ? { ...job, status: "Inactive", stamp: makeStamp("DEACTIVATED", role) }
        : job));
      setNotice(`${record.title} was deactivated.`);
    }
    setConfirmation(null);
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
        {canManage && isDepartmentView && (
          <button type="button" onClick={() => openForm("department")} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-lg leading-none">+</span>Add department
          </button>
        )}
        {canManage && isJobView && (
          <button type="button" onClick={() => openForm("job")} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-lg leading-none">+</span>Add job
          </button>
        )}
        {canManage && isEmployeeView && !selectedEmployee && (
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

      {notice && (
        <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800">
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss update" onClick={() => setNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>
      )}

      <div role="tablist" aria-label="Human Resources sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">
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
            className={`shrink-0 border-b-2 px-4 py-3.5 text-[13px] font-semibold transition ${activeTab === tab ? "border-[#2563eb] text-[#1d4ed8]" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div id="hr-panel" role="tabpanel" aria-labelledby={`hr-tab-${activeTab}`} tabIndex={0} className="space-y-5 outline-none">
        {activeTab === "Employees" ? selectedEmployee ? (
          <>
            <section className="overflow-hidden rounded-2xl border border-[#e7eaf0] bg-white shadow-[0_8px_24px_rgba(15,23,42,.04)]">
              <header className="flex flex-col gap-4 border-b border-slate-100 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-center gap-4">
                  <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-[18px] font-bold text-[#1d4ed8] ring-1 ring-blue-100">{employeeInitials(selectedEmployee.name)}</span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Employment record</p>
                    <h2 className="mt-1 truncate text-[21px] font-bold tracking-tight text-slate-900 sm:text-[23px]">{selectedEmployee.name}</h2>
                    <p className="mt-1 text-[12px] text-slate-500">{selectedEmployee.code}</p>
                    <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${selectedEmployee.separationDate ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                      {selectedEmployee.separationDate ? "Separated" : "Current employee"}
                    </span>
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <button type="button" onClick={() => openEmployeeForm(selectedEmployee)} className="h-10 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit profile</button>
                    {selectedEmployee.status === "Active" ? (
                      <button type="button" onClick={() => openConfirmation({ kind: "employee", record: selectedEmployee })} className="h-10 rounded-[8px] border border-rose-200 bg-white px-3.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">Deactivate record</button>
                    ) : (
                      <button type="button" onClick={() => restoreEmployee(selectedEmployee)} className="h-10 rounded-[8px] border border-emerald-200 bg-white px-3.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">Restore record</button>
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
                    {canManage && <div><dt className="text-[11px] font-semibold text-slate-500">Record status</dt><dd className="mt-1"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${selectedEmployee.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"}`}>{selectedEmployee.status}</span></dd></div>}
                    {canManage && <div><dt className="text-[11px] font-semibold text-slate-500">Last activity</dt><dd className="mt-1 text-[12px] leading-5 text-slate-700">{selectedEmployee.stamp}</dd></div>}
                  </dl>
                </section>
                <section aria-labelledby="employee-assignment-title" className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 sm:p-5">
                  <h3 id="employee-assignment-title" className="text-[14px] font-bold text-slate-900">{selectedEmployee.separationDate ? "Most recent assignment" : "Current assignment"}</h3>
                  {selectedAssignment ? (
                    <dl className="mt-4 space-y-4">
                      <div><dt className="text-[11px] font-semibold text-slate-500">Job title</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{selectedJob?.title ?? "No active job title"}</dd></div>
                      <div><dt className="text-[11px] font-semibold text-slate-500">Department</dt><dd className="mt-1 text-[13px] font-medium text-slate-800">{selectedDepartment?.name ?? "No active department"}</dd></div>
                    </dl>
                  ) : <p className="mt-4 text-[12px] leading-5 text-slate-600">{selectedEmployee.separationDate ? "No job assignment is recorded in this preview." : "No current job assignment is recorded in this preview."}</p>}
                </section>
              </div>
            </section>
            <JobHistoryTimeline
              employee={selectedEmployee}
              entries={initialJobHistory.filter((entry) => entry.employeeCode === selectedEmployee.code)}
              jobs={jobs}
              departments={departments}
              canView={canViewJobHistory}
              canManage={canManage}
            />
          </>
        ) : (
          <>
            <section aria-label="Employee summary" className={`grid gap-3 ${canManage ? "sm:grid-cols-3" : "sm:grid-cols-1"}`}>
              {canManage ? (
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
                  <p className="text-[12px] font-semibold text-slate-500">Current employees</p>
                  <p className="mt-2 text-[28px] font-bold tracking-tight text-emerald-700">{visibleEmployees.length}</p>
                  <p className="mt-1 text-[12px] text-slate-500">Active records without a separation date</p>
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

              {canManage ? (
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 xl:flex-row xl:items-center xl:justify-between">
                  <div role="group" aria-label="Filter employee records by record status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                    {(["Active", "Inactive", "All"] as const).map((filter) => {
                      const count = filter === "All" ? employees.length : filter === "Active" ? activeEmployeeRecords : inactiveEmployeeRecords;
                      return <button key={filter} type="button" aria-pressed={employeeRecordFilter === filter} onClick={() => setEmployeeRecordFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${employeeRecordFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{filter}<span className="ml-1.5 opacity-70">{count}</span></button>;
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">Employment</span>
                    <div role="group" aria-label="Filter employees by employment status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                      {(["Current", "Separated", "All"] as const).map((filter) => {
                        const count = filter === "All" ? employees.length : filter === "Current" ? currentEmployees : separatedEmployees;
                        return <button key={filter} type="button" aria-pressed={employmentFilter === filter} onClick={() => setEmploymentFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${employmentFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{filter}<span className="ml-1.5 opacity-70">{count}</span></button>;
                      })}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">Showing <strong className="text-slate-800">{visibleEmployees.length}</strong> of {employees.length} records</p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
                  <p className="text-[12px] text-slate-500">Read-only preview · current employees only</p>
                  <p className="text-[12px] text-slate-500">Showing <strong className="text-slate-800">{visibleEmployees.length}</strong> employees</p>
                </div>
              )}

              <div className="overflow-x-auto">
                {visibleEmployees.length > 0 ? (
                  <table className={`w-full text-left ${canManage ? "min-w-[1080px]" : "min-w-[720px]"}`}>
                    <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500">
                      <th className="px-5">Employee</th><th className="px-4">Department</th><th className="px-4">Job title</th><th className="px-4">Hire date</th><th className="px-4">Employment</th>
                      {canManage && <><th className="px-4">Record status</th><th className="px-4">Last activity</th></>}<th className="px-5 text-right">Actions</th>
                    </tr></thead>
                    <tbody>{visibleEmployees.map((employee) => {
                      const assignment = employeeAssignments.find((item) => item.employeeCode === employee.code);
                      const department = departments.find((item) => item.code === assignment?.departmentCode);
                      const job = jobs.find((item) => item.code === assignment?.jobCode);
                      return (
                        <tr key={employee.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${employee.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                          <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{employee.name}</span><span className="mt-0.5 block text-[12px] text-slate-500">{employee.code}</span></td>
                          <td className="px-4 py-3 text-slate-600">{department?.name ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{job?.title ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{formatEmployeeDate(employee.hireDate)}</td>
                          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${employee.separationDate ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{employee.separationDate ? `Separated · ${formatEmployeeDate(employee.separationDate)}` : "Current"}</span></td>
                          {canManage && <><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${employee.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"}`}>{employee.status}</span></td><td className="px-4 py-3 text-[12px] text-slate-500">{employee.stamp}</td></>}
                          <td className="px-5 py-3"><div className="flex items-center justify-end gap-1">
                            <button type="button" aria-label={`View profile for ${employee.name}`} onClick={() => setSelectedEmployeeCode(employee.code)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">View profile</button>
                            {canManage && <><button type="button" aria-label={`Edit ${employee.name}`} onClick={() => openEmployeeForm(employee)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>{employee.status === "Active" ? <button type="button" aria-label={`Deactivate ${employee.name}`} onClick={() => openConfirmation({ kind: "employee", record: employee })} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button> : <button type="button" aria-label={`Restore ${employee.name}`} onClick={() => restoreEmployee(employee)} className="rounded-[7px] px-2.5 py-2 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}</>}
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
                    {canManage && (employees.length === 0
                      ? <button type="button" onClick={() => openEmployeeForm()} className="mt-4 h-10 rounded-[8px] bg-[#2563eb] px-3.5 text-[12px] font-bold text-white hover:bg-[#1d4ed8]">Add first employee</button>
                      : <button type="button" onClick={() => { setEmployeeQuery(""); setEmployeeRecordFilter("All"); setEmploymentFilter("All"); }} className="mt-4 h-10 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50">Clear search and filters</button>)}
                  </div>
                )}
              </div>
              <div className="border-t border-slate-100 px-5 py-3 text-[11px] leading-5 text-slate-500">A separation date describes employment; record status controls soft deletion. Changes are preview-only and reset when you leave Human Resources or refresh.</div>
            </section>
          </>
        ) : (
          <>
            <section aria-label={`${heading} summary`} className={`grid gap-3 ${canManage ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {canManage ? (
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
                <p className="mt-1 text-[12px] text-slate-500">Based on the employee preview</p>
              </article>
            </section>

            {!canManage && <p className="text-[12px] text-slate-500">Read-only preview. Only active records are shown.</p>}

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
                {canManage ? (
                  <div role="group" aria-label={`Filter ${isDepartmentView ? "departments" : "jobs"} by status`} className="flex w-fit rounded-[9px] border border-slate-200 p-1">
                    {filterNames.map((filter) => (
                      <button key={filter} type="button" aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)} className={`h-9 rounded-[7px] px-3 text-[12px] font-semibold transition ${statusFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                        {filter}<span className="ml-1.5 opacity-70">{counts[filter]}</span>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-[12px] font-semibold text-slate-500">Active records only</p>}
                <p className="text-[12px] text-slate-500">Showing <strong className="text-slate-800">{visibleCount}</strong> of {canManage && statusFilter !== "All" ? counts[statusFilter] : totalCount}</p>
              </div>

              <div className="overflow-x-auto">
                {visibleCount > 0 ? (
                  isDepartmentView ? (
                    <table className="w-full min-w-[860px] text-left">
                      <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500"><th className="px-5">Department</th><th className="px-4">Description</th><th className="px-4">Employees</th><th className="px-4">Status</th><th className="px-4">Last activity</th>{canManage && <th className="px-5 text-right">Actions</th>}</tr></thead>
                      <tbody>{visibleDepartments.map((department) => (
                        <tr key={department.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${department.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                          <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{department.name}</span><span className="mt-0.5 block text-[12px] text-slate-500">{department.code}</span></td>
                          <td className="max-w-[260px] px-4 py-3 text-slate-600">{department.description || "No description"}</td>
                          <td className="px-4 py-3 text-slate-700">{employeeAssignments.filter((assignment) => assignment.departmentCode === department.code).length}</td>
                          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${department.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{department.status}</span></td>
                          <td className="px-4 py-3 text-[12px] text-slate-500">{department.stamp}</td>
                          {canManage && <td className="px-5 py-3"><div className="flex items-center justify-end gap-1"><button type="button" aria-label={`Edit ${department.name}`} onClick={() => openForm("department", department)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>{department.status === "Active" ? <button type="button" aria-label={`Deactivate ${department.name}`} onClick={() => openConfirmation({ kind: "department", record: department })} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button> : <button type="button" aria-label={`Restore ${department.name}`} onClick={() => restoreDepartment(department)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}</div></td>}
                        </tr>
                      ))}</tbody>
                    </table>
                  ) : (
                    <table className="w-full min-w-[860px] text-left">
                      <thead><tr className="h-12 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-[.08em] text-slate-500"><th className="px-5">Job title</th><th className="px-4">Department</th><th className="px-4">Employees</th><th className="px-4">Status</th><th className="px-4">Last activity</th>{canManage && <th className="px-5 text-right">Actions</th>}</tr></thead>
                      <tbody>{visibleJobs.map((job) => {
                        const department = departments.find((item) => item.code === job.departmentCode);
                        return (
                          <tr key={job.code} className={`min-h-[68px] border-t border-slate-100 text-[13px] ${job.status === "Inactive" ? "bg-slate-50/70" : "hover:bg-slate-50/50"}`}>
                            <td className="px-5 py-3"><span className="block font-semibold text-slate-800">{job.title}</span><span className="mt-0.5 block text-[12px] text-slate-500">{job.code}{job.description ? ` · ${job.description}` : ""}</span></td>
                            <td className="px-4 py-3 text-slate-700">{department?.name ?? "Unassigned"}</td>
                            <td className="px-4 py-3 text-slate-700">{employeeAssignments.filter((assignment) => assignment.jobCode === job.code).length}</td>
                            <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${job.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{job.status}</span></td>
                            <td className="px-4 py-3 text-[12px] text-slate-500">{job.stamp}</td>
                            {canManage && <td className="px-5 py-3"><div className="flex items-center justify-end gap-1"><button type="button" aria-label={`Edit ${job.title}`} onClick={() => openForm("job", job)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>{job.status === "Active" ? <button type="button" aria-label={`Deactivate ${job.title}`} onClick={() => openConfirmation({ kind: "job", record: job })} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Deactivate</button> : <button type="button" aria-label={`Restore ${job.title}`} onClick={() => restoreJob(job)} className="rounded-[7px] px-2.5 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Restore</button>}</div></td>}
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )
                ) : (
                  <div className="px-5 py-12 text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100"><DirectoryEmptyIcon kind={isDepartmentView ? "department" : "job"}/></span>
                    <p className="mt-3 text-[14px] font-semibold text-slate-800">{recordCount === 0 ? `No ${recordName} records yet` : !canManage && totalCount === 0 ? `No active ${recordName}s available` : `No ${recordName}s match your search`}</p>
                    <p className="mt-1 text-[12px] text-slate-500">{recordCount === 0 ? `Add a ${recordName} to start building this directory.` : !canManage && totalCount === 0 ? `There are no active ${recordName} records available in this preview.` : "Try another search or status filter."}</p>
                    <div className="mt-4 flex justify-center gap-2">
                      {recordCount === 0 && canManage ? <button type="button" onClick={() => openForm(isDepartmentView ? "department" : "job")} className="h-9 rounded-[8px] bg-[#2563eb] px-3.5 text-[11px] font-bold text-white hover:bg-[#1d4ed8]">{isDepartmentView ? "Add first department" : "Add first job"}</button> : (query.trim() || (canManage && statusFilter !== "All")) ? <button type="button" onClick={() => { setQuery(""); setStatusFilter("All"); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Clear search and filters</button> : null}
                    </div>
                  </div>
                )}
              </div>
              <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">Directory changes are preview-only and reset when you leave Human Resources or refresh. Job records intentionally exclude salary details.</div>
            </section>
          </>
        )}
      </div>

      {employeeForm && (
        <ModalDialog role="dialog" labelledBy="employee-form-title" onDismiss={closeEmployeeForm} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form onSubmit={saveEmployee} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Human resources</p>
                <h2 id="employee-form-title" className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{employeeForm.record ? "Edit employee" : "Add employee"}</h2>
                <p className="mt-1 text-[12px] text-slate-500">Changes are kept in this preview only.</p>
              </div>
              <button type="button" aria-label="Close employee form" onClick={closeEmployeeForm} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {employeeFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2.5 text-[12px] font-medium text-rose-700">{employeeFormError}</p>}
              <label className="block text-[12px] font-semibold text-slate-700">
                Employee number
                <input readOnly value={employeeForm.record?.code ?? nextCode(employees, "E")} className={`${inputClass} bg-slate-50`}/>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">Assigned automatically and cannot be changed.</span>
              </label>
              <label className="block text-[12px] font-semibold text-slate-700">
                Employee name
                <input key={employeeForm.record?.code ?? "new-employee"} name="name" required autoFocus defaultValue={employeeForm.record?.name ?? ""} onChange={() => setEmployeeFormError("")} placeholder="Enter full name" className={inputClass}/>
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
              <button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[11px] font-bold text-white hover:bg-[#1d4ed8]">{employeeForm.record ? "Save changes" : "Create employee"}</button>
            </footer>
          </form>
        </ModalDialog>
      )}

      {form && (
        <ModalDialog role="dialog" labelledBy="hr-form-title" onDismiss={closeForm} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form onSubmit={saveRecord} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{form.kind === "department" ? "Organization structure" : "Role catalog"}</p>
                <h2 id="hr-form-title" className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{form.record ? `Edit ${form.kind}` : `Add ${form.kind}`}</h2>
                <p className="mt-1 text-[12px] text-slate-500">Changes are kept in this preview only.</p>
              </div>
              <button type="button" aria-label={`Close ${form.kind} form`} onClick={closeForm} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {formError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2.5 text-[12px] font-medium text-rose-700">{formError}</p>}
              <label className="block text-[12px] font-semibold text-slate-700">
                {form.kind === "department" ? "Department code" : "Job code"}
                <input readOnly value={form.kind === "department" ? form.record?.code ?? nextCode(departments, "D") : form.record?.code ?? nextCode(jobs, "J")} className={`${inputClass} bg-slate-50`}/>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">Assigned automatically and cannot be changed.</span>
              </label>
              {form.kind === "department" ? (
                <>
                  <label className="block text-[12px] font-semibold text-slate-700">Department name
                    <input key={form.record?.code ?? "new-department"} name="name" required autoFocus defaultValue={form.record?.name ?? ""} onChange={() => setFormError("")} placeholder="e.g. Customer Support" className={inputClass}/>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Description <span className="font-normal text-slate-500">(optional)</span>
                    <textarea name="description" rows={3} defaultValue={form.record?.description ?? ""} placeholder="Describe the department's purpose" className={`${inputClass} h-auto min-h-[88px] resize-y py-2.5`}/>
                  </label>
                </>
              ) : (
                <>
                  <label className="block text-[12px] font-semibold text-slate-700">Job title
                    <input key={form.record?.code ?? "new-job"} name="title" required autoFocus defaultValue={form.record?.title ?? ""} onChange={() => setFormError("")} placeholder="e.g. Operations Coordinator" className={inputClass}/>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Department
                    <select name="departmentCode" required defaultValue={form.record?.departmentCode ?? ""} onChange={() => setFormError("")} className={inputClass}>
                      <option value="" disabled>Select a department</option>
                      {departments.filter((department) => department.status === "Active" || department.code === (form.kind === "job" ? form.record?.departmentCode : "")).map((department) => <option key={department.code} value={department.code}>{department.name}</option>)}
                    </select>
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-700">Description <span className="font-normal text-slate-500">(optional)</span>
                    <textarea name="description" rows={3} defaultValue={form.record?.description ?? ""} placeholder="Describe the role's responsibilities" className={`${inputClass} h-auto min-h-[88px] resize-y py-2.5`}/>
                  </label>
                </>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeForm} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[11px] font-bold text-white hover:bg-[#1d4ed8]">{form.record ? "Save changes" : `Create ${form.kind}`}</button>
            </footer>
          </form>
        </ModalDialog>
      )}

      {confirmation && (
        <ModalDialog role="alertdialog" labelledBy="hr-confirm-title" describedBy="hr-confirm-description" onDismiss={() => setConfirmation(null)} returnFocusElement={dialogTriggerElement} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <section className="w-full max-w-[420px] rounded-[15px] border border-white/70 bg-white p-5 shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <p className="text-[9px] font-bold uppercase tracking-[.14em] text-rose-700">Confirm status change</p>
            <h2 id="hr-confirm-title" className="mt-2 text-[18px] font-bold text-slate-900">Deactivate {confirmation.kind === "employee" ? "employee record" : confirmation.kind}?</h2>
            <p id="hr-confirm-description" className="mt-2 text-[13px] leading-5 text-slate-600"><strong>{confirmation.kind === "job" ? confirmation.record.title : confirmation.record.name}</strong> will be marked inactive and retained in this preview. This changes only record status; employment dates and existing references remain unchanged.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmation(null)} className="h-9 rounded-[8px] border border-slate-200 px-3.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={confirmDeactivation} className="h-9 rounded-[8px] bg-rose-600 px-3.5 text-[11px] font-bold text-white hover:bg-rose-700">Deactivate</button>
            </div>
          </section>
        </ModalDialog>
      )}
    </div>
  );
}
