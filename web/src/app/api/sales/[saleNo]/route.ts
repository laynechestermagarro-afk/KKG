import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";
export async function PATCH(request: Request, { params }: { params: Promise<{ saleNo: string }> }) {
  const auth = await requireAppUser();
  if ("response" in auth) return auth.response;
  const { saleNo } = await params;
  const body = await request.json().catch(() => null);
  const restore = body?.action === "restore";
  if (!await hasAnyRight(auth, [restore ? "edit_sale" : "delete_sale"])) {
    return NextResponse.json({ error: "You do not have permission to change this sale status." }, { status: 403 });
  }
  const { data, error } = await auth.admin.rpc("set_sale_deleted", {
    p_actor: auth.user.id, p_sale_no: saleNo, p_deleted: !restore, p_actor_name: auth.user.full_name,
  });
  if (error || !data?.length) return NextResponse.json({ error: "Could not update the sale." }, { status: 404 });
  return NextResponse.json({ sale: data[0] });
}
