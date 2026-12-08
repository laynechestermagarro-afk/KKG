import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { validateJob } from "@/lib/hr-validation";

const SELECT_JOB = "job_code,title,department_code,description,is_deleted,stamp,created_at";

export async function PATCH(request: Request, context: { params: Promise<{ jobCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { jobCode } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_job" : "edit_job";
    if (!await hasAnyRight(auth, [right])) {
      return NextResponse.json({ error: `You do not have permission to ${body.action} jobs.` }, { status: 403 });
    }
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin
      .from("job")
      .update({
        is_deleted: isDeleted,
        stamp: `${isDeleted ? "DELETED" : "RESTORED"} ${auth.user.full_name} ${new Date().toISOString()}`,
      })
      .eq("job_code", jobCode)
      .select(SELECT_JOB)
      .maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Could not update job status." }, { status: 404 });
    await writeAudit(auth.admin, auth.user.id, isDeleted ? "DELETE" : "RESTORE", "job", jobCode, { is_deleted: isDeleted }).catch(() => undefined);
    return NextResponse.json({ job: data });
  }

  if (!await hasAnyRight(auth, ["edit_job"])) {
    return NextResponse.json({ error: "You do not have permission to edit jobs." }, { status: 403 });
  }
  const validated = validateJob({ ...(body && typeof body === "object" ? body : {}), job_code: jobCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data: existingJob } = await auth.admin
    .from("job")
    .select("department_code")
    .eq("job_code", jobCode)
    .maybeSingle();
  if (!existingJob) return NextResponse.json({ error: "Job not found." }, { status: 404 });

  const { data: dept } = await auth.admin
    .from("department")
    .select("department_code,is_deleted")
    .eq("department_code", validated.data.department_code)
    .maybeSingle();
  if (!dept || (dept.is_deleted && dept.department_code !== existingJob.department_code)) {
    return NextResponse.json({ error: "Choose an active department for this job." }, { status: 400 });
  }

  const { data, error } = await auth.admin
    .from("job")
    .update({
      title: validated.data.title,
      department_code: validated.data.department_code,
      description: validated.data.description,
      stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}`,
    })
    .eq("job_code", jobCode)
    .select(SELECT_JOB)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update job." }, { status: 404 });
  await writeAudit(auth.admin, auth.user.id, "UPDATE", "job", jobCode, { title: data.title, department_code: data.department_code }).catch(() => undefined);
  return NextResponse.json({ job: data });
}
