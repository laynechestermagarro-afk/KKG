import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser, writeAudit } from "@/lib/auth/require-app-user";
import { validateCustomer } from "@/lib/catalog-validation";

const CUSTOMER_READ_RIGHTS = ["add_customer", "edit_customer", "delete_customer"];
const SALES_READ_RIGHTS = ["add_sale", "edit_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];

export async function GET(_request: Request, context: { params: Promise<{ customerCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  const hasCustomerRights = await hasAnyRight(auth, CUSTOMER_READ_RIGHTS);
  const hasSalesRights = await hasAnyRight(auth, SALES_READ_RIGHTS);
  if (!hasCustomerRights && !hasSalesRights) {
    return NextResponse.json({ error: "You do not have customer access." }, { status: 403 });
  }
  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_customer"]);
  const { customerCode } = await context.params;
  const { data, error } = await auth.admin
    .from("customer")
    .select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at")
    .eq("cust_no", customerCode)
    .maybeSingle();
  if (error || !data || (data.is_deleted && !canSeeDeleted)) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }
  return NextResponse.json({ customer: data });
}

export async function PATCH(request: Request, context: { params: Promise<{ customerCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  const { customerCode } = await context.params;
  const body = await request.json().catch(() => null);
  if (body?.action !== undefined && body.action !== "delete" && body.action !== "restore") {
    return NextResponse.json({ error: "Unsupported customer action." }, { status: 400 });
  }
  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_customer" : "edit_customer";
    if (!await hasAnyRight(auth, [right])) return NextResponse.json({ error: `You do not have permission to ${body.action} customers.` }, { status: 403 });
    const isDeleted = body.action === "delete";

    const { data: existing, error: existingError } = await auth.admin
      .from("customer")
      .select("cust_no,cust_name,is_deleted")
      .eq("cust_no", customerCode)
      .maybeSingle();
    if (existingError || !existing) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }
    if (existing.is_deleted === isDeleted) {
      return NextResponse.json(
        { error: isDeleted ? "Customer is already deleted." : "Customer is already active." },
        { status: 409 },
      );
    }

    if (isDeleted) {
      const { data: activeSales, error: salesError } = await auth.admin
        .from("sale")
        .select("sale_no")
        .eq("cust_no", customerCode)
        .eq("is_deleted", false)
        .limit(1);
      if (salesError) {
        return NextResponse.json({ error: "Could not verify customer sales records before deletion." }, { status: 500 });
      }
      if ((activeSales ?? []).length > 0) {
        return NextResponse.json(
          { error: "Cannot delete this customer because active sales transactions exist." },
          { status: 409 },
        );
      }
    }

    const { data, error } = await auth.admin
      .from("customer")
      .update({
        is_deleted: isDeleted,
        stamp: `${isDeleted ? "DELETED" : "RESTORED"} ${auth.user.full_name} ${new Date().toISOString()}`,
      })
      .eq("cust_no", customerCode)
      .select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at")
      .maybeSingle();
    if (error || !data) {
      return NextResponse.json(
        {
          error: error?.code === "23503"
            ? "Cannot delete this customer because active sales transactions exist."
            : "Could not update customer status.",
        },
        { status: error?.code === "23503" ? 409 : 404 },
      );
    }
    try {
      await writeAudit(auth.admin, auth.user.id, isDeleted ? "DELETE" : "RESTORE", "customer", data.cust_no, {
        is_deleted: isDeleted,
        cust_name: data.cust_name,
      });
    } catch {
      return NextResponse.json({ error: "Customer status updated, but audit logging failed. Contact support." }, { status: 500 });
    }
    return NextResponse.json({ customer: data });
  }
  if (!await hasAnyRight(auth, ["edit_customer"])) return NextResponse.json({ error: "You do not have permission to edit customers." }, { status: 403 });
  const validated = validateCustomer({ ...(body && typeof body === "object" ? body : {}), cust_no: customerCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin.from("customer").update({ cust_name: validated.data.cust_name, address: validated.data.address, pay_terms: validated.data.pay_terms, stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}` }).eq("cust_no", customerCode).select("cust_no,cust_name,address,pay_terms,is_deleted,stamp,created_at,updated_at").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update customer." }, { status: error?.code === "23505" ? 409 : 404 });
  try {
    await writeAudit(auth.admin, auth.user.id, "UPDATE", "customer", data.cust_no, {
      cust_name: data.cust_name,
      address: data.address,
      pay_terms: data.pay_terms,
    });
  } catch {
    return NextResponse.json({ error: "Customer updated, but audit logging failed. Contact support." }, { status: 500 });
  }
  return NextResponse.json({ customer: data });
}

export async function DELETE() {
  const auth = await requireAppUser();
  if ("response" in auth && auth.response) return auth.response;
  if (!await hasAnyRight(auth, ["delete_customer"])) {
    return NextResponse.json({ error: "You do not have permission to delete customers." }, { status: 403 });
  }
  return NextResponse.json(
    { error: "Hard deleting customers is not permitted. Use soft delete via PATCH." },
    { status: 405 },
  );
}
