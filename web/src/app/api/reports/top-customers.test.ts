import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
}));

import { GET } from "./[report]/route";

describe("GET /api/reports/top-customers (S4-DEV-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies access when caller lacks view_top_customers right", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-1", email: "user@hope.local", full_name: "User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { rpc: vi.fn() },
    });
    hasAnyRightMock.mockResolvedValue(false);

    const res = await GET(
      new Request("http://localhost/api/reports/top-customers?from=2026-01-01&to=2026-12-31&topN=5"),
      { params: Promise.resolve({ report: "top-customers" }) },
    );

    expect(res.status).toBe(403);
  });

  it("validates ISO date ranges and Top N bounds (1..100)", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-admin", email: "admin@hope.local", full_name: "Admin", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin: { rpc: vi.fn() },
    });
    hasAnyRightMock.mockResolvedValue(true);

    const badCalendar = await GET(
      new Request("http://localhost/api/reports/top-customers?from=2026-02-30&to=2026-12-31&topN=10"),
      { params: Promise.resolve({ report: "top-customers" }) },
    );
    expect(badCalendar.status).toBe(400);

    const inverted = await GET(
      new Request("http://localhost/api/reports/top-customers?from=2026-12-31&to=2026-01-01&topN=10"),
      { params: Promise.resolve({ report: "top-customers" }) },
    );
    expect(inverted.status).toBe(400);

    const invalidTopN = await GET(
      new Request("http://localhost/api/reports/top-customers?from=2026-01-01&to=2026-12-31&topN=150"),
      { params: Promise.resolve({ report: "top-customers" }) },
    );
    expect(invalidTopN.status).toBe(400);
  });

  it("returns ranked top customers with summary totals for authorized users", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        // Rows as the live report_top_customers function returns them.
        { sales_rank: 1, custno: "C-001", custname: "Northstar Gaming Lounge", total_amount: "2400.50", sales_count: 3 },
        { sales_rank: 2, custno: "C-002", custname: "PixelPoint Studio", total_amount: "1200.25", sales_count: 2 },
      ],
      error: null,
    });
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-rpt", email: "rpt@hope.local", full_name: "Reporter", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: { rpc },
    });
    hasAnyRightMock.mockImplementation((_auth: unknown, rights: string[]) => Promise.resolve(rights.includes("view_top_customers")));

    const res = await GET(
      new Request("http://localhost/api/reports/top-customers?from=2026-10-01&to=2026-10-31&topN=5"),
      { params: Promise.resolve({ report: "top-customers" }) },
    );

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("report_top_customers", {
      p_from: "2026-10-01",
      p_to: "2026-10-31",
      p_top_n: 5,
    });
    const body = await res.json();
    expect(body.rows).toEqual([
      { code: "C-001", name: "Northstar Gaming Lounge", total: 2400.5, transactions: 3, count: 3 },
      { code: "C-002", name: "PixelPoint Studio", total: 1200.25, transactions: 2, count: 2 },
    ]);
    expect(body.summary).toEqual({
      customerCount: 2,
      totalSales: 3600.75,
      totalTransactions: 5,
      from: "2026-10-01",
      to: "2026-10-31",
      topN: 5,
    });
  });
});
