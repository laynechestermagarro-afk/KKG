import { NextResponse } from "next/server";
import { requireAppUser, writeAudit } from "@/lib/auth/require-app-user";

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  const auth = await requireAppUser(["admin", "superadmin"]);
  if ("response" in auth) return auth.response;
  const { userId } = await context.params;
  const body = await request.json().catch(() => null);
  const { data: target, error: lookupError } = await auth.admin.from("app_user").select("id,role,status,blocked,full_name").eq("id", userId).maybeSingle();
  if (lookupError || !target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (auth.user.role === "admin" && target.role !== "user") return NextResponse.json({ error: "Admins can manage User accounts only." }, { status: 403 });

  const changes: Record<string, unknown> = {};
  if (body?.full_name !== undefined) {
    if (typeof body.full_name !== "string" || body.full_name.trim().length < 2 || body.full_name.trim().length > 100) return NextResponse.json({ error: "Enter a valid full name." }, { status: 400 });
    changes.full_name = body.full_name.trim();
  }
  if (body?.blocked !== undefined) {
    if (typeof body.blocked !== "boolean") return NextResponse.json({ error: "Invalid blocked state." }, { status: 400 });
    changes.blocked = body.blocked;
  }
  if (body?.approve === true) {
    if (auth.user.role !== "superadmin") return NextResponse.json({ error: "Only a Superadmin can approve accounts." }, { status: 403 });
    changes.status = "Active";
  }
  if (body?.role !== undefined) {
    if (auth.user.role !== "superadmin" || !["User", "Admin"].includes(body.role)) return NextResponse.json({ error: "Only a Superadmin can assign User or Admin roles." }, { status: 403 });
    changes.role = body.role === "Admin" ? "admin" : "user";
  }
  if (!Object.keys(changes).length) return NextResponse.json({ error: "No supported account changes were provided." }, { status: 400 });
  if (changes.status === "Active" && target.status === "Pending") changes.status_stamp = "APPROVED";
  const { error } = await auth.admin.from("app_user").update(changes).eq("id", userId);
  if (error) return NextResponse.json({ error: error.message.includes("last active superadmin") ? error.message : "Could not update account." }, { status: error.code === "23514" ? 409 : 500 });
  const before: Record<string, unknown> = target;
  const oldValues = Object.fromEntries(Object.keys(changes).filter((key) => key in before).map((key) => [key, before[key]]));
  try { await writeAudit(auth.admin, auth.user, "EDIT", "app_user", userId, changes, oldValues); }
  catch { return NextResponse.json({ error: "Account updated, but audit logging failed. Contact support." }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
