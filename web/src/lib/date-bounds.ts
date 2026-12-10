export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseAuditDateBound(value: string | null, inclusiveEnd = false): string | null | undefined {
  if (!value) return null;
  if (!isValidIsoDate(value)) return undefined;
  const date = new Date(`${value}T00:00:00+08:00`);
  if (!Number.isFinite(date.getTime())) return undefined;
  if (inclusiveEnd) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
}
