import { NextResponse } from "next/server";
import { requireAppUser, type AppUser } from "@/lib/auth/require-app-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { SPRINT1_RIGHTS } from "@/lib/permissions";

async function targetFor(auth: { user: AppUser; admin: ReturnType<typeof createAdminClient> }, userId: string) {
  const { data } = await auth.admin.from("app_user").select("id,role").eq("id", userId).maybeSingle();
  if (!data || (auth.user.role === "admin" && data.role !== "user")) return null;
  return data;
}

export async function GET(_request: Request, context: { params: Promise<{ userId: string }> }) {
  const auth = await requireAppUser(["admin", "superadmin"]);
  if ("response" in auth) return auth.response;
  const { userId } = await context.params;
  if (!await targetFor(auth, userId)) return NextResponse.json({ error: "Account not found or not manageable." }, { status: 404 });
  const { data, error } = await auth.admin.from("user_permission").select("rights_catalogue(code)").eq("app_user_id", userId).is("deleted_at", null);
  if (error) return NextResponse.json({ error: "Could not load permissions." }, { status: 500 });
  const rights = (data ?? []).flatMap((row) => {
    const relation = row.rights_catalogue as unknown as { code: string } | { code: string }[] | null;
    return Array.isArray(relation) ? relation.map((item) => item.code) : relation?.code ? [relation.code] : [];
  });
  return NextResponse.json({ rights });
}

export async function PUT(request: Request, context: { params: Promise<{ userId: string }> }) {
  const auth = await requireAppUser(["admin", "superadmin"]);
  if ("response" in auth) return auth.response;
  const { userId } = await context.params;
  const target = await targetFor(auth, userId);
  if (!target) return NextResponse.json({ error: "Account not found or not manageable." }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.rights) || body.rights.some((code: unknown) => typeof code !== "string" || !(SPRINT1_RIGHTS as readonly string[]).includes(code))) return NextResponse.json({ error: "Invalid permission selection." }, { status: 400 });
  const selected = [...new Set(body.rights as string[])];
  const { error } = await auth.admin.rpc("replace_user_rights", { p_actor_id: auth.user.id, p_target_user_id: userId, p_right_codes: selected });
  if (error) return NextResponse.json({ error: "Could not save permissions. No changes were applied." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
