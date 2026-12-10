export const KKG_BRAND = {
  name: "KKG",
  fullName: "KKG ERP",
  subtitle: "Command Center",
  platformLabel: "Enterprise Platform",
  description: "KKG enterprise business platform for customers, products, sales, payments, HR, and reporting.",
  assets: {
    logoPng: "/kkg-logo.png",
    logoSvg: "/kkg-logo.svg",
  },
  colors: {
    canvas: "#060911",
    surface: "#0d1322",
    surfaceRaised: "#11192c",
    cyan: "#22d3ee",
    indigo: "#4f46e5",
    ink: "#f1f5f9",
  },
} as const;

export function formatBrandTitle(pageTitle?: string): string {
  const clean = pageTitle?.trim();
  return clean ? `${clean} · ${KKG_BRAND.fullName}` : KKG_BRAND.fullName;
}
