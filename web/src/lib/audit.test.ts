import { describe, expect, it } from "vitest";
import { buildAuditRow, formatAuditDetails } from "./audit";

describe("audit_log rows for the live HOPE table", () => {
  it("uses the live columns and records the actor's email", () => {
    expect(buildAuditRow({ id: "u-1", email: "admin@example.com" }, "EDIT", "app_user", "u-2", { blocked: true }, { blocked: false })).toEqual({
      table_name: "app_user",
      action: "EDIT",
      record_key: "u-2",
      old_values: { blocked: false },
      new_values: { blocked: true },
      action_by: "admin@example.com",
    });
  });

  it("falls back to the actor id and fits the column sizes", () => {
    const row = buildAuditRow({ id: "x".repeat(80), email: null }, "ADD", "t".repeat(40), "k".repeat(90), { a: 1 }, { a: 0 });
    expect(row.action_by).toHaveLength(50);
    expect(row.table_name).toHaveLength(30);
    expect(row.record_key).toHaveLength(60);
    expect(row.old_values).toBeNull();
  });
});

describe("audit details text", () => {
  it("lists changed fields with old and new values", () => {
    expect(formatAuditDetails({
      action: "EDIT",
      changed_fields: ["blocked", "role"],
      old_values: { blocked: false, role: "user" },
      new_values: { blocked: true, role: "admin" },
    })).toBe("blocked: false → true; role: user → admin");
  });

  it("lists values for an added row and skips the stamp", () => {
    expect(formatAuditDetails({
      action: "ADD",
      changed_fields: null,
      old_values: null,
      new_values: { email: "new@example.com", role: "user", stamp: "ADD x" },
    })).toBe("email: new@example.com; role: user");
  });

  it("returns an empty string when there are no values", () => {
    expect(formatAuditDetails({ action: "DELETE", changed_fields: null, old_values: null, new_values: null })).toBe("");
  });
});
