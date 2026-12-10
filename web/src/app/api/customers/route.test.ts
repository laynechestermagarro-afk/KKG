import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
}));

import { GET } from "./route";

const sampleRows = [
  // Rows as the live search_customers function returns them (HOPE columns).
  { custno: "C0001", custname: "Northstar Gaming", address: "123 Main St", payterm: "30D", is_deleted: false, stamp: "ADD system" },
  { custno: "C0002", custname: "PixelPoint Studio", address: "456 Oak Ave", payterm: "45D", is_deleted: false, stamp: "ADD system" },
  { custno: "C0004", custname: "ByteWorks IT Supply", address: "1 Raccoon City Blvd", payterm: "COD", is_deleted: true, stamp: "DELETE system" },
];

function makeAuth(role: "superadmin" | "admin" | "user", rpcResult = sampleRows) {
  const rpc = vi.fn().mockResolvedValue({ data: rpcResult, error: null });
  return {
    user: { id: "u-1", email: "user@hope.local", full_name: "Test User", role, blocked: false, status: "Active", must_set_password: false },
    admin: { rpc },
  };
}

describe("GET /api/customers (S2-DEV-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests", async () => {
    requireAppUserMock.mockResolvedValue({ response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) });
    const res = await GET(new Request("http://localhost/api/customers"));
    expect(res.status).toBe(401);
  });

  it("forbids users without customer or sales rights", async () => {
    requireAppUserMock.mockResolvedValue(makeAuth("user"));
    hasAnyRightMock.mockResolvedValue(false);
    const res = await GET(new Request("http://localhost/api/customers"));
    expect(res.status).toBe(403);
  });

  it("filters by search query, status, and payment terms for authorized managers", async () => {
    const auth = makeAuth("admin");
    requireAppUserMock.mockResolvedValue(auth);
    hasAnyRightMock.mockResolvedValue(true);

    const res = await GET(new Request("http://localhost/api/customers?q=North&status=All&pay_terms=30D"));
    expect(res.status).toBe(200);
    expect(auth.admin.rpc).toHaveBeenCalledWith("search_customers", { p_query: "North", p_include_deleted: true });
    const body = await res.json();
    expect(body.customers).toHaveLength(1);
    expect(body.customers[0]).toMatchObject({ cust_no: "C0001", cust_name: "Northstar Gaming", pay_terms: "30D" });
    expect(body.meta).toEqual({ total: 1, canSeeDeleted: true });
  });

  it("rejects unsupported pay_terms filter values with 400", async () => {
    requireAppUserMock.mockResolvedValue(makeAuth("admin"));
    hasAnyRightMock.mockResolvedValue(true);

    const res = await GET(new Request("http://localhost/api/customers?pay_terms=Net%20999"));
    expect(res.status).toBe(400);
  });

  it("hides soft-deleted customers from users without edit_customer even when status=All or Inactive", async () => {
    const auth = makeAuth("user");
    requireAppUserMock.mockResolvedValue(auth);
    hasAnyRightMock.mockImplementation((_auth: unknown, rights: string[]) => Promise.resolve(rights.includes("add_customer")));

    const resAll = await GET(new Request("http://localhost/api/customers?status=All"));
    expect(resAll.status).toBe(200);
    expect(auth.admin.rpc).toHaveBeenCalledWith("search_customers", { p_query: "", p_include_deleted: false });
    const bodyAll = await resAll.json();
    expect(bodyAll.customers.every((c: { is_deleted: boolean }) => !c.is_deleted)).toBe(true);
    expect(bodyAll.meta.canSeeDeleted).toBe(false);

    const resInactive = await GET(new Request("http://localhost/api/customers?status=Inactive"));
    const bodyInactive = await resInactive.json();
    expect(bodyInactive.customers).toHaveLength(0);
  });
});
