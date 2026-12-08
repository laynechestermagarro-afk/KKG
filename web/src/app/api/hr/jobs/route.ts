import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, nextSequentialCode, validateJob } from "@/lib/hr-validation";

const SELECT_JOB = "job_code,title,department_code,description,is_deleted,stamp,created_at";

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, [...HR_READ_RIGHTS])) {
    return NextResponse.json({ error: "You do not have Human Resources access." }, { status: 403 });
  }

  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_job"]);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const status = url.searchParams.get("status") ?? "Active";

  let dbQuery = auth.admin
    .from("job")
    .select(`${SELECT_JOB},department(name)`)
    .order("job_code");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const { data, error } = await dbQuery;
  if (error) return NextResponse.json({ error: "Could not load jobs." }, { status: 500 });

  const jobs = (data ?? []).filter((row) => {
    const dept = row.department as unknown as { name?: string } | { name?: string }[] | null;
    const deptName = Array.isArray(dept) ? dept[0]?.name ?? "" : dept?.name ?? "";
    return !query || `${row.job_code} ${row.title} ${row.description ?? ""} ${deptName}`.toLowerCase().includes(query);
  });
  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_job"])) {
    return NextResponse.json({ error: "You do not have permission to add jobs." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" ? body : {};
  let code = typeof payload.job_code === "string" ? payload.job_code.trim() : "";
  if (!code) {
    const { data: existing } = await auth.admin.from("job").select("job_code");
    code = nextSequentialCode((existing ?? []).map((row) => row.job_code), "J");
  }

  const validated = validateJob({ ...payload, job_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data: dept } = await auth.admin
    .from("department")
    .select("department_code,is_deleted")
    .eq("department_code", validated.data.department_code)
    .maybeSingle();
  if (!dept || dept.is_deleted) {
    return NextResponse.json({ error: "Choose an active department for this job." }, { status: 400 });
  }

  const { data, error } = await auth.admin
    .from("job")
    .insert({ ...validated.data, stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}` })
    .select(SELECT_JOB)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That job code already exists." : "Could not create job." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }

  await writeAudit(auth.admin, auth.user.id, "INSERT", "job", data.job_code, { title: data.title, department_code: data.department_code }).catch(() => undefined);
  return NextResponse.json({ job: data }, { status: 201 });
}
