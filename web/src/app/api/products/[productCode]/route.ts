import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateProduct } from "@/lib/catalog-validation";
import { PRODUCT_COLUMNS, productToApi, type HopeProduct } from "@/lib/hope-rows";

// Stamps and audit_log rows are written by the product table's triggers.

export async function PATCH(request: Request, context: { params: Promise<{ productCode: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { productCode } = await context.params;
  const body = await request.json().catch(() => null);
  if (body?.action === "delete" || body?.action === "restore") {
    const right = body.action === "delete" ? "delete_product" : "edit_product";
    if (!await hasAnyRight(auth, [right])) return NextResponse.json({ error: `You do not have permission to ${body.action} products.` }, { status: 403 });
    const isDeleted = body.action === "delete";
    const { data, error } = await auth.admin.from("product").update({ is_deleted: isDeleted }).eq("prodcode", productCode).select(PRODUCT_COLUMNS).maybeSingle();
    if (error || !data) {
      // trg_check_children refuses a soft delete while active prices or sale lines exist.
      const blocked = error?.code === "23503" || /active related record/i.test(error?.message ?? "");
      return NextResponse.json({ error: blocked ? "Cannot delete this product because active prices or sales lines exist." : "Could not update product status." }, { status: blocked ? 409 : 404 });
    }
    return NextResponse.json({ product: productToApi(data as HopeProduct) });
  }
  if (!await hasAnyRight(auth, ["edit_product"])) return NextResponse.json({ error: "You do not have permission to edit products." }, { status: 403 });
  const validated = validateProduct({ ...(body && typeof body === "object" ? body : {}), prod_code: productCode });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin.from("product").update({ description: validated.data.description, unit: validated.data.unit }).eq("prodcode", productCode).select(PRODUCT_COLUMNS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update product." }, { status: error?.code === "23505" ? 409 : 404 });
  return NextResponse.json({ product: productToApi(data as HopeProduct) });
}
