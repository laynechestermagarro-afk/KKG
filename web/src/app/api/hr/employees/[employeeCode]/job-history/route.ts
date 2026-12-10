import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateJobHistory } from "@/lib/hr-validation";
import { JOB_HISTORY_COLUMNS, jobHistoryToApi, parseJobHistoryId, type HopeJobHistory } from "@/lib/hope-rows";
import type { createAdminClient } from "@/lib/supabase/admin";

// Live HOPE table jobhistory(empno, jobcode, effdate, salary, deptcode), keyed
// by (empno, jobcode, effdate). An entry's id is "<jobcode>|<effdate>".
// Triggers write the stamp and audit_log rows.

type Context = { params: Promise<{ employeeCode: string }> };

async function validateActiveJobAndDept(admin: ReturnType<typeof createAdminClient>, jobCode: string, departmentCode: string) {
  const { data: job } = await admin.from("job").select("jobcode,is_deleted").eq("jobcode", jobCode).maybeSingle();
  if (!job || job.is_deleted) return "Choose an active job.";
  const { data: dept } = await admin.from("department").select("deptcode,is_deleted").eq("deptcode", departmentCode).maybeSingle();
  if (!dept || dept.is_deleted) return "Choose an active department.";
  return null;
}

// The UI keeps one entry per effective date for an employee.
async function findEntryOnDate(admin: ReturnType<typeof createAdminClient>, employeeCode: string, effdate: string) {
  const { data } = await admin.from("jobhistory").select("jobcode,effdate,is_deleted").eq("empno", employeeCode).eq("effdate", effdate);
  return data ?? [];
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["view_job_history"])) {
    return NextResponse.json({ error: "You do not have View Job History permission." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const { data, error } = await auth.admin
    .from("jobhistory")
    .select(JOB_HISTORY_COLUMNS)
    .eq("empno", employeeCode)
    .eq("is_deleted", false)
    .order("effdate", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load job history." }, { status: 500 });
  return NextResponse.json({ history: ((data ?? []) as HopeJobHistory[]).map(jobHistoryToApi) });
}

export async function POST(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to add job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const { data: employee } = await auth.admin.from("employee").select("empno").eq("empno", employeeCode).maybeSingle();
  if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const validated = validateJobHistory(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { job_code: jobcode, department_code: deptcode, effective_date: effdate, salary } = validated.data;

  const fkError = await validateActiveJobAndDept(auth.admin, jobcode, deptcode);
  if (fkError) return NextResponse.json({ error: fkError }, { status: 400 });

  const sameDate = await findEntryOnDate(auth.admin, employeeCode, effdate);
  if (sameDate.some((row) => !row.is_deleted)) {
    return NextResponse.json({ error: "A job history entry already exists for that effective date." }, { status: 409 });
  }

  // A soft-deleted row with the same key is restored with the new values.
  const restoring = sameDate.some((row) => row.jobcode === jobcode);
  const { data, error } = restoring
    ? await auth.admin.from("jobhistory").update({ salary, deptcode, is_deleted: false }).eq("empno", employeeCode).eq("jobcode", jobcode).eq("effdate", effdate).select(JOB_HISTORY_COLUMNS).single()
    : await auth.admin.from("jobhistory").insert({ empno: employeeCode, jobcode, effdate, salary, deptcode }).select(JOB_HISTORY_COLUMNS).single();
  if (error || !data) {
    return NextResponse.json({ error: "Could not add job history entry." }, { status: 400 });
  }
  return NextResponse.json({ entry: jobHistoryToApi(data as HopeJobHistory) }, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["edit_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to edit job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const body = await request.json().catch(() => null);
  const key = parseJobHistoryId(String(body?.id ?? ""));
  if (!key) {
    return NextResponse.json({ error: "The job history entry could not be identified." }, { status: 400 });
  }

  const validated = validateJobHistory(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { job_code: jobcode, department_code: deptcode, effective_date: effdate, salary } = validated.data;

  const fkError = await validateActiveJobAndDept(auth.admin, jobcode, deptcode);
  if (fkError) return NextResponse.json({ error: fkError }, { status: 400 });

  const sameDate = await findEntryOnDate(auth.admin, employeeCode, effdate);
  if (sameDate.some((row) => !row.is_deleted && !(row.jobcode === key.jobcode && row.effdate === key.effdate))) {
    return NextResponse.json({ error: "A job history entry already exists for that effective date." }, { status: 409 });
  }

  const { data, error } = await auth.admin
    .from("jobhistory")
    .update({ jobcode, effdate, salary, deptcode })
    .eq("empno", employeeCode)
    .eq("jobcode", key.jobcode)
    .eq("effdate", key.effdate)
    .eq("is_deleted", false)
    .select(JOB_HISTORY_COLUMNS)
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json(
      { error: error?.code === "23505" ? "A job history entry already exists for that job and effective date." : "Could not update job history entry." },
      { status: error?.code === "23505" ? 409 : 404 },
    );
  }
  return NextResponse.json({ entry: jobHistoryToApi(data as HopeJobHistory) });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["delete_job_history"])) {
    return NextResponse.json({ error: "You do not have permission to delete job history." }, { status: 403 });
  }

  const { employeeCode } = await context.params;
  const key = parseJobHistoryId(new URL(request.url).searchParams.get("id") ?? "");
  if (!key) {
    return NextResponse.json({ error: "The job history entry could not be identified." }, { status: 400 });
  }

  const { data, error } = await auth.admin
    .from("jobhistory")
    .update({ is_deleted: true })
    .eq("empno", employeeCode)
    .eq("jobcode", key.jobcode)
    .eq("effdate", key.effdate)
    .eq("is_deleted", false)
    .select(JOB_HISTORY_COLUMNS)
    .maybeSingle();
  if (error || !data) {
    return NextResponse.json({ error: "Could not delete job history entry." }, { status: 404 });
  }
  return NextResponse.json({ entry: jobHistoryToApi(data as HopeJobHistory) });
}
