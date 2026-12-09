import { NextResponse } from "next/server";
import { requireAppUser, writeAudit } from "@/lib/auth/require-app-user";

export async function GET() {
  const auth = await requireAppUser(["admin", "superadmin"]);
  if ("response" in auth) return auth.response;
  let query = auth.admin.from("app_user").select("id,email,full_name,role,blocked,status,must_set_password,created_at,status_stamp").order("created_at", { ascending: false });
  if (auth.user.role === "admin") query = query.eq("role", "user");
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not load accounts." }, { status: 500 });
  return NextResponse.json({ users: (data ?? []).map((user) => ({ ...user, role: user.role === "superadmin" ? "Superadmin" : user.role === "admin" ? "Admin" : "User" })) });
}

export async function POST(request: Request) {
  const auth = await requireAppUser(["admin", "superadmin"]);
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const fullName = typeof body?.full_name === "string" ? body.full_name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body?.role === "Admin" && auth.user.role === "superadmin" ? "admin" : "user";
  if (fullName.length < 2 || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return NextResponse.json({ error: "Enter a valid name and email address." }, { status: 400 });
  const origin = new URL(request.url).origin;
  const { data, error } = await auth.admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName, must_set_password: true }, redirectTo: `${origin}/set-password?first=1` });
  if (error || !data.user) return NextResponse.json({ error: error?.message ?? "Could not send invitation." }, { status: 400 });
  const { error: updateError } = await auth.admin.from("app_user").update({ email, full_name: fullName, role, status: "Pending", must_set_password: true, status_stamp: "CREATED" }).eq("id", data.user.id);
  if (updateError) {
    await auth.admin.auth.admin.deleteUser(data.user.id);
    return NextResponse.json({ error: "Invitation could not be saved." }, { status: 500 });
  }
  try { await writeAudit(auth.admin, auth.user, "ADD", "app_user", data.user.id, { email, full_name: fullName, role, status: "Pending" }); }
  catch { await auth.admin.auth.admin.deleteUser(data.user.id); return NextResponse.json({ error: "Invitation could not be recorded." }, { status: 500 }); }
  return NextResponse.json({ id: data.user.id }, { status: 201 });
}
