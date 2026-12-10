import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, validateEmployee } from "@/lib/hr-validation";
import { EMPLOYEE_COLUMNS, employeeToApi, nextCode, splitFullName, type HopeEmployee } from "@/lib/hope-rows";

// Live HOPE tables employee(empno, lastname, firstname, gender, birthdate,
// hiredate, sepdate) and jobhistory(empno, jobcode, effdate, salary, deptcode).
// Triggers write the stamp and audit_log rows.

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, [...HR_READ_RIGHTS])) {
    return NextResponse.json({ error: "You do not have Human Resources access." }, { status: 403 });
  }

  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_employee"]);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const status = url.searchParams.get("status") ?? "Active";

  let dbQuery = auth.admin.from("employee").select(EMPLOYEE_COLUMNS).order("empno");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const { data: employeeRows, error } = await dbQuery;
  if (error) return NextResponse.json({ error: "Could not load employees." }, { status: 500 });

  // Current assignment: each employee's latest active job history row on or before today.
  const today = new Date().toISOString().slice(0, 10);
  const { data: historyRows } = await auth.admin
    .from("jobhistory")
    .select("empno,jobcode,deptcode,effdate,job(jobdesc),department(deptname)")
    .eq("is_deleted", false)
    .lte("effdate", today)
    .order("effdate", { ascending: false })
    .limit(10000);

  const assignmentByEmployee = new Map<string, {
    employee_code: string;
    job_code: string;
    department_code: string;
    job_title: string;
    department_name: string;
  }>();
  for (const row of historyRows ?? []) {
    if (assignmentByEmployee.has(row.empno)) continue;
    const jobRel = row.job as unknown as { jobdesc?: string } | { jobdesc?: string }[] | null;
    const deptRel = row.department as unknown as { deptname?: string } | { deptname?: string }[] | null;
    assignmentByEmployee.set(row.empno, {
      employee_code: row.empno,
      job_code: row.jobcode,
      department_code: row.deptcode ?? "",
      job_title: Array.isArray(jobRel) ? jobRel[0]?.jobdesc ?? "" : jobRel?.jobdesc ?? "",
      department_name: Array.isArray(deptRel) ? deptRel[0]?.deptname ?? "" : deptRel?.deptname ?? "",
    });
  }

  const employees = ((employeeRows ?? []) as HopeEmployee[]).map(employeeToApi).filter((emp) => {
    const assignment = assignmentByEmployee.get(emp.employee_code);
    const haystack = `${emp.employee_code} ${emp.full_name} ${assignment?.department_name ?? ""} ${assignment?.job_title ?? ""}`.toLowerCase();
    return !query || haystack.includes(query);
  });

  const assignments = [...assignmentByEmployee.values()];
  return NextResponse.json({ employees, assignments });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_employee"])) {
    return NextResponse.json({ error: "You do not have permission to add employees." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" ? body : {};
  let code = typeof payload.employee_code === "string" ? payload.employee_code.trim() : "";
  if (!code) {
    // HOPE employee numbers are five digits: 00001, 00002, ...
    const { data: existing } = await auth.admin.from("employee").select("empno");
    code = nextCode((existing ?? []).map((row) => row.empno), "", 5);
  }

  const validated = validateEmployee({ ...payload, employee_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { firstname, lastname } = splitFullName(validated.data.full_name);

  const { data, error } = await auth.admin
    .from("employee")
    .insert({ empno: validated.data.employee_code, firstname, lastname, hiredate: validated.data.hire_date, sepdate: validated.data.separation_date })
    .select(EMPLOYEE_COLUMNS)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That employee number already exists." : "Could not create employee." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }
  return NextResponse.json({ employee: employeeToApi(data as HopeEmployee) }, { status: 201 });
}
