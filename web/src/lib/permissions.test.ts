import { describe, expect, it } from "vitest";
import { canAccess, getAccessibleModules, SPRINT1_RIGHTS } from "./permissions";

describe("Sprint 1 role and module permissions", () => {
  it("grants all modules to Superadmin and Admin while hiding settings from Admin", () => {
    expect(getAccessibleModules("superadmin")).toContain("System Settings");
    expect(getAccessibleModules("admin")).toContain("User Management");
    expect(getAccessibleModules("admin")).not.toContain("System Settings");
  });

  it("shows only modules backed by at least one user right", () => {
    expect(getAccessibleModules("user", ["edit_customer", "view_top_sales"])).toEqual([
      "Dashboard", "Customers", "Reports",
    ]);
  });

  it("denies a blocked user and checks individual action grants", () => {
    expect(canAccess("superadmin", true)).toBe(false);
    expect(canAccess("user", false, "edit_customer", ["edit_customer"])).toBe(true);
    expect(canAccess("user", false, "delete_customer", ["edit_customer"])).toBe(false);
    expect(canAccess("admin", false)).toBe(true);
  });

  it("matches the guide's 36 rights and lets report access follow its report rights", () => {
    expect(SPRINT1_RIGHTS).toHaveLength(36);
    expect(getAccessibleModules("user", ["view_top_customers"])).toContain("Reports");
    expect(getAccessibleModules("user", ["edit_sale"])).toContain("Payments");
  });
});
