// Shapes rows for the live HOPE audit_log table:
//   table_name varchar(30), action 'ADD' | 'EDIT' | 'DELETE' | 'RESTORE',
//   record_key varchar(60), old_values jsonb, new_values jsonb,
//   action_by varchar(50) NOT NULL, action_at (defaults to now()).
// The database audit triggers write the same columns for HOPE table changes;
// the app writes rows itself for changes the triggers don't see (accounts).

export type AuditAction = "ADD" | "EDIT" | "DELETE" | "RESTORE";
export type AuditActionInput = AuditAction | "INSERT" | "UPDATE";

export type AuditActor = string | { id: string; email?: string | null };

export type AuditLogInsert = {
  table_name: string;
  action: AuditAction;
  record_key: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  action_by: string;
};

export function buildAuditRow(
  actor: AuditActor,
  action: AuditActionInput,
  tableName: string,
  recordKey: string,
  newValues: Record<string, unknown> | null = null,
  oldValues: Record<string, unknown> | null = null,
): AuditLogInsert {
  const normalizedAction: AuditAction =
    action === "INSERT" ? "ADD" : action === "UPDATE" ? "EDIT" : action;
  const actorLabel =
    typeof actor === "string" ? actor.trim() : (actor.email?.trim() || actor.id);
  return {
    table_name: tableName.slice(0, 30),
    action: normalizedAction,
    record_key: recordKey.slice(0, 60),
    old_values: normalizedAction === "ADD" ? null : oldValues,
    new_values: newValues,
    action_by: actorLabel.slice(0, 50),
  };
}

export type AuditLogRow = {
  audit_id: number | string;
  action_at: string;
  table_name: string | null;
  action: string | null;
  record_key: string | null;
  action_by: string | null;
  changed_fields: string[] | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
};

function show(value: unknown): string {
  if (value === null || value === undefined) return "—";
  return typeof value === "string" ? value : JSON.stringify(value);
}

// One line for the audit table's Details column.
export function formatAuditDetails(row: Pick<AuditLogRow, "action" | "changed_fields" | "old_values" | "new_values">): string {
  const fields = row.changed_fields ?? [];
  if (row.old_values && row.new_values && fields.length) {
    return fields.map((field) => `${field}: ${show(row.old_values?.[field])} → ${show(row.new_values?.[field])}`).join("; ");
  }
  const values = row.new_values ?? row.old_values;
  if (!values) return "";
  return Object.entries(values)
    .filter(([key]) => key !== "stamp")
    .map(([key, value]) => `${key}: ${show(value)}`)
    .join("; ");
}
