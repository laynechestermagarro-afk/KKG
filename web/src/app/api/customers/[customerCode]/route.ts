import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateCustomer } from "@/lib/catalog-validation";

export async function PATCH(request: Request, context: { params: Promise<{ customerCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { customerCode } = await context.params;
  const body = await request.json().catch(() => null);
  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_customer" : "edit_customer";
    if (!await hasAnyRight(auth, [right])) return NextResponse.json({ error: `You do not have permission to ${body.action} customers.` }, { status: 403 });
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin.from("customer").update({ is_deleted: isDeleted, stamp: `${isDeleted ? "DELETED" : "RESTORED"} ${auth.user.full_name} ${new Date().toISOString()}` }).eq("cust_no", customerCode).select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at").maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Could not update customer status." }, { status: error?.code === "23503" ? 409 : 404 });
    return NextResponse.json({ customer: data });
  }
  if (!await hasAnyRight(auth, ["edit_customer"])) return NextResponse.json({ error: "You do not have permission to edit customers." }, { status: 403 });
  const validated = validateCustomer({ ...(body && typeof body === "object" ? body : {}), cust_no: customerCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin.from("customer").update({ cust_name: validated.data.cust_name, address: validated.data.address, pay_terms: validated.data.pay_terms, stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}` }).eq("cust_no", customerCode).select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update customer." }, { status: error?.code === "23505" ? 409 : 404 });
  return NextResponse.json({ customer: data });
}
