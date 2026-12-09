import { redirect } from "next/navigation";
import WorkspaceClient from "./workspace-client";
import { getAccessibleModules, type AppRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const roleLabels: Record<AppRole, "Superadmin" | "Admin" | "User"> = {
  superadmin: "Superadmin",
  admin: "Admin",
  user: "User",
};

export default async function HomePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    redirect("/login?setup=missing");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("app_user")
    .select("id,email,full_name,role,blocked,status,must_set_password")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) redirect("/login?account=unavailable");
  if (profile.blocked) redirect("/login?account=blocked");
  if (profile.status !== "Active") redirect("/login?account=pending");
  if (profile.must_set_password) redirect("/set-password?first=1");

  const role = profile.role as AppRole;
  const { data: permissionRows, error: permissionError } = await supabase
    .from("user_permission")
    .select("rights_catalogue(code)")
    .eq("app_user_id", user.id)
    .is("deleted_at", null);

  if (permissionError && role === "user") redirect("/login?account=unavailable");

  const grantedRights = (permissionRows ?? []).flatMap((row) => {
    const relation = row.rights_catalogue as unknown as { code: string } | { code: string }[] | null;
    if (Array.isArray(relation)) return relation.map((item) => item.code);
    return relation?.code ? [relation.code] : [];
  });

  return <WorkspaceClient
    role={roleLabels[role]}
    currentUser={{ name: profile.full_name, email: profile.email }}
    grantedRights={grantedRights}
    allowedModules={getAccessibleModules(role, grantedRights)}
  />;
}
