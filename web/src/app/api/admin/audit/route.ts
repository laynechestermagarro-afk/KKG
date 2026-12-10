import { NextResponse } from "next/server";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { parseAuditDateBound } from "@/lib/date-bounds";
import { formatAuditDetails, type AuditLogRow } from "@/lib/audit";

export async function GET(request: Request) {
  const auth = await requireAppUser(["superadmin"]);
  if ("response" in auth) return auth.response;

  const url = new URL(request.url);
  const from = parseAuditDateBound(url.searchParams.get("from"));
  const to = parseAuditDateBound(url.searchParams.get("to"), true);
  if (from === undefined || to === undefined || (from && to && from >= to)) {
    return NextResponse.json({ error: "Enter a valid audit date range." }, { status: 400 });
  }

  const { data, error } = await auth.admin.rpc("report_audit_log", {
    p_table: url.searchParams.get("entity") || null,
    p_action: url.searchParams.get("action") || null,
    p_record_key: null,
    p_action_by: null,
    p_from: from,
    p_to: to,
    p_search: url.searchParams.get("q") || null,
    p_limit: 1000,
    p_offset: 0,
  });
  if (error) return NextResponse.json({ error: "Could not load audit events." }, { status: 500 });

  const rows = ((data ?? []) as AuditLogRow[]).map((row) => ({
    eventId: String(row.audit_id),
    date: row.action_at.slice(0, 10),
    time: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(row.action_at)),
    user: row.action_by ?? "Unknown",
    action: row.action ?? "EVENT",
    entity: row.table_name ?? "record",
    id: row.record_key ?? String(row.audit_id),
    details: formatAuditDetails(row),
  }));
  return NextResponse.json({ rows });
}
