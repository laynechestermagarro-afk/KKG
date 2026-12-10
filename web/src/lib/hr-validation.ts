import { isValidIsoDate } from "./date-bounds";

export const HR_READ_RIGHTS = [
  "add_job",
  "edit_job",
  "delete_job",
  "add_department",
  "edit_department",
  "delete_department",
  "add_employee",
  "edit_employee",
  "delete_employee",
  "view_job_history",
  "add_job_history",
  "edit_job_history",
  "delete_job_history",
] as const;

export function nextSequentialCode(existingCodes: readonly string[], prefix: string): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}-(\\d+)$`, "i");
  const max = existingCodes.reduce((highest, code) => {
    const match = code.match(pattern);
    return Math.max(highest, Number(match?.[1] ?? 0));
  }, 0);
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}

export function validateDepartment(input: Record<string, unknown>) {
  const code = typeof input.department_code === "string" ? input.department_code.trim() : "";
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  // HOPE department(deptcode varchar(3), deptname varchar(20)).
  if (code.length < 1 || code.length > 3) return { error: "Department code must be 1–3 characters." };
  if (name.length < 1 || name.length > 20) return { error: "Department name must be 1–20 characters." };
  if (description.length > 300) return { error: "Description must be 300 characters or fewer." };
  return { data: { department_code: code, name, description } };
}

export function validateJob(input: Record<string, unknown>) {
  const code = typeof input.job_code === "string" ? input.job_code.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const departmentCode = typeof input.department_code === "string" ? input.department_code.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  // HOPE job(jobcode varchar(4), jobdesc varchar(20)). A HOPE job has no
  // department of its own, so department_code is optional and not stored.
  if (code.length < 1 || code.length > 4) return { error: "Job code must be 1–4 characters." };
  if (title.length < 1 || title.length > 20) return { error: "Job title must be 1–20 characters." };
  if (departmentCode.length > 4) return { error: "Choose an active department." };
  if (description.length > 300) return { error: "Description must be 300 characters or fewer." };
  return { data: { job_code: code, title, department_code: departmentCode, description } };
}

export function validateEmployee(input: Record<string, unknown>) {
  const code = typeof input.employee_code === "string" ? input.employee_code.trim() : "";
  const fullName = typeof input.full_name === "string" ? input.full_name.trim() : "";
  const hireDate = typeof input.hire_date === "string" ? input.hire_date.trim() : "";
  const rawSeparation = typeof input.separation_date === "string" ? input.separation_date.trim() : "";
  const separationDate = rawSeparation ? rawSeparation : null;

  // HOPE employee(empno varchar(5), firstname varchar(15), lastname varchar(15)).
  // The full name is stored as firstname (all but the last word) + lastname.
  if (code.length < 1 || code.length > 5) return { error: "Employee number must be 1–5 characters." };
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const lastName = nameParts.at(-1) ?? "";
  const firstName = nameParts.slice(0, -1).join(" ");
  if (nameParts.length < 2) return { error: "Enter the employee's first and last name." };
  if (firstName.length > 15 || lastName.length > 15) return { error: "First and last name must each be 15 characters or fewer." };
  if (!isValidIsoDate(hireDate)) return { error: "Enter a valid hire date." };
  if (separationDate !== null) {
    if (!isValidIsoDate(separationDate)) return { error: "Enter a valid separation date." };
    if (separationDate < hireDate) return { error: "The separation date cannot be before the hire date." };
  }
  return { data: { employee_code: code, full_name: fullName, hire_date: hireDate, separation_date: separationDate } };
}

export function validateJobHistory(input: Record<string, unknown>) {
  const jobCode = typeof input.job_code === "string" ? input.job_code.trim() : "";
  const departmentCode = typeof input.department_code === "string" ? input.department_code.trim() : "";
  const effectiveDate = typeof input.effective_date === "string" ? input.effective_date.trim() : "";
  const salary = typeof input.salary === "number" ? input.salary : Number(input.salary);

  if (jobCode.length < 1 || jobCode.length > 4) return { error: "Choose an active job." };
  if (departmentCode.length < 1 || departmentCode.length > 4) return { error: "Choose an active department." };
  if (!isValidIsoDate(effectiveDate)) return { error: "Enter a valid effective date." };
  const cents = Math.round(salary * 100);
  if (!Number.isFinite(salary) || salary <= 0 || salary > 9999999999.99 || Math.abs(cents - salary * 100) > 1e-7) {
    return { error: "Salary must be a positive amount with no more than two decimal places." };
  }
  return { data: { job_code: jobCode, department_code: departmentCode, effective_date: effectiveDate, salary } };
}
