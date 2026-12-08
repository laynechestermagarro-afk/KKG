import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { validateEmployee } from "@/lib/hr-validation";

const SELECT_EMPLOYEE = "employee_code,full_name,hire_date,separation_date,is_deleted,stamp,created_at";

export async function PATCH(request: Request, context: { params: Promise<{ employeeCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { employeeCode } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_employee" : "edit_employee";
    if (!await hasAnyRight(auth, [right])) {
      return NextResponse.json({ error: `You do not have permission to ${body.action} employees.` }, { status: 403 });
    }
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin
      .from("employee")
      .update({
        is_deleted: isDeleted,
        stamp: `${isDeleted ? "DELETED" : "RESTORED"} ${auth.user.full_name} ${new Date().toISOString()}`,
      })
      .eq("employee_code", employeeCode)
      .select(SELECT_EMPLOYEE)
      .maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Could not update employee status." }, { status: 404 });
    await writeAudit(auth.admin, auth.user.id, isDeleted ? "DELETE" : "RESTORE", "employee", employeeCode, { is_deleted: isDeleted }).catch(() => undefined);
    return NextResponse.json({ employee: data });
  }

  if (!await hasAnyRight(auth, ["edit_employee"])) {
    return NextResponse.json({ error: "You do not have permission to edit employees." }, { status: 403 });
  }
  const validated = validateEmployee({ ...(body && typeof body === "object" ? body : {}), employee_code: employeeCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("employee")
    .update({
      full_name: validated.data.full_name,
      hire_date: validated.data.hire_date,
      separation_date: validated.data.separation_date,
      stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}`,
    })
    .eq("employee_code", employeeCode)
    .select(SELECT_EMPLOYEE)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update employee." }, { status: 404 });
  await writeAudit(auth.admin, auth.user.id, "UPDATE", "employee", employeeCode, { full_name: data.full_name, separation_date: data.separation_date }).catch(() => undefined);
  return NextResponse.json({ employee: data });
}
