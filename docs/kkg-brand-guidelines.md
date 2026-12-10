# KKG Brand & Dark Mode Command Center Guidelines

## Brand Identity
- **Short Name:** `KKG`
- **Platform Name:** `KKG ERP`
- **Portal Subtitle:** `Command Center` / `Enterprise Platform`

## Logo Assets
- **Primary Raster Emblem (512×512 PNG):** `web/public/kkg-logo.png` — interlocking geometric cyan-to-indigo **KKG** prism monogram on an obsidian rounded square badge.
- **Scalable Vector Emblem (SVG):** `web/public/kkg-logo.svg`
- **App Router Favicon:** `web/src/app/icon.svg`
- **Reusable React Components:** `KkgLogo` and `KkgLogoMark` in `web/src/components/kkg-logo.tsx`

## Dark Mode Command Center Palette
| Token | Hex | Usage |
|---|---|---|
| Canvas | `#060911` | Primary application background |
| Surface | `#0d1322` | Elevated glass cards, modals, dialogs |
| Surface Raised | `#11192c` | Secondary inset panels and table headers |
| Electric Cyan | `#22d3ee` | Primary highlights, active nav, focus rings |
| Royal Indigo | `#4f46e5` | Primary gradient pair and accent glow |
| Primary Ink | `#f1f5f9` | High-contrast body and heading text |

## Print & Export Rule
All dark command center tokens remain screen-only; `@media print` in `web/src/app/globals.css` resets `.report-print-area` to `#ffffff` paper with `#111827` text so PDF exports stay clean and legible.
