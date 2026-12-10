import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { HR_READ_RIGHTS, validateJob } from "@/lib/hr-validation";
import { JOB_COLUMNS, codeFromName, jobToApi, type HopeJob } from "@/lib/hope-rows";
import { latestJobDepartments } from "@/lib/hr-queries";

// Live HOPE table job(jobcode, jobdesc). A HOPE job has no department of its
// own; the department shown is the one on the job's most recent job history
// row. Triggers write the stamp and audit_log rows.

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

  let dbQuery = auth.admin.from("job").select(JOB_COLUMNS).order("jobcode");
  if (!canSeeDeleted || status === "Active") {
    dbQuery = dbQuery.eq("is_deleted", false);
  } else if (status === "Inactive") {
    dbQuery = dbQuery.eq("is_deleted", true);
  }

  const [{ data, error }, departments] = await Promise.all([dbQuery, latestJobDepartments(auth.admin)]);
  if (error) return NextResponse.json({ error: "Could not load jobs." }, { status: 500 });

  const jobs = ((data ?? []) as HopeJob[])
    .map((row) => jobToApi(row, departments.get(row.jobcode) ?? ""))
    .filter((row) => !query || `${row.job_code} ${row.title}`.toLowerCase().includes(query));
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
    const { data: existing } = await auth.admin.from("job").select("jobcode");
    code = codeFromName(typeof payload.title === "string" ? payload.title : "", 4, (existing ?? []).map((row) => row.jobcode));
  }

  const validated = validateJob({ ...payload, job_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("job")
    .insert({ jobcode: validated.data.job_code, jobdesc: validated.data.title })
    .select(JOB_COLUMNS)
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "That job code already exists." : "Could not create job." },
      { status: error?.code === "23505" ? 409 : 400 },
    );
  }
  return NextResponse.json({ job: jobToApi(data as HopeJob, validated.data.department_code) }, { status: 201 });
}
