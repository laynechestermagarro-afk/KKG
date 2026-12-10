import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();
const writeAuditMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
  writeAudit: (...args: unknown[]) => writeAuditMock(...args),
}));

import { POST } from "./route";
import { PATCH } from "./[customerCode]/route";

describe("Customer create & edit routes with validation and audit logging (S2-DEV-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    writeAuditMock.mockResolvedValue(undefined);
  });

  it("creates a customer with auto-generated code and records INSERT in audit_log", async () => {
    const insertedRow = {
      cust_no: "C-006",
      cust_name: "Summit Logistics Co.",
      address: "410 Harbor Blvd",
      pay_terms: "Net 30",
      is_deleted: false,
      stamp: "CREATED Admin User 2026-12-09T00:00:00.000Z",
    };

    const single = vi.fn().mockResolvedValue({ data: insertedRow, error: null });
    const selectAfterInsert = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: selectAfterInsert });
    const selectCodes = vi.fn().mockResolvedValue({ data: [{ cust_no: "C-005" }], error: null });
    const from = vi.fn().mockReturnValue({ select: selectCodes, insert });

    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-1", email: "admin@hope.local", full_name: "Admin User", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin: { from },
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await POST(
      new Request("http://localhost/api/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_name: " Summit Logistics Co. ", address: " 410 Harbor Blvd ", pay_terms: "Net 30" }),
      }),
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.customer.cust_no).toBe("C-006");
    expect(writeAuditMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: "actor-1", email: "admin@hope.local" }),
      "ADD",
      "customer",
      "C-006",
      { cust_name: "Summit Logistics Co.", address: "410 Harbor Blvd", pay_terms: "Net 30" },
    );
  });

  it("rejects blank customer name or unsupported pay_terms without writing audit_log", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-1", email: "admin@hope.local", full_name: "Admin User", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin: { from: vi.fn() },
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await POST(
      new Request("http://localhost/api/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_no: "C-010", cust_name: "   ", address: "1 Main St", pay_terms: "Net 30" }),
      }),
    );

    expect(res.status).toBe(400);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("edits a customer and records UPDATE in audit_log", async () => {
    const updatedRow = {
      cust_no: "C-001",
      cust_name: "Northstar Updated",
      address: "999 Updated Ave",
      pay_terms: "Net 45",
      is_deleted: false,
      stamp: "EDITED Admin User 2026-12-09T00:00:00.000Z",
    };

    const maybeSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eq = vi.fn().mockReturnValue({ select });
    const update = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ update });

    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-2", email: "editor@hope.local", full_name: "Editor User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { from },
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-001", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_name: "Northstar Updated", address: "999 Updated Ave", pay_terms: "Net 45" }),
      }),
      { params: Promise.resolve({ customerCode: "C-001" }) },
    );

    expect(res.status).toBe(200);
    expect(writeAuditMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: "actor-2", email: "editor@hope.local" }),
      "EDIT",
      "customer",
      "C-001",
      { cust_name: "Northstar Updated", address: "999 Updated Ave", pay_terms: "Net 45" },
    );
  });

  it("forbids editing when caller lacks edit_customer right", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-3", email: "basic@hope.local", full_name: "Basic User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { from: vi.fn() },
    });
    hasAnyRightMock.mockResolvedValue(false);

    const res = await PATCH(
      new Request("http://localhost/api/customers/C-001", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_name: "Blocked Edit", address: "1 Main St", pay_terms: "COD" }),
      }),
      { params: Promise.resolve({ customerCode: "C-001" }) },
    );

    expect(res.status).toBe(403);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });
});
