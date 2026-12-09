import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
}));

import { GET } from "./route";

function makeAdmin(saleRows: unknown[], customerRows: unknown[]) {
  return {
    from: vi.fn((table: string) => {
      if (table === "sale_balance") {
        const result = { data: saleRows, error: null };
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
        {
          sale_no: "T-001",
          cust_no: "C-001",
          cust_name: "Northstar Gaming Lounge",
          employee_code: "E-001",
          salesperson: "Juan Reyes",
          sale_date: "2025-01-01",
          is_deleted: false,
          total: 500,
          paid_total: 200,
          balance: 300,
        },
        {
          sale_no: "T-002",
          cust_no: "C-001",
          cust_name: "Northstar Gaming Lounge",
          employee_code: "E-001",
          salesperson: "Juan Reyes",
          sale_date: "2025-02-01",
          is_deleted: false,
          total: 250,
          paid_total: 250,
          balance: 0,
        },
        {
          sale_no: "T-003",
          cust_no: "C-002",
          cust_name: "PixelPoint Studio",
          employee_code: "E-002",
          salesperson: "Maria Santos",
          sale_date: "2025-03-01",
          is_deleted: false,
          total: 100,
          paid_total: 100,
          balance: 0,
        },
      ],
      [
        { cust_no: "C-001", cust_name: "Northstar Gaming Lounge", pay_terms: "Net 30", is_deleted: false },
        { cust_no: "C-002", cust_name: "PixelPoint Studio", pay_terms: "COD", is_deleted: false },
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
      due_date: "2025-01-31",
      balance: 300,
      status: "Overdue",
    });

    expect(body.customers).toHaveLength(2);
    expect(body.customers[0]).toEqual({
      cust_no: "C-001",
      cust_name: "Northstar Gaming Lounge",
      pay_terms: "Net 30",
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
      [{ cust_no: "C-005", cust_name: "Maya Patel", pay_terms: "Net 15", is_deleted: false }],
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
        pay_terms: "Net 15",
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
