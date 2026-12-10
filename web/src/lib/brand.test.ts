import { describe, expect, it } from "vitest";
import { KKG_BRAND, formatBrandTitle } from "./brand";

describe("KKG_BRAND tokens and title helper", () => {
  it("exposes consistent KKG brand names, asset paths, and dark command center colors", () => {
    expect(KKG_BRAND.name).toBe("KKG");
    expect(KKG_BRAND.fullName).toBe("KKG ERP");
    expect(KKG_BRAND.assets.logoPng).toBe("/kkg-logo.png");
    expect(KKG_BRAND.assets.logoSvg).toBe("/kkg-logo.svg");
    expect(KKG_BRAND.colors.canvas).toBe("#060911");
    expect(KKG_BRAND.colors.cyan).toBe("#22d3ee");
    expect(KKG_BRAND.colors.indigo).toBe("#4f46e5");
  });

  it("formats page titles with the KKG ERP suffix", () => {
    expect(formatBrandTitle()).toBe("KKG ERP");
    expect(formatBrandTitle("   ")).toBe("KKG ERP");
    expect(formatBrandTitle("Reports")).toBe("Reports · KKG ERP");
  });
});
