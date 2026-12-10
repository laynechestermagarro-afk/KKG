import "server-only";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { buildAuditRow, type AuditActionInput, type AuditActor } from "@/lib/audit";

export type AppUser = { id: string; email: string; full_name: string; role: "superadmin" | "admin" | "user"; blocked: boolean; status: "Pending" | "Active" | "Inactive"; must_set_password: boolean };

export async function requireAppUser(roles?: AppUser["role"][]) {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) } as const;
  const admin = createAdminClient();
  const { data: profile, error } = await admin.from("app_user").select("id,email,full_name,role,blocked,status,must_set_password").eq("id", user.id).maybeSingle();
  if (error || !profile || profile.blocked || profile.status !== "Active" || profile.must_set_password) {
    return { response: NextResponse.json({ error: "An active account with completed password setup is required." }, { status: 403 }) } as const;
  }
  if (roles && !roles.includes(profile.role)) return { response: NextResponse.json({ error: "You do not have permission to perform this action." }, { status: 403 }) } as const;
  return { user: profile as AppUser, admin } as const;
}

export async function hasAnyRight(auth: { user: AppUser; admin: ReturnType<typeof createAdminClient> }, rightCodes: string[]) {
  if (auth.user.role === "admin" || auth.user.role === "superadmin") return true;
  const { data, error } = await auth.admin
    .from("user_permission")
    .select("rights_catalogue!inner(code)")
    .eq("app_user_id", auth.user.id)
    .is("deleted_at", null);
  if (error) return false;
  return (data ?? []).some((row) => {
    const relation = row.rights_catalogue as unknown as { code: string } | { code: string }[] | null;
    return (Array.isArray(relation) ? relation.map((item) => item.code) : relation ? [relation.code] : [])
      .some((code) => rightCodes.includes(code));
  });
}

export async function writeAudit(
  admin: ReturnType<typeof createAdminClient>,
  actor: AuditActor,
  action: AuditActionInput,
  tableName: string,
  recordKey: string,
  newValues: Record<string, unknown> | null = null,
  oldValues: Record<string, unknown> | null = null,
) {
  const { error } = await admin.from("audit_log").insert(buildAuditRow(actor, action, tableName, recordKey, newValues, oldValues));
  if (error) throw new Error("Could not record the account change in the audit log.");
}
