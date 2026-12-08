import { describe, expect, it } from "vitest";
import { calculateBalance, calculateDueDate, getBalanceStatus } from "./payment-balances";

describe("payment balances", () => {
  it("calculates partial balances and never reports a negative amount", () => {
    expect(calculateBalance(234.5, [{ amount: 100 }])).toBe(134.5);
    expect(calculateBalance(100, [{ amount: 125 }])).toBe(0);
  });

  it("derives due dates from customer terms", () => {
    expect(calculateDueDate("2026-10-01", "Net 30")).toBe("2026-10-31");
    expect(calculateDueDate("2026-10-02", "Net 45")).toBe("2026-11-16");
    expect(calculateDueDate("2026-10-03", "COD")).toBe("2026-10-03");
  });

  it("classifies open balances by due date", () => {
    expect(getBalanceStatus(0, "2026-10-01", "2026-12-08")).toBe("Paid");
    expect(getBalanceStatus(10, "2026-12-07", "2026-12-08")).toBe("Overdue");
    expect(getBalanceStatus(10, "2026-12-08", "2026-12-08")).toBe("Due today");
    expect(getBalanceStatus(10, "2026-12-09", "2026-12-08")).toBe("Open");
  });
});
