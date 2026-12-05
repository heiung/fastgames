# Design System Master File

> **LOGIC:** Strictly follow the flat Red & White brand identity rules below.
> **Source of Truth:** `docs/brand-guidelines.md`, `design-system/fast-games/tokens.json`, `design-system/fast-games/tokens.css`.

---

**Project:** Fast Games
**Updated:** 2026-12-04
**Category:** Card & Board Game Platform (2D & 3D)
**Identity Style:** Flat Solid Monochromatic Red & White · Symbol-Only Isometric Fast-Cube Logo

---

## Global Rules

### Color Palette (Solid Hex Only — Zero Gradients)

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary Brand Red | `#DC2626` | `--color-primary` |
| Primary Hover (Crimson Deep) | `#B91C1C` | `--color-primary-hover` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary Tint (Red 50) | `#FEF2F2` | `--color-secondary` |
| On Secondary | `#B91C1C` | `--color-on-secondary` |
| Accent / Dark Ink | `#18181B` | `--color-accent` |
| On Accent | `#FFFFFF` | `--color-on-accent` |
| Background (Canvas Off-White) | `#F8FAFC` | `--color-background` |
| Foreground (Neutral Ink) | `#18181B` | `--color-foreground` |
| Card (Pure White) | `#FFFFFF` | `--color-card` |
| Card Foreground | `#18181B` | `--color-card-foreground` |
| Muted Surface | `#F4F4F5` | `--color-muted` |
| Muted Foreground | `#52525B` | `--color-muted-foreground` |
| Border | `#E4E4E7` | `--color-border` |
| Soft Red Border | `#FECACA` | `--color-red-border` |
| Destructive (Crimson Dark) | `#991B1B` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Focus Ring | `#DC2626` | `--color-ring` |

**Color Notes:** Flat solid Red (`#DC2626`) + Pure White (`#FFFFFF`) on clean off-white canvas (`#F8FAFC`) with neutral ink (`#18181B`).

### Typography

- **Heading Font:** `Be Vietnam Pro`, `Inter`, sans-serif
- **Body Font:** `Be Vietnam Pro`, `Inter`, sans-serif
- **Mono Font:** `JetBrains Mono`, monospace
- **Mood:** flat, geometric, sharp, clean, crisp, high-contrast, modern tabletop

---

## Logo Rules (Symbol-Only)

- **Mark:** Isometric Fast-Cube (`public/brand/logo-primary.svg`, `logo-inverted.svg`, `logo-symbol-red.svg`, `logo-symbol-white.svg`, `public/favicon.svg`)
- **Zero Text:** Never place letters, acronyms, or words inside the logo SVG.
- **Zero Gradients:** Never apply `linear-gradient`, `radial-gradient`, blurs, or colored shadows.

---

## Component Specs

### Buttons
- `primary`: Solid `#DC2626` background, `#FFFFFF` text, `#B91C1C` hover.
- `accent`: Solid `#FFFFFF` background, `#DC2626` text, `2px` `#DC2626` border, `#FEF2F2` hover.
- `secondary`: Solid `#F4F4F5` background, `#18181B` text, `#E4E4E7` border.
- `destructive`: Solid `#991B1B` background, `#FFFFFF` text, `#7F1D1D` hover.

### Cards & Surfaces
- Cards use solid `#FFFFFF` background with `1px solid #E4E4E7` border (`hover:border-[#DC2626]` for interactive cards).
- Nested inset panels inside white cards use `#F8FAFC` or `#FEF2F2`.

---

## Anti-Patterns (Do NOT Use)

- ❌ **Any CSS or SVG Gradients** (`linear-gradient`, `radial-gradient`, `bg-gradient-*`)
- ❌ **Text inside Logo Marks** (no letters, initials, or words inside `<BrandLogo />` or `/brand/*.svg`)
- ❌ **Off-brand rainbow UI accents** (avoid emerald/amber/purple UI chrome outside physical game piece identity colors)
- ❌ **Emojis as icons** — Use Lucide SVG icons or `<BrandLogo />`
- ❌ **Low contrast text** — Maintain >= 4.5:1 contrast ratio (`#FFFFFF` on `#DC2626` = 4.83:1, `#18181B` on `#FFFFFF` = 17.7:1)
