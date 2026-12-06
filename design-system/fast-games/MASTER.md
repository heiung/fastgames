# Design System Master File

> **LOGIC:** Strictly follow the flat-color Fast Games Identity System v4.0 rules below.
> **Source of Truth:** `shared/brandMark.ts`, `shared/gameBrand.ts`, `docs/brand-guidelines.md`, `design-system/fast-games/tokens.json`, `design-system/fast-games/tokens.css`.

---

**Project:** Fast Games
**Updated:** 2026-12-06
**Category:** Card & Board Game Platform (19 Titles, 2D & 3D)
**Identity Style:** Flat Color (Zero Gradients) · "Xúc Xắc Tia Chớp" (Lightning Die) Master Mark + Tactile Game Tile 8-Hue System for 19 Titles

---

## Global Rules

### Color Palette (Solid Hex Only — 70 / 20 / 10 Proportion, Zero Gradients)

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Signal Red (Primary CTA / Master Tile) | `#DC2626` | `--color-primary` |
| Crimson Hover | `#B91C1C` | `--color-primary-hover` |
| Crimson Deep (Tile Lip / Destructive) | `#991B1B` | `--color-destructive` |
| Red Tint | `#FEF2F2` | `--color-secondary` |
| Midnight (Hero / Footer / Primary Ink) | `#0F172A` | `--color-midnight` / `--color-foreground` |
| Midnight Surface | `#1E293B` | `--color-midnight-elevated` |
| Amber Accent (Lightning / Elo / Waiting) | `#F59E0B` (`#FBBF24` / `#B45309`) | `--color-amber` |
| Jade Accent (Live / Win / Voice) | `#0D9488` (`#0F766E`) | `--color-jade` |
| Slate 600 (Body) | `#475569` | `--color-ink-soft` |
| Slate 500 (Muted) | `#64748B` | `--color-muted-foreground` |
| Slate 200 (Border) | `#E2E8F0` | `--color-border` |
| Slate 100 (Surface) | `#F1F5F9` | `--color-muted` |
| Slate 50 (Canvas) | `#F8FAFC` | `--color-background` |
| Pure White | `#FFFFFF` | `--color-card` / `--color-on-primary` |

### 8 Curated Game Hues

- `crimson` (`#DC2626`): Cờ Tướng, UNO, Catan
- `amber` (`#D97706`): Ô Ăn Quan, Cờ Vây
- `emerald` (`#059669`): Cờ Lật (Othello), Cờ Tỷ Phú
- `teal` (`#0D9488`): Cờ Ca-rô, Codenames
- `blue` (`#2563EB`): Nối 4, Bắn Tàu
- `violet` (`#7C3AED`): Splendor, Avalon, Spyfall
- `rose` (`#DB2777`): Cờ Cá Ngựa, Mèo Nổ
- `midnight` (`#334155`): Cờ Vua, Domino, Ma Sói

### Typography

- **Heading Font:** `Be Vietnam Pro`, `Inter`, sans-serif
- **Body Font:** `Be Vietnam Pro`, `Inter`, sans-serif
- **Mono Font:** `JetBrains Mono`, monospace

---

## Logo & Game Emblem Rules

- **Master Mark:** "Xúc Xắc Tia Chớp" (Lightning Die) on a `64×64` tactile tile (`base: 4,7,56,54 rx=15`, `face: 4,3,56,54 rx=15`, safe area `12..52`).
- **19 Game Emblems:** Shared `64×64` tactile Game Tile frame, 8 curated hues, 3 flat tones (`glyph` `#FFFFFF`, `soft` hue tint, `detail` hue deep), generated via `npm run brand:assets`.
- **Zero Text:** Never place letters, initials, or numbers inside the master logo or any game emblem SVG.
- **Zero Gradients:** Never apply `linear-gradient`, `radial-gradient`, filters, or drop shadows on logos or brand SVGs.

---

## Anti-Patterns (Do NOT Use)

- ❌ Any CSS or SVG gradients in brand assets or UI shell
- ❌ Text or numbers inside `<BrandLogo />`, `<GameLogo />`, or `public/brand/**/*.svg`
- ❌ Mixing legacy neutral grey hexes (`#171717`, `#525252`, `#737373`, `#E5E5E5`, `#FAFAFA`) into the Slate system
- ❌ Colored top/side accent bars inside cards or dialog frames
