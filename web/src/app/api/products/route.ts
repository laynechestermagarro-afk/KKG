import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
import { validateProduct } from "@/lib/catalog-validation";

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
  const products = ((data ?? []) as { is_deleted: boolean }[]).filter((row) => {
    if (status === "All") return canSeeDeleted || !row.is_deleted;
    if (status === "Inactive") return canSeeDeleted && row.is_deleted;
    return !row.is_deleted;
  });
  const { data: prices, error: priceError } = await auth.admin.from("price_hist").select("prod_code,eff_date,unit_price,is_deleted").eq("is_deleted", false).order("eff_date", { ascending: false });
  if (priceError) return NextResponse.json({ error: "Could not load current prices." }, { status: 500 });
  return NextResponse.json({ products, prices: prices ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["add_product"])) return NextResponse.json({ error: "You do not have permission to add products." }, { status: 403 });
  const body = await request.json().catch(() => null);
  let code = typeof body?.prod_code === "string" ? body.prod_code.trim() : "";
  if (!code) {
    const { data } = await auth.admin.from("product").select("prod_code");
    const next = (data ?? []).reduce((max, row) => Math.max(max, Number(row.prod_code.match(/^P-(\d+)$/i)?.[1] ?? 0)), 0) + 1;
    code = `P-${String(next).padStart(3, "0")}`;
  }
  const validated = validateProduct({ ...(body && typeof body === "object" ? body : {}), prod_code: code });
  if ("error" in validated) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.admin.from("product").insert({ ...validated.data, stamp: `CREATED ${auth.user.full_name} ${new Date().toISOString()}` }).select("prod_code,description,unit,is_deleted,stamp,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That product code already exists. Try again." : "Could not create product." }, { status: error.code === "23505" ? 409 : 400 });
  return NextResponse.json({ product: data }, { status: 201 });
}
