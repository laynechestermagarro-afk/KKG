import { NextResponse } from "next/server";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { parseAuditDateBound } from "@/lib/date-bounds";

export async function GET(request: Request) {
  const auth = await requireAppUser(["superadmin"]);
  if ("response" in auth) return auth.response;

  const url = new URL(request.url);
  const from = parseAuditDateBound(url.searchParams.get("from"));
  const to = parseAuditDateBound(url.searchParams.get("to"), true);
  if (from === undefined || to === undefined || (from && to && from >= to)) {
    return NextResponse.json({ error: "Enter a valid audit date range." }, { status: 400 });
  }

  const { data, error } = await auth.admin.rpc("search_audit_log", {
    p_from: from,
    p_to: to,
    p_user_id: null,
    p_entity: url.searchParams.get("entity") || null,
    p_action: url.searchParams.get("action") || null,
    p_search: url.searchParams.get("q") || null,
    p_limit: 1000,
    p_offset: 0,
  });
  if (error) return NextResponse.json({ error: "Could not load audit events." }, { status: 500 });

  const auditEvents = (data ?? []) as Array<{
    id: number | string;
    created_at: string;
    actor_email: string | null;
    actor_name: string | null;
    action: string | null;
    entity: string | null;
    entity_id: string | null;
    details: unknown;
  }>;
  const rows = auditEvents.map((row) => ({
    eventId: String(row.id),
    date: row.created_at.slice(0, 10),
    time: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(row.created_at)),
    user: row.actor_email ?? row.actor_name ?? "Unknown",
    action: row.action ?? "EVENT",
    entity: row.entity ?? "record",
    id: row.entity_id ?? String(row.id),
    details: typeof row.details === "string" ? row.details : JSON.stringify(row.details ?? {}),
  }));
  return NextResponse.json({ rows });
}
