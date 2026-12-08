import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validatePrice } from "@/lib/catalog-validation";

type Context = { params: Promise<{ productCode: string }> };
const selectPrice = "prod_code,eff_date,unit_price,is_deleted,stamp,created_at,updated_at";

export async function GET(_request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_product", "edit_product", "delete_product", "add_price", "edit_price", "delete_price"])) return NextResponse.json({ error: "You do not have price-history access." }, { status: 403 });
  const { productCode } = await context.params;
  const { data, error } = await auth.admin.from("price_hist").select(selectPrice).eq("prod_code", productCode).eq("is_deleted", false).order("eff_date", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load price history." }, { status: 500 });
  return NextResponse.json({ prices: data ?? [] });
}

export async function POST(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_price"])) return NextResponse.json({ error: "You do not have permission to add prices." }, { status: 403 });
  const { productCode } = await context.params;
  const body = await request.json().catch(() => null);
  const validated = validatePrice(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data: existing } = await auth.admin.from("price_hist").select("is_deleted").eq("prod_code", productCode).eq("eff_date", validated.data.eff_date).maybeSingle();
  if (existing && !existing.is_deleted) return NextResponse.json({ error: "A price already exists for that effective date." }, { status: 409 });
  const payload = { ...validated.data, is_deleted: false, stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}` };
  const { data, error } = existing
    ? await auth.admin.from("price_hist").update(payload).eq("prod_code", productCode).eq("eff_date", validated.data.eff_date).select(selectPrice).single()
    : await auth.admin.from("price_hist").insert({ ...payload, prod_code: productCode }).select(selectPrice).single();
  if (error || !data) return NextResponse.json({ error: error?.code === "23503" ? "Product not found." : "Could not add price." }, { status: error?.code === "23503" ? 404 : 400 });
  return NextResponse.json({ price: data }, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["edit_price"])) return NextResponse.json({ error: "You do not have permission to edit prices." }, { status: 403 });
  const { productCode } = await context.params;
  const body = await request.json().catch(() => null);
  const originalDate = typeof body?.original_eff_date === "string" ? body.original_eff_date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(originalDate)) return NextResponse.json({ error: "The price record could not be identified." }, { status: 400 });
  const validated = validatePrice(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  if (originalDate !== validated.data.eff_date) {
    const { data: duplicate } = await auth.admin.from("price_hist").select("eff_date").eq("prod_code", productCode).eq("eff_date", validated.data.eff_date).maybeSingle();
    if (duplicate) return NextResponse.json({ error: "A price record already exists for that effective date." }, { status: 409 });
  }
  const { data, error } = await auth.admin.from("price_hist").update({ ...validated.data, stamp: `EDITED ${auth.user.full_name} ${new Date().toISOString()}` }).eq("prod_code", productCode).eq("eff_date", originalDate).eq("is_deleted", false).select(selectPrice).maybeSingle();
  if (error || !data) return NextResponse.json({ error: error?.code === "23505" ? "A price record already exists for that effective date." : "Could not update price." }, { status: error?.code === "23505" ? 409 : 404 });
  return NextResponse.json({ price: data });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["delete_price"])) return NextResponse.json({ error: "You do not have permission to delete prices." }, { status: 403 });
  const { productCode } = await context.params;
  const { searchParams } = new URL(request.url);
  const effectiveDate = searchParams.get("effectiveDate") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) return NextResponse.json({ error: "The price record could not be identified." }, { status: 400 });
  const { data, error } = await auth.admin.from("price_hist").update({ is_deleted: true, stamp: `DELETED ${auth.user.full_name} ${new Date().toISOString()}` }).eq("prod_code", productCode).eq("eff_date", effectiveDate).eq("is_deleted", false).select(selectPrice).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not delete price." }, { status: 404 });
  return NextResponse.json({ price: data });
}
