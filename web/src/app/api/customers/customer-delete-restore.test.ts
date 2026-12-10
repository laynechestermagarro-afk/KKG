import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();
const writeAuditMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
  writeAudit: (...args: unknown[]) => writeAuditMock(...args),
}));

import { PATCH } from "./[customerCode]/route";

function makeAdminMock(options: {
  existing?: { custno: string; is_deleted: boolean } | null;
  activeSales?: { transno: string }[];
  updated?: Record<string, unknown> | null;
  updateError?: { code: string } | null;
}) {
  const from = vi.fn((table: string) => {
    if (table === "sales") {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: options.activeSales ?? [], error: null }),
            }),
          }),
        }),
      };
    }
    return {
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: options.existing ?? null, error: null }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: options.updated ?? null,
              error: options.updateError ?? null,
            }),
          }),
        }),
      }),
    };
  });
  return { from };
}

describe("Customer soft delete & restore with child-record checks (S2-DEV-03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    writeAuditMock.mockResolvedValue(undefined);
  });

  it("blocks soft-delete with 409 Conflict when active child sales exist", async () => {
    const admin = makeAdminMock({
      existing: { custno: "C0001", is_deleted: false },
      activeSales: [{ transno: "TR000001" }],
    });
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-admin", email: "admin@hope.local", full_name: "Admin", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-001", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      }),
      { params: Promise.resolve({ customerCode: "C-001" }) },
    );

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("active sales transactions");
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("soft-deletes an active customer with no active sales and leaves the audit row to the trigger", async () => {
    const admin = makeAdminMock({
      existing: { custno: "C0005", is_deleted: false },
      activeSales: [],
      updated: { custno: "C0005", custname: "Maya Patel", address: "200 Park Ave", payterm: "COD", is_deleted: true, stamp: "DELETE del@hope.local" },
    });
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-del", email: "del@hope.local", full_name: "Del User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockImplementation((_auth: unknown, rights: string[]) => Promise.resolve(rights.includes("delete_customer")));

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-005", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      }),
      { params: Promise.resolve({ customerCode: "C-005" }) },
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.customer).toMatchObject({ cust_no: "C0005", cust_name: "Maya Patel", is_deleted: true });
    // The customer trigger writes the DELETE audit row; the route must not add another.
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("restores a soft-deleted customer with edit_customer right without a duplicate audit row", async () => {
    const admin = makeAdminMock({
      existing: { custno: "C0004", is_deleted: true },
      updated: { custno: "C0004", custname: "ByteWorks IT Supply", address: "1 Raccoon City Blvd", payterm: "COD", is_deleted: false, stamp: "RESTORE edit@hope.local" },
    });
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-edit", email: "edit@hope.local", full_name: "Editor", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockImplementation((_auth: unknown, rights: string[]) => Promise.resolve(rights.includes("edit_customer")));

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-004", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      }),
      { params: Promise.resolve({ customerCode: "C-004" }) },
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.customer).toMatchObject({ cust_no: "C0004", is_deleted: false });
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("denies restore to a user who only holds delete_customer", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-del", email: "del@hope.local", full_name: "Del User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { from: vi.fn() },
    });
    hasAnyRightMock.mockImplementation((_auth: unknown, rights: string[]) => Promise.resolve(rights.includes("delete_customer")));

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-004", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      }),
      { params: Promise.resolve({ customerCode: "C-004" }) },
    );

    expect(res.status).toBe(403);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("rejects redundant delete on an already-deleted customer with 409", async () => {
    const admin = makeAdminMock({
      existing: { custno: "C0004", is_deleted: true },
    });
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-admin", email: "admin@hope.local", full_name: "Admin", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-004", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      }),
      { params: Promise.resolve({ customerCode: "C-004" }) },
    );

    expect(res.status).toBe(409);
  });
});
