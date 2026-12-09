import { describe, expect, it } from "vitest";
import { isValidIsoDate, parseAuditDateBound } from "./date-bounds";

describe("date bounds and audit filter parsing", () => {
  it("validates real calendar ISO dates", () => {
    expect(isValidIsoDate("2026-12-09")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("12/09/2026")).toBe(false);
  });

  it("parses Asia/Manila audit date bounds without rejecting valid dates due to UTC offset", () => {
    expect(parseAuditDateBound(null)).toBeNull();
    expect(parseAuditDateBound("")).toBeNull();
    expect(parseAuditDateBound("2026-12-09")).toBe("2026-12-08T16:00:00.000Z");
    expect(parseAuditDateBound("2026-12-09", true)).toBe("2026-12-09T16:00:00.000Z");
    expect(parseAuditDateBound("2026-02-31")).toBeUndefined();
  });
});
