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

// The live HOPE customer table (custno, custname, address, payterm) writes its
// own stamp and audit_log row in triggers, so the routes only write the row
// and must not log a second audit entry.
describe("Customer create & edit routes on the HOPE customer table (S2-DEV-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    writeAuditMock.mockResolvedValue(undefined);
  });

  it("creates a customer with the next C0000 code and HOPE column names", async () => {
    const insertedRow = {
      custno: "C0006",
      custname: "Summit Logistics Co.",
      address: "410 Harbor Blvd",
      payterm: "30D",
      is_deleted: false,
      stamp: "ADD admin@hope.local 2026-12-09 08:00 AM",
    };

    const single = vi.fn().mockResolvedValue({ data: insertedRow, error: null });
    const selectAfterInsert = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: selectAfterInsert });
    const selectCodes = vi.fn().mockResolvedValue({ data: [{ custno: "C0005" }, { custno: "C0002" }], error: null });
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
        body: JSON.stringify({ cust_name: " Summit Logistics Co. ", address: " 410 Harbor Blvd ", pay_terms: "30D" }),
      }),
    );

    expect(res.status).toBe(201);
    expect(insert).toHaveBeenCalledWith({ custno: "C0006", custname: "Summit Logistics Co.", address: "410 Harbor Blvd", payterm: "30D" });
    const body = await res.json();
    expect(body.customer).toMatchObject({ cust_no: "C0006", cust_name: "Summit Logistics Co.", pay_terms: "30D" });
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("rejects blank customer name or unsupported pay_terms", async () => {
    const from = vi.fn();
    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-1", email: "admin@hope.local", full_name: "Admin User", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin: { from },
    });
    hasAnyRightMock.mockResolvedValue(true);

    const blankName = await POST(
      new Request("http://localhost/api/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_no: "C0010", cust_name: "   ", address: "1 Main St", pay_terms: "30D" }),
      }),
    );
    const badTerms = await POST(
      new Request("http://localhost/api/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_no: "C0010", cust_name: "Acme", address: "1 Main St", pay_terms: "Net 30" }),
      }),
    );

    expect(blankName.status).toBe(400);
    expect(badTerms.status).toBe(400);
    expect(from).not.toHaveBeenCalled();
  });

  it("edits a customer using HOPE column names", async () => {
    const updatedRow = {
      custno: "C0001",
      custname: "Northstar Updated",
      address: "999 Updated Ave",
      payterm: "45D",
      is_deleted: false,
      stamp: "EDIT editor@hope.local 2026-12-09 08:00 AM",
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
      new Request("http://localhost/api/customers/C0001", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_name: "Northstar Updated", address: "999 Updated Ave", pay_terms: "45D" }),
      }),
      { params: Promise.resolve({ customerCode: "C0001" }) },
    );

    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ custname: "Northstar Updated", address: "999 Updated Ave", payterm: "45D" });
    expect(eq).toHaveBeenCalledWith("custno", "C0001");
    const body = await res.json();
    expect(body.customer).toMatchObject({ cust_no: "C0001", cust_name: "Northstar Updated", pay_terms: "45D" });
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("forbids editing when caller lacks edit_customer right", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "actor-3", email: "basic@hope.local", full_name: "Basic User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { from: vi.fn() },
    });
    hasAnyRightMock.mockResolvedValue(false);

    const res = await PATCH(
      new Request("http://localhost/api/customers/C0001", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cust_name: "Blocked Edit", address: "1 Main St", pay_terms: "COD" }),
      }),
      { params: Promise.resolve({ customerCode: "C0001" }) },
    );

    expect(res.status).toBe(403);
  });
});
