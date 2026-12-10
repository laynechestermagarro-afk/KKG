import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateJob } from "@/lib/hr-validation";
import { JOB_COLUMNS, jobToApi, type HopeJob } from "@/lib/hope-rows";

// Stamps and audit_log rows are written by the job table's triggers. HOPE jobs
// have no department or description column; only the title (jobdesc) changes.

export async function PATCH(request: Request, context: { params: Promise<{ jobCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { jobCode } = await context.params;
  const body = await request.json().catch(() => null);
  const departmentCode = typeof body?.department_code === "string" ? body.department_code : "";

  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_job" : "edit_job";
    if (!await hasAnyRight(auth, [right])) {
      return NextResponse.json({ error: `You do not have permission to ${body.action} jobs.` }, { status: 403 });
    }
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin
      .from("job")
      .update({ is_deleted: isDeleted })
      .eq("jobcode", jobCode)
      .select(JOB_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      const blocked = /active related record/i.test(error?.message ?? "");
      return NextResponse.json({ error: blocked ? "Cannot deactivate this job while active job history uses it." : "Could not update job status." }, { status: blocked ? 409 : 404 });
    }
    return NextResponse.json({ job: jobToApi(data as HopeJob, departmentCode) });
  }

  if (!await hasAnyRight(auth, ["edit_job"])) {
    return NextResponse.json({ error: "You do not have permission to edit jobs." }, { status: 403 });
  }
  const validated = validateJob({ ...(body && typeof body === "object" ? body : {}), job_code: jobCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("job")
    .update({ jobdesc: validated.data.title })
    .eq("jobcode", jobCode)
    .select(JOB_COLUMNS)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update job." }, { status: 404 });
  return NextResponse.json({ job: jobToApi(data as HopeJob, validated.data.department_code) });
}
