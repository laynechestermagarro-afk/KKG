import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, nextSequentialCode, validateEmployee } from "@/lib/hr-validation";

const SELECT_EMPLOYEE = "employee_code,full_name,hire_date,separation_date,is_deleted,stamp,created_at";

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

  let dbQuery = auth.admin.from("employee").select(SELECT_EMPLOYEE).order("employee_code");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const { data: employeeRows, error } = await dbQuery;
  if (error) return NextResponse.json({ error: "Could not load employees." }, { status: 500 });

  const today = new Date().toISOString().slice(0, 10);
  const { data: historyRows } = await auth.admin
    .from("employee_job_history")
    .select("employee_code,job_code,department_code,effective_date,job(title),department(name)")
    .eq("is_deleted", false)
    .lte("effective_date", today)
    .order("effective_date", { ascending: false });

  const assignmentByEmployee = new Map<string, {
    employee_code: string;
    job_code: string;
    department_code: string;
    job_title: string;
    department_name: string;
  }>();
  for (const row of historyRows ?? []) {
    if (assignmentByEmployee.has(row.employee_code)) continue;
    const jobRel = row.job as unknown as { title?: string } | { title?: string }[] | null;
    const deptRel = row.department as unknown as { name?: string } | { name?: string }[] | null;
    assignmentByEmployee.set(row.employee_code, {
      employee_code: row.employee_code,
      job_code: row.job_code,
      department_code: row.department_code,
      job_title: Array.isArray(jobRel) ? jobRel[0]?.title ?? "" : jobRel?.title ?? "",
      department_name: Array.isArray(deptRel) ? deptRel[0]?.name ?? "" : deptRel?.name ?? "",
    });
  }

  const employees = (employeeRows ?? []).filter((emp) => {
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
    const { data: existing } = await auth.admin.from("employee").select("employee_code");
    code = nextSequentialCode((existing ?? []).map((row) => row.employee_code), "E");
  }

  const validated = validateEmployee({ ...payload, employee_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("employee")
    .insert({ ...validated.data, stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}` })
    .select(SELECT_EMPLOYEE)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That employee number already exists." : "Could not create employee." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }

  await writeAudit(auth.admin, auth.user.id, "INSERT", "employee", data.employee_code, { full_name: data.full_name }).catch(() => undefined);
  return NextResponse.json({ employee: data }, { status: 201 });
}
