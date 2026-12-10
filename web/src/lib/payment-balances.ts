export type PaymentAmount = {
  amount: number;
};

export type BalanceStatus = "Paid" | "Overdue" | "Due today" | "Open";

export function calculateBalance(total: number, payments: readonly PaymentAmount[]): number {
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  return Math.max(0, Math.round((total - paid + Number.EPSILON) * 100) / 100);
}

export function calculateDueDate(saleDate: string, terms: string): string {
  // HOPE pay terms are COD, 30D and 45D; "Net 30" style is still accepted.
  const netDays = /^(\d+)D$/i.exec(terms.trim())?.[1] ?? /^net\s+(\d+)$/i.exec(terms.trim())?.[1];
  if (!netDays) return saleDate;

  const [year, month, day] = saleDate.split("-").map(Number);
  const dueDate = new Date(Date.UTC(year, month - 1, day));
  dueDate.setUTCDate(dueDate.getUTCDate() + Number(netDays));
  return dueDate.toISOString().slice(0, 10);
}

export function getBalanceStatus(balance: number, dueDate: string, today: string): BalanceStatus {
  if (balance <= 0) return "Paid";
  if (dueDate < today) return "Overdue";
  if (dueDate === today) return "Due today";
  return "Open";
}
