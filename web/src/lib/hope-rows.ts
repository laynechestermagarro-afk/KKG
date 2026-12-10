// Converts rows of the live HOPE tables (custno, prodcode, effdate, ...) to the
// field names the web app's API has always returned (cust_no, prod_code,
// eff_date, ...), so the screens keep one stable contract while the database
// keeps the HOPE column names. See supabase/archive/README.md.

export type HopeCustomer = { custno: string; custname: string | null; address: string | null; payterm: string | null; is_deleted: boolean; stamp: string | null };
export type HopeProduct = { prodcode: string; description: string | null; unit: string | null; is_deleted: boolean; stamp: string | null };
export type HopePrice = { prodcode: string; effdate: string; unitprice: number | string; is_deleted: boolean; stamp?: string | null };

export const CUSTOMER_COLUMNS = "custno,custname,address,payterm,is_deleted,stamp";
export const PRODUCT_COLUMNS = "prodcode,description,unit,is_deleted,stamp";
export const PRICE_COLUMNS = "prodcode,effdate,unitprice,is_deleted,stamp";

export function customerToApi(row: HopeCustomer) {
  return { cust_no: row.custno, cust_name: row.custname ?? "", address: row.address ?? "", pay_terms: row.payterm ?? "", is_deleted: row.is_deleted, stamp: row.stamp };
}

export function productToApi(row: HopeProduct) {
  return { prod_code: row.prodcode, description: row.description ?? "", unit: row.unit ?? "", is_deleted: row.is_deleted, stamp: row.stamp };
}

export function priceToApi(row: HopePrice) {
  return { prod_code: row.prodcode, eff_date: row.effdate, unit_price: Number(row.unitprice), is_deleted: row.is_deleted, stamp: row.stamp ?? null };
}

// Next code in a "<prefix><digits>" series, e.g. C0082 -> C0083.
export function nextCode(existing: (string | null | undefined)[], prefix: string, digits: number) {
  const pattern = new RegExp(`^${prefix}(\\d{${digits}})$`, "i");
  const max = existing.reduce((highest, code) => Math.max(highest, Number(code?.match(pattern)?.[1] ?? 0)), 0);
  return `${prefix}${String(max + 1).padStart(digits, "0")}`;
}

// HOPE product codes are a two-letter category plus four digits (AD0001).
// New products take their prefix from the first two letters of the description.
export function productCodePrefix(description: string) {
  const letters = description.toUpperCase().replace(/[^A-Z]/g, "");
  return letters.length >= 2 ? letters.slice(0, 2) : "PX";
}

// ---- Human Resources: department(deptcode, deptname), job(jobcode, jobdesc),
// employee(empno, lastname, firstname, gender, birthdate, hiredate, sepdate)
// and jobhistory(empno, jobcode, effdate, salary, deptcode). HOPE jobs have
// no department or description; a job's department comes from job history.

export type HopeDepartment = { deptcode: string; deptname: string | null; is_deleted: boolean; stamp: string | null };
export type HopeJob = { jobcode: string; jobdesc: string | null; is_deleted: boolean; stamp: string | null };
export type HopeEmployee = { empno: string; lastname: string | null; firstname: string | null; hiredate: string | null; sepdate: string | null; is_deleted: boolean; stamp: string | null };
export type HopeJobHistory = { empno: string; jobcode: string; effdate: string; salary: number | string; deptcode: string | null; is_deleted: boolean; stamp: string | null };

export const DEPARTMENT_COLUMNS = "deptcode,deptname,is_deleted,stamp";
export const JOB_COLUMNS = "jobcode,jobdesc,is_deleted,stamp";
export const EMPLOYEE_COLUMNS = "empno,lastname,firstname,hiredate,sepdate,is_deleted,stamp";
export const JOB_HISTORY_COLUMNS = "empno,jobcode,effdate,salary,deptcode,is_deleted,stamp";

export function departmentToApi(row: HopeDepartment) {
  return { department_code: row.deptcode, name: row.deptname ?? "", description: "", is_deleted: row.is_deleted, stamp: row.stamp };
}

export function jobToApi(row: HopeJob, departmentCode = "") {
  return { job_code: row.jobcode, title: row.jobdesc ?? "", department_code: departmentCode, description: "", is_deleted: row.is_deleted, stamp: row.stamp };
}

export function employeeFullName(row: { firstname?: string | null; lastname?: string | null }) {
  return [row.firstname, row.lastname].map((part) => part?.trim()).filter(Boolean).join(" ");
}

export function employeeToApi(row: HopeEmployee) {
  return { employee_code: row.empno, full_name: employeeFullName(row) || row.empno, hire_date: row.hiredate ?? "", separation_date: row.sepdate, is_deleted: row.is_deleted, stamp: row.stamp };
}

// "Maria Clara Santos" -> firstname "Maria Clara", lastname "Santos".
export function splitFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const lastname = parts.pop() ?? "";
  return { firstname: parts.join(" "), lastname };
}

// A job history row is keyed by (empno, jobcode, effdate); within one
// employee its id is "<jobcode>|<effdate>".
export function jobHistoryId(row: { jobcode: string; effdate: string }) {
  return `${row.jobcode}|${row.effdate}`;
}

export function parseJobHistoryId(id: string) {
  const [jobcode, effdate] = id.split("|");
  return jobcode && /^\d{4}-\d{2}-\d{2}$/.test(effdate ?? "") ? { jobcode, effdate } : null;
}

export function jobHistoryToApi(row: HopeJobHistory) {
  return { id: jobHistoryId(row), employee_code: row.empno, job_code: row.jobcode, department_code: row.deptcode ?? "", effective_date: row.effdate, salary: Number(row.salary), is_deleted: row.is_deleted, stamp: row.stamp };
}

// New department and job codes are made from their names, as the HOPE codes
// are (Accounting -> ACT style is not derivable, so ACC, then AC1, AC2, ...).
export function codeFromName(name: string, length: number, existing: (string | null | undefined)[]) {
  const taken = new Set(existing.filter(Boolean).map((code) => code!.toUpperCase()));
  const letters = name.toUpperCase().replace(/[^A-Z0-9]/g, "") || "X";
  const base = letters.slice(0, length);
  if (!taken.has(base)) return base;
  const stem = letters.slice(0, length - 1);
  for (let n = 1; n <= 9; n += 1) {
    if (!taken.has(`${stem}${n}`)) return `${stem}${n}`;
  }
  for (let n = 10; n < 10 ** (length - 1); n += 1) {
    const code = `${stem.slice(0, length - String(n).length)}${n}`;
    if (!taken.has(code)) return code;
  }
  return base;
}
