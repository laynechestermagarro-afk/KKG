import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateCustomer } from "@/lib/catalog-validation";
import { CUSTOMER_COLUMNS, customerToApi, type HopeCustomer } from "@/lib/hope-rows";

// Stamps and audit_log rows for customer changes are written by the customer
// table's triggers (trg_set_stamp, trg_audit_log), so these routes only change
// the row.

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
    .select(CUSTOMER_COLUMNS)
    .eq("custno", customerCode)
    .maybeSingle();
  if (error || !data || (data.is_deleted && !canSeeDeleted)) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }
  return NextResponse.json({ customer: customerToApi(data as HopeCustomer) });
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
      .select("custno,is_deleted")
      .eq("custno", customerCode)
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
        .from("sales")
        .select("transno")
        .eq("custno", customerCode)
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
      .update({ is_deleted: isDeleted })
      .eq("custno", customerCode)
      .select(CUSTOMER_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      // trg_check_children refuses a soft delete while active sales exist.
      const blocked = error?.code === "23503" || /active related record/i.test(error?.message ?? "");
      return NextResponse.json(
        { error: blocked ? "Cannot delete this customer because active sales transactions exist." : "Could not update customer status." },
        { status: blocked ? 409 : 404 },
      );
    }
    return NextResponse.json({ customer: customerToApi(data as HopeCustomer) });
  }
  if (!await hasAnyRight(auth, ["edit_customer"])) return NextResponse.json({ error: "You do not have permission to edit customers." }, { status: 403 });
  const validated = validateCustomer({ ...(body && typeof body === "object" ? body : {}), cust_no: customerCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin
    .from("customer")
    .update({ custname: validated.data.cust_name, address: validated.data.address, payterm: validated.data.pay_terms })
    .eq("custno", customerCode)
    .select(CUSTOMER_COLUMNS)
    .maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update customer." }, { status: error?.code === "23505" ? 409 : 404 });
  return NextResponse.json({ customer: customerToApi(data as HopeCustomer) });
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
