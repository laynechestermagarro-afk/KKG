import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, nextSequentialCode, validateDepartment } from "@/lib/hr-validation";

const SELECT_DEPT = "department_code,name,description,is_deleted,stamp,created_at";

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

  let dbQuery = auth.admin.from("department").select(SELECT_DEPT).order("department_code");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const { data, error } = await dbQuery;
  if (error) return NextResponse.json({ error: "Could not load departments." }, { status: 500 });

  const departments = (data ?? []).filter((row) =>
    !query || `${row.department_code} ${row.name} ${row.description ?? ""}`.toLowerCase().includes(query),
  );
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
    const { data: existing } = await auth.admin.from("department").select("department_code");
    code = nextSequentialCode((existing ?? []).map((row) => row.department_code), "D");
  }

  const validated = validateDepartment({ ...payload, department_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("department")
    .insert({ ...validated.data, stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}` })
    .select(SELECT_DEPT)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That department code already exists." : "Could not create department." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }

  await writeAudit(auth.admin, auth.user.id, "INSERT", "department", data.department_code, { name: data.name }).catch(() => undefined);
  return NextResponse.json({ department: data }, { status: 201 });
}
