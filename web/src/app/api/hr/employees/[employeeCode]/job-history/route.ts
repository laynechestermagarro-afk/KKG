import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { validateJobHistory } from "@/lib/hr-validation";

type Context = { params: Promise<{ employeeCode: string }> };
const SELECT_HISTORY = "id,employee_code,job_code,department_code,effective_date,salary,is_deleted,stamp,created_at";

async function validateActiveJobAndDept(
  auth: { admin: ReturnType<typeof import("@/lib/supabase/admin").createAdminClient> },
  jobCode: string,
  departmentCode: string,
) {
  const { data: job } = await auth.admin
    .from("job")
    .select("job_code,is_deleted")
    .eq("job_code", jobCode)
    .maybeSingle();
  if (!job || job.is_deleted) return "Choose an active job.";

  const { data: dept } = await auth.admin
    .from("department")
    .select("department_code,is_deleted")
    .eq("department_code", departmentCode)
    .maybeSingle();
  if (!dept || dept.is_deleted) return "Choose an active department.";
  return null;
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["view_job_history"])) {
    return NextResponse.json({ error: "You do not have View Job History permission." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const { data, error } = await auth.admin
    .from("employee_job_history")
    .select(SELECT_HISTORY)
    .eq("employee_code", employeeCode)
    .eq("is_deleted", false)
    .order("effective_date", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load job history." }, { status: 500 });
  return NextResponse.json({ history: data ?? [] });
}

export async function POST(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to add job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const { data: employee } = await auth.admin
    .from("employee")
    .select("employee_code,hire_date,is_deleted")
    .eq("employee_code", employeeCode)
    .maybeSingle();
  if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const validated = validateJobHistory(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const fkError = await validateActiveJobAndDept(auth, validated.data.job_code, validated.data.department_code);
  if (fkError) return NextResponse.json({ error: fkError }, { status: 400 });

  const { data: existing } = await auth.admin
    .from("employee_job_history")
    .select("id,is_deleted")
    .eq("employee_code", employeeCode)
    .eq("effective_date", validated.data.effective_date)
    .maybeSingle();
  if (existing && !existing.is_deleted) {
    return NextResponse.json({ error: "A job history entry already exists for that effective date." }, { status: 409 });
  }

  const payload = {
    ...validated.data,
    is_deleted: false,
    stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}`,
  };

  const { data, error } = existing
    ? await auth.admin.from("employee_job_history").update(payload).eq("id", existing.id).select(SELECT_HISTORY).single()
    : await auth.admin.from("employee_job_history").insert({ ...payload, employee_code: employeeCode }).select(SELECT_HISTORY).single();
  if (error || !data) {
    return NextResponse.json({ error: "Could not add job history entry." }, { status: 400 });
  }

  await writeAudit(auth.admin, auth.user.id, "INSERT", "employee_job_history", String(data.id), {
    employee_code: employeeCode,
    effective_date: data.effective_date,
    job_code: data.job_code,
    department_code: data.department_code,
  }).catch(() => undefined);
  return NextResponse.json({ entry: data }, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["edit_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to edit job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "The job history entry could not be identified." }, { status: 400 });
  }

  const validated = validateJobHistory(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const fkError = await validateActiveJobAndDept(auth, validated.data.job_code, validated.data.department_code);
  if (fkError) return NextResponse.json({ error: fkError }, { status: 400 });

  const { data: duplicate } = await auth.admin
    .from("employee_job_history")
    .select("id")
    .eq("employee_code", employeeCode)
    .eq("effective_date", validated.data.effective_date)
    .neq("id", id)
    .maybeSingle();
  if (duplicate) {
    return NextResponse.json({ error: "A job history entry already exists for that effective date." }, { status: 409 });
  }

  const { data, error } = await auth.admin
    .from("employee_job_history")
    .update({
      ...validated.data,
      stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}`,
    })
    .eq("id", id)
    .eq("employee_code", employeeCode)
    .eq("is_deleted", false)
    .select(SELECT_HISTORY)
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "A job history entry already exists for that effective date." : "Could not update job history entry." },
      { status: error?.code === "23505" ? 409 : 404 },
    );
  }

  await writeAudit(auth.admin, auth.user.id, "UPDATE", "employee_job_history", String(data.id), {
    employee_code: employeeCode,
    effective_date: data.effective_date,
    job_code: data.job_code,
    department_code: data.department_code,
  }).catch(() => undefined);
  return NextResponse.json({ entry: data });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["delete_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to delete job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "The job history entry could not be identified." }, { status: 400 });
  }

  const { data, error } = await auth.admin
    .from("employee_job_history")
    .update({
      is_deleted: true,
      stamp: `DELETED ${auth.user.full_name} ${new Date().toISOString()}`,
    })
    .eq("id", id)
    .eq("employee_code", employeeCode)
    .eq("is_deleted", false)
    .select(SELECT_HISTORY)
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json({ error: "Could not delete job history entry." }, { status: 404 });
  }

  await writeAudit(auth.admin, auth.user.id, "DELETE", "employee_job_history", String(data.id), {
    employee_code: employeeCode,
    effective_date: data.effective_date,
  }).catch(() => undefined);
  return NextResponse.json({ entry: data });
}
