import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { validateDepartment } from "@/lib/hr-validation";

const SELECT_DEPT = "department_code,name,description,is_deleted,stamp,created_at";

export async function PATCH(request: Request, context: { params: Promise<{ deptCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { deptCode } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_department" : "edit_department";
    if (!await hasAnyRight(auth, [right])) {
      return NextResponse.json({ error: `You do not have permission to ${body.action} departments.` }, { status: 403 });
    }
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin
      .from("department")
      .update({
        is_deleted: isDeleted,
        stamp: `${isDeleted ? "DELETED" : "RESTORED"} ${auth.user.full_name} ${new Date().toISOString()}`,
      })
      .eq("department_code", deptCode)
      .select(SELECT_DEPT)
      .maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Could not update department status." }, { status: 404 });
    await writeAudit(auth.admin, auth.user.id, isDeleted ? "DELETE" : "RESTORE", "department", deptCode, { is_deleted: isDeleted }).catch(() => undefined);
    return NextResponse.json({ department: data });
  }

  if (!await hasAnyRight(auth, ["edit_department"])) {
    return NextResponse.json({ error: "You do not have permission to edit departments." }, { status: 403 });
  }
  const validated = validateDepartment({ ...(body && typeof body === "object" ? body : {}), department_code: deptCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("department")
    .update({
      name: validated.data.name,
      description: validated.data.description,
      stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}`,
    })
    .eq("department_code", deptCode)
    .select(SELECT_DEPT)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update department." }, { status: 404 });
  await writeAudit(auth.admin, auth.user.id, "UPDATE", "department", deptCode, { name: data.name }).catch(() => undefined);
  return NextResponse.json({ department: data });
}
