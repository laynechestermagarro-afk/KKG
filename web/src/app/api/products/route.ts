import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateProduct } from "@/lib/catalog-validation";
import { PRODUCT_COLUMNS, nextCode, priceToApi, productCodePrefix, productToApi, type HopePrice, type HopeProduct } from "@/lib/hope-rows";

const PRODUCT_RIGHTS = ["add_product", "edit_product", "delete_product"];
const SALES_READ_RIGHTS = ["add_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];

export async function GET(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const hasProductRights = await hasAnyRight(auth, [...PRODUCT_RIGHTS, "add_price", "edit_price", "delete_price"]);
  const hasSalesRights = await hasAnyRight(auth, SALES_READ_RIGHTS);
  if (!hasProductRights && !hasSalesRights) return NextResponse.json({ error: "You do not have product access." }, { status: 403 });
  const canSeeDeleted = auth.user.role !== "user" || await hasAnyRight(auth, ["edit_product"]);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const status = url.searchParams.get("status") ?? "Active";
  const { data, error } = await auth.admin.rpc("search_products", { p_query: query, p_include_deleted: status !== "Active" });
  if (error) return NextResponse.json({ error: "Could not load products." }, { status: 500 });
  const products = ((data ?? []) as HopeProduct[]).filter((row) => {
    if (status === "All") return canSeeDeleted || !row.is_deleted;
    if (status === "Inactive") return canSeeDeleted && row.is_deleted;
    return !row.is_deleted;
  }).map(productToApi);
  const { data: prices, error: priceError } = await auth.admin.from("pricehist").select("prodcode,effdate,unitprice,is_deleted").eq("is_deleted", false).order("effdate", { ascending: false });
  if (priceError) return NextResponse.json({ error: "Could not load current prices." }, { status: 500 });
  return NextResponse.json({ products, prices: ((prices ?? []) as HopePrice[]).map(priceToApi) });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_product"])) return NextResponse.json({ error: "You do not have permission to add products." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" ? body : {};
  let code = typeof payload.prod_code === "string" ? payload.prod_code.trim() : "";
  if (!code) {
    // HOPE product codes are a two-letter category plus four digits (AD0001).
    const prefix = productCodePrefix(typeof payload.description === "string" ? payload.description : "");
    const { data: existing } = await auth.admin.from("product").select("prodcode").ilike("prodcode", `${prefix}%`);
    code = nextCode((existing ?? []).map((row) => row.prodcode), prefix, 4);
  }
  const validated = validateProduct({ ...payload, prod_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  // The product table's triggers write the stamp and the audit_log row.
  const { data, error } = await auth.admin
    .from("product")
    .insert({ prodcode: validated.data.prod_code, description: validated.data.description, unit: validated.data.unit })
    .select(PRODUCT_COLUMNS)
    .single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That product code already exists. Try again." : "Could not create product." }, { status: error.code === "23505" ? 409 : 400 });
  return NextResponse.json({ product: productToApi(data as HopeProduct) }, { status: 201 });
}
