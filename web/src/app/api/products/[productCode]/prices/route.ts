import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validatePrice } from "@/lib/catalog-validation";
import { PRICE_COLUMNS, priceToApi, type HopePrice } from "@/lib/hope-rows";

// Live HOPE table pricehist(effdate, prodcode, unitprice), keyed by
// (effdate, prodcode). Its triggers write the stamp and the audit_log row.

type Context = { params: Promise<{ productCode: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_product", "edit_product", "delete_product", "add_price", "edit_price", "delete_price"])) return NextResponse.json({ error: "You do not have price-history access." }, { status: 403 });
  const { productCode } = await context.params;
  const { data, error } = await auth.admin.from("pricehist").select(PRICE_COLUMNS).eq("prodcode", productCode).eq("is_deleted", false).order("effdate", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load price history." }, { status: 500 });
  return NextResponse.json({ prices: ((data ?? []) as HopePrice[]).map(priceToApi) });
}

export async function POST(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_price"])) return NextResponse.json({ error: "You do not have permission to add prices." }, { status: 403 });
  const { productCode } = await context.params;
  const body = await request.json().catch(() => null);
  const validated = validatePrice(body && typeof body === "object" ? body : {});
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { eff_date: effdate, unit_price: unitprice } = validated.data;
  const { data: existing } = await auth.admin.from("pricehist").select("is_deleted").eq("prodcode", productCode).eq("effdate", effdate).maybeSingle();
  if (existing && !existing.is_deleted) return NextResponse.json({ error: "A price already exists for that effective date." }, { status: 409 });
  // A soft-deleted price on the same date is restored with the new amount.
  const { data, error } = existing
    ? await auth.admin.from("pricehist").update({ unitprice, is_deleted: false }).eq("prodcode", productCode).eq("effdate", effdate).select(PRICE_COLUMNS).single()
    : await auth.admin.from("pricehist").insert({ prodcode: productCode, effdate, unitprice }).select(PRICE_COLUMNS).single();
  if (error || !data) return NextResponse.json({ error: error?.code === "23503" ? "Product not found." : "Could not add price." }, { status: error?.code === "23503" ? 404 : 400 });
  return NextResponse.json({ price: priceToApi(data as HopePrice) }, { status: 201 });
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
  const { eff_date: effdate, unit_price: unitprice } = validated.data;
  if (originalDate !== effdate) {
    const { data: duplicate } = await auth.admin.from("pricehist").select("effdate").eq("prodcode", productCode).eq("effdate", effdate).maybeSingle();
    if (duplicate) return NextResponse.json({ error: "A price record already exists for that effective date." }, { status: 409 });
  }
  const { data, error } = await auth.admin.from("pricehist").update({ effdate, unitprice }).eq("prodcode", productCode).eq("effdate", originalDate).eq("is_deleted", false).select(PRICE_COLUMNS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: error?.code === "23505" ? "A price record already exists for that effective date." : "Could not update price." }, { status: error?.code === "23505" ? 409 : 404 });
  return NextResponse.json({ price: priceToApi(data as HopePrice) });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["delete_price"])) return NextResponse.json({ error: "You do not have permission to delete prices." }, { status: 403 });
  const { productCode } = await context.params;
  const { searchParams } = new URL(request.url);
  const effectiveDate = searchParams.get("effectiveDate") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) return NextResponse.json({ error: "The price record could not be identified." }, { status: 400 });
  const { data, error } = await auth.admin.from("pricehist").update({ is_deleted: true }).eq("prodcode", productCode).eq("effdate", effectiveDate).eq("is_deleted", false).select(PRICE_COLUMNS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not delete price." }, { status: 404 });
  return NextResponse.json({ price: priceToApi(data as HopePrice) });
}
