import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateDepartment } from "@/lib/hr-validation";
import { DEPARTMENT_COLUMNS, departmentToApi, type HopeDepartment } from "@/lib/hope-rows";

// Stamps and audit_log rows are written by the department table's triggers.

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
      .update({ is_deleted: isDeleted })
      .eq("deptcode", deptCode)
      .select(DEPARTMENT_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      const blocked = /active related record/i.test(error?.message ?? "");
      return NextResponse.json({ error: blocked ? "Cannot deactivate this department while active job history uses it." : "Could not update department status." }, { status: blocked ? 409 : 404 });
    }
    return NextResponse.json({ department: departmentToApi(data as HopeDepartment) });
  }

  if (!await hasAnyRight(auth, ["edit_department"])) {
    return NextResponse.json({ error: "You do not have permission to edit departments." }, { status: 403 });
  }
  const validated = validateDepartment({ ...(body && typeof body === "object" ? body : {}), department_code: deptCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("department")
    .update({ deptname: validated.data.name })
    .eq("deptcode", deptCode)
    .select(DEPARTMENT_COLUMNS)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update department." }, { status: 404 });
  return NextResponse.json({ department: departmentToApi(data as HopeDepartment) });
}
