import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
}));

import { GET } from "./route";

// Live HOPE views: payment_balance (one row per active sale with due date and
// balance) and sales_total (salesperson name), plus the customer table.
function makeAdmin(saleRows: unknown[], customerRows: unknown[], salespersonRows: unknown[] = []) {
  return {
    from: vi.fn((table: string) => {
      if (table === "payment_balance" || table === "sales_total") {
        const result = { data: table === "payment_balance" ? saleRows : salespersonRows, error: null };
        const chain = {
          eq: vi.fn().mockImplementation(() => chain),
          order: vi.fn().mockImplementation(() => chain),
          limit: vi.fn().mockImplementation(() => chain),
          then: (resolve: (val: unknown) => void) => resolve(result),
        };
        return { select: vi.fn().mockReturnValue(chain) };
      }
      const result = { data: customerRows, error: null };
      const chain = {
        eq: vi.fn().mockImplementation(() => chain),
        order: vi.fn().mockImplementation(() => chain),
        limit: vi.fn().mockImplementation(() => chain),
        then: (resolve: (val: unknown) => void) => resolve(result),
      };
      return { select: vi.fn().mockReturnValue(chain) };
    }),
  };
}

describe("GET /api/customers/balances (S4-DEV-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies users who lack customer and sales balance rights", async () => {
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-1", email: "user@hope.local", full_name: "User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin: makeAdmin([], []),
    });
    hasAnyRightMock.mockResolvedValue(false);

    const res = await GET(new Request("http://localhost/api/customers/balances"));
    expect(res.status).toBe(403);
  });

  it("computes per-transaction and per-customer balances accurately and flags overdue accounts", async () => {
    const admin = makeAdmin(
      [
        { transno: "T-001", salesdate: "2025-01-01", custno: "C-001", custname: "Northstar Gaming Lounge", payterm: "30D", due_date: "2025-01-31", total_amount: 500, amount_paid: 200, balance: 300 },
        { transno: "T-002", salesdate: "2025-02-01", custno: "C-001", custname: "Northstar Gaming Lounge", payterm: "30D", due_date: "2025-03-03", total_amount: 250, amount_paid: 250, balance: 0 },
        { transno: "T-003", salesdate: "2025-03-01", custno: "C-002", custname: "PixelPoint Studio", payterm: "COD", due_date: "2025-03-01", total_amount: 100, amount_paid: 100, balance: 0 },
      ],
      [
        { custno: "C-001", custname: "Northstar Gaming Lounge", payterm: "30D", is_deleted: false },
        { custno: "C-002", custname: "PixelPoint Studio", payterm: "COD", is_deleted: false },
      ],
      [
        { transno: "T-001", empname: "Juan Reyes" },
        { transno: "T-002", empname: "Juan Reyes" },
        { transno: "T-003", empname: "Maria Santos" },
      ],
    );

    requireAppUserMock.mockResolvedValue({
      user: { id: "u-admin", email: "admin@hope.local", full_name: "Admin", role: "admin", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await GET(new Request("http://localhost/api/customers/balances"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.transactions).toHaveLength(3);
    expect(body.transactions[0]).toMatchObject({
      sale_no: "T-001",
      salesperson: "Juan Reyes",
      due_date: "2025-01-31",
      balance: 300,
      status: "Overdue",
    });

    expect(body.customers).toHaveLength(2);
    expect(body.customers[0]).toEqual({
      cust_no: "C-001",
      cust_name: "Northstar Gaming Lounge",
      pay_terms: "30D",
      is_deleted: false,
      sales_count: 2,
      open_sales_count: 1,
      total_sales: 750,
      total_paid: 450,
      outstanding_balance: 300,
      overdue_balance: 300,
      status: "Overdue",
    });
    expect(body.customers[1]).toMatchObject({
      cust_no: "C-002",
      total_sales: 100,
      total_paid: 100,
      outstanding_balance: 0,
      status: "Settled",
    });
    expect(body.summary).toEqual({
      openSalesCount: 1,
      totalSales: 850,
      totalPaid: 550,
      totalOutstanding: 300,
      overdueBalance: 300,
    });
  });

  it("filters balance views by search query and returns zeroed summary for a customer with no sales", async () => {
    const admin = makeAdmin(
      [],
      [{ custno: "C-005", custname: "Maya Patel", payterm: "45D", is_deleted: false }],
    );
    requireAppUserMock.mockResolvedValue({
      user: { id: "u-cust", email: "cust@hope.local", full_name: "Cust User", role: "user", blocked: false, status: "Active", must_set_password: false },
      admin,
    });
    hasAnyRightMock.mockResolvedValue(true);

    const res = await GET(new Request("http://localhost/api/customers/balances?cust_no=C-005"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.customers).toEqual([
      {
        cust_no: "C-005",
        cust_name: "Maya Patel",
        pay_terms: "45D",
        is_deleted: false,
        sales_count: 0,
        open_sales_count: 0,
        total_sales: 0,
        total_paid: 0,
        outstanding_balance: 0,
        overdue_balance: 0,
        status: "Settled",
      },
    ]);
  });
});
