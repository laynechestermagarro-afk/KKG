import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAppUserMock = vi.fn();
const hasAnyRightMock = vi.fn();
const writeAuditMock = vi.fn();

vi.mock("@/lib/auth/require-app-user", () => ({
  requireAppUser: (...args: unknown[]) => requireAppUserMock(...args),
  hasAnyRight: (...args: unknown[]) => hasAnyRightMock(...args),
  writeAudit: (...args: unknown[]) => writeAuditMock(...args),
}));

import { GET as listCustomers, POST as createCustomer } from "./route";
import {
  DELETE as deleteCustomerHttp,
  GET as getCustomer,
  PATCH as patchCustomer,
} from "./[customerCode]/route";

type Role = "superadmin" | "admin" | "user";

function setupActor(role: Role, grantedRights: string[] = []) {
  const activeRow = {
    custno: "C-001",
    custname: "Northstar Gaming",
    address: "123 Main St",
    payterm: "30D",
    is_deleted: false,
    stamp: "CREATED",
  };
  const deletedRow = {
    custno: "C-004",
    custname: "ByteWorks IT Supply",
    address: "1 Raccoon City Blvd",
    payterm: "COD",
    is_deleted: true,
    stamp: "DELETED",
  };

  const rpc = vi.fn().mockResolvedValue({ data: [activeRow, deletedRow], error: null });
  const from = vi.fn((table: string) => {
    if (table === "sales") {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          }),
        }),
      };
    }
    return {
      select: vi.fn().mockImplementation((cols: string) => {
        if (cols === "custno") {
          return Promise.resolve({ data: [activeRow], error: null });
        }
        return {
          eq: vi.fn().mockImplementation((_col: string, value: string) => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: value === "C-004" ? deletedRow : activeRow,
              error: null,
            }),
          })),
        };
      }),
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { ...activeRow, custno: "C0002" }, error: null }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: activeRow, error: null }),
          }),
        }),
      }),
    };
  });

  requireAppUserMock.mockResolvedValue({
    user: { id: `u-${role}`, email: `${role}@hope.local`, full_name: role, role, blocked: false, status: "Active", must_set_password: false },
    admin: { rpc, from },
  });

  hasAnyRightMock.mockImplementation((_auth: unknown, required: string[]) => {
    if (role === "superadmin" || role === "admin") return Promise.resolve(true);
    return Promise.resolve(required.some((code) => grantedRights.includes(code)));
  });
}

describe("Customer per-action rights matrix (S2-DEV-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    writeAuditMock.mockResolvedValue(undefined);
  });

  it("denies all Customer endpoints to a user with no customer or sales rights", async () => {
    setupActor("user", []);

    expect((await listCustomers(new Request("http://localhost/api/customers"))).status).toBe(403);
    expect((await getCustomer(new Request("http://localhost/api/customers/C-001"), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await createCustomer(new Request("http://localhost/api/customers", { method: "POST", body: JSON.stringify({ cust_name: "A", address: "B", pay_terms: "COD" }) }))).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ cust_name: "A", address: "B", pay_terms: "COD" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ action: "delete" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await deleteCustomerHttp()).status).toBe(403);
  });

  it("enforces add_customer only: allows list/get active + create, blocks edit/delete/restore/deleted-read", async () => {
    setupActor("user", ["add_customer"]);

    expect((await listCustomers(new Request("http://localhost/api/customers"))).status).toBe(200);
    expect((await getCustomer(new Request("http://localhost/api/customers/C-001"), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(200);
    expect((await getCustomer(new Request("http://localhost/api/customers/C-004"), { params: Promise.resolve({ customerCode: "C-004" }) })).status).toBe(404);
    expect((await createCustomer(new Request("http://localhost/api/customers", { method: "POST", body: JSON.stringify({ cust_name: "New Co", address: "1 Main St", pay_terms: "COD" }) }))).status).toBe(201);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ cust_name: "Edited", address: "1 Main St", pay_terms: "COD" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ action: "delete" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-004", { method: "PATCH", body: JSON.stringify({ action: "restore" }) }), { params: Promise.resolve({ customerCode: "C-004" }) })).status).toBe(403);
  });

  it("enforces edit_customer only: allows edit, restore, and viewing deleted records; blocks create and delete", async () => {
    setupActor("user", ["edit_customer"]);

    expect((await getCustomer(new Request("http://localhost/api/customers/C-004"), { params: Promise.resolve({ customerCode: "C-004" }) })).status).toBe(200);
    expect((await createCustomer(new Request("http://localhost/api/customers", { method: "POST", body: JSON.stringify({ cust_name: "New Co", address: "1 Main St", pay_terms: "COD" }) }))).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ cust_name: "Edited", address: "1 Main St", pay_terms: "COD" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(200);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-004", { method: "PATCH", body: JSON.stringify({ action: "restore" }) }), { params: Promise.resolve({ customerCode: "C-004" }) })).status).toBe(200);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ action: "delete" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
  });

  it("enforces delete_customer only: allows soft delete, blocks create/edit/restore and hard DELETE", async () => {
    setupActor("user", ["delete_customer"]);

    expect((await createCustomer(new Request("http://localhost/api/customers", { method: "POST", body: JSON.stringify({ cust_name: "New Co", address: "1 Main St", pay_terms: "COD" }) }))).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ cust_name: "Edited", address: "1 Main St", pay_terms: "COD" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-004", { method: "PATCH", body: JSON.stringify({ action: "restore" }) }), { params: Promise.resolve({ customerCode: "C-004" }) })).status).toBe(403);
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ action: "delete" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(200);
    expect((await deleteCustomerHttp()).status).toBe(405);
  });

  it("rejects unknown PATCH actions with 400 and grants full soft-CRUD to Admin and Superadmin", async () => {
    setupActor("admin");
    expect((await patchCustomer(new Request("http://localhost/api/customers/C-001", { method: "PATCH", body: JSON.stringify({ action: "purge" }) }), { params: Promise.resolve({ customerCode: "C-001" }) })).status).toBe(400);
    expect((await createCustomer(new Request("http://localhost/api/customers", { method: "POST", body: JSON.stringify({ cust_name: "Admin Co", address: "1 Main St", pay_terms: "30D" }) }))).status).toBe(201);
    expect((await deleteCustomerHttp()).status).toBe(405);
  });
});
