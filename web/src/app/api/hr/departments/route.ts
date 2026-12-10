import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, validateDepartment } from "@/lib/hr-validation";
import { DEPARTMENT_COLUMNS, codeFromName, departmentToApi, type HopeDepartment } from "@/lib/hope-rows";

// Live HOPE table department(deptcode, deptname). Its triggers write the
// stamp and audit_log rows. HOPE departments have no description column.

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, [...HR_READ_RIGHTS])) {
    return NextResponse.json({ error: "You do not have Human Resources access." }, { status: 403 });
  }

  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_department"]);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const status = url.searchParams.get("status") ?? "Active";

  let dbQuery = auth.admin.from("department").select(DEPARTMENT_COLUMNS).order("deptcode");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const { data, error } = await dbQuery;
  if (error) return NextResponse.json({ error: "Could not load departments." }, { status: 500 });

  const departments = ((data ?? []) as HopeDepartment[])
    .map(departmentToApi)
    .filter((row) => !query || `${row.department_code} ${row.name}`.toLowerCase().includes(query));
  return NextResponse.json({ departments });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_department"])) {
    return NextResponse.json({ error: "You do not have permission to add departments." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" ? body : {};
  let code = typeof payload.department_code === "string" ? payload.department_code.trim() : "";
  if (!code) {
    const { data: existing } = await auth.admin.from("department").select("deptcode");
    code = codeFromName(typeof payload.name === "string" ? payload.name : "", 3, (existing ?? []).map((row) => row.deptcode));
  }

  const validated = validateDepartment({ ...payload, department_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("department")
    .insert({ deptcode: validated.data.department_code, deptname: validated.data.name })
    .select(DEPARTMENT_COLUMNS)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That department code already exists." : "Could not create department." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }
  return NextResponse.json({ department: departmentToApi(data as HopeDepartment) }, { status: 201 });
}
