import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";

// A HOPE sale line is identified by (transno, prodcode), so the line "id" is
// its product code. Edit sends { id: <current prod_code>, prod_code, quantity };
// delete sends ?id=<prod_code>.
type DetailBody = { id?: unknown; prod_code?: unknown; quantity?: unknown };
async function mutate(request: Request, params: Promise<{ saleNo: string }>, action: "add" | "edit" | "delete") {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const right = action === "add" ? "add_sale_detail" : action === "edit" ? "edit_sale_detail" : "delete_sale_detail";
  if (!await hasAnyRight(auth, [right])) return NextResponse.json({ error: `You do not have permission to ${action} sale details.` }, { status: 403 });
  const { saleNo } = await params;
  const body = action === "delete" ? null : await request.json().catch(() => null) as DetailBody | null;
  if (action !== "delete" && (!body || typeof body.prod_code !== "string" || !Number.isInteger(body.quantity) || Number(body.quantity) < 1)) {
    return NextResponse.json({ error: "Choose a product and a whole quantity above zero." }, { status: 400 });
  }
  const lineId = action === "delete" ? new URL(request.url).searchParams.get("id") ?? "" : action === "edit" ? String(body?.id ?? "") : "";
  if ((action === "delete" || action === "edit") && !lineId.trim()) return NextResponse.json({ error: "A valid detail ID is required." }, { status: 400 });
  // mutate_sale_detail: supabase/migrations/20261209140000_sales_transaction_functions.sql
  const { data, error } = await auth.admin.rpc("mutate_sale_detail", {
    p_actor: auth.user.id, p_action: action, p_sale_no: saleNo,
    p_prod_code: action === "delete" ? lineId : body?.prod_code,
    p_quantity: action === "delete" ? null : body?.quantity,
    p_old_prod_code: action === "edit" ? lineId : null,
  });
  if (error) return NextResponse.json({ error: error.message.includes("effective price") ? "No product price was effective on the sales date." : error.message.includes("lower than payments") ? "The transaction total cannot be reduced below payments received." : error.message.includes("retain at least one") ? "A sale must retain at least one line item." : error.message.includes("already on this sale") ? "That product is already on this sale." : "Could not update this sale detail." }, { status: 400 });
  if (action === "delete") return NextResponse.json({ total: data?.[0]?.total });
  const prodCode = data?.[0]?.prod_code ?? body?.prod_code;
  const { data: line, error: lineError } = await auth.admin.from("salesdetail_amount").select("prodcode,description,unit,quantity,unitprice,amount").eq("transno", saleNo).eq("prodcode", prodCode).single();
  if (lineError || !line) return NextResponse.json({ error: "Sale detail changed but could not be reloaded." }, { status: 500 });
  const detail = { id: line.prodcode, prod_code: line.prodcode, quantity: Number(line.quantity), unit_price: Number(line.unitprice ?? 0), line_total: Number(line.amount ?? 0), product: { description: line.description, unit: line.unit } };
  return NextResponse.json({ detail, total: data?.[0]?.total }, { status: action === "add" ? 201 : 200 });
}
export async function POST(request: Request, context: { params: Promise<{ saleNo: string }> }) { return mutate(request, context.params, "add"); }
export async function PATCH(request: Request, context: { params: Promise<{ saleNo: string }> }) { return mutate(request, context.params, "edit"); }
export async function DELETE(request: Request, context: { params: Promise<{ saleNo: string }> }) { return mutate(request, context.params, "delete"); }
