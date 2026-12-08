import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const admin = createAdminClient();
  const { data: profile, error } = await admin.from("app_user").select("id,must_set_password,status,blocked").eq("id", user.id).maybeSingle();
  if (error || !profile) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (profile.must_set_password) {
    const { error: updateError } = await admin.from("app_user").update({ must_set_password: false }).eq("id", user.id);
    if (updateError) return NextResponse.json({ error: "Could not complete password setup." }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    canEnterWorkspace: !profile.blocked && profile.status === "Active",
    blocked: profile.blocked,
    status: profile.status,
  });
}
