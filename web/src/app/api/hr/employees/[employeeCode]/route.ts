import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateEmployee } from "@/lib/hr-validation";
import { EMPLOYEE_COLUMNS, employeeToApi, splitFullName, type HopeEmployee } from "@/lib/hope-rows";

// Stamps and audit_log rows are written by the employee table's triggers.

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
      .update({ is_deleted: isDeleted })
      .eq("empno", employeeCode)
      .select(EMPLOYEE_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      const blocked = /active related record/i.test(error?.message ?? "");
      return NextResponse.json({ error: blocked ? "Cannot deactivate this employee while active job history or sales exist." : "Could not update employee status." }, { status: blocked ? 409 : 404 });
    }
    return NextResponse.json({ employee: employeeToApi(data as HopeEmployee) });
  }

  if (!await hasAnyRight(auth, ["edit_employee"])) {
    return NextResponse.json({ error: "You do not have permission to edit employees." }, { status: 403 });
  }
  const validated = validateEmployee({ ...(body && typeof body === "object" ? body : {}), employee_code: employeeCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { firstname, lastname } = splitFullName(validated.data.full_name);

  const { data, error } = await auth.admin
    .from("employee")
    .update({ firstname, lastname, hiredate: validated.data.hire_date, sepdate: validated.data.separation_date })
    .eq("empno", employeeCode)
    .select(EMPLOYEE_COLUMNS)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update employee." }, { status: 404 });
  return NextResponse.json({ employee: employeeToApi(data as HopeEmployee) });
}
