---
name: ExamNation Design System
description: Clean, high-precision contemporary exam platform and 30-year PYQ archive for serious civil services aspirants
colors:
  primary: "#2563EB"
  primary-hover: "#1D4ED8"
  primary-tint: "#EFF6FF"
  primary-dark-mode: "#3B82F6"
  primary-text-dark-mode: "#60A5FA"
  navy: "#0F172A"
  navy-border: "#1E293B"
  success: "#10B981"
  success-text: "#047857"
  rewards: "#F59E0B"
  rewards-text: "#B45309"
  rewards-tint: "#FFFBEB"
  secondary: "#0D9488"
  secondary-dim: "#0F766E"
  canvas: "#F8FAFC"
  neutral-surface: "#FFFFFF"
  neutral-subtle: "#F1F5F9"
  neutral-dark-bg: "#0B1120"
  neutral-dark-surface: "#0F172A"
  neutral-dark-subtle: "#1E293B"
  text-primary: "#0F172A"
  text-secondary: "#475569"
  text-muted: "#5B677A"
  text-dark-primary: "#F8FAFC"
  text-dark-secondary: "#A3B0C2"
  border: "#E2E8F0"
  border-subtle: "#F1F5F9"
  border-dark: "#1E293B"
  status-answered: "#10B981"
  status-unanswered: "#EF4444"
  status-review: "#7C3AED"
  status-highlight: "#2563EB"
typography:
  display:
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  devanagari:
    fontFamily: "'Noto Sans Devanagari', Inter, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.75
  kannada:
    fontFamily: "'Noto Sans Kannada', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.75
  mono:
    fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 500
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-navy:
    backgroundColor: "{colors.navy}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
  card-modern:
    backgroundColor: "{colors.neutral-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "24px"
  badge-pill:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary-hover}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
---

# Design System

<!-- impeccable:design-schema 1 -->

## Overview

ExamNation (examnation.in) is **clean, premium and minimal**: rounded cards, subtle borders, and gamification used only where it rewards real progress (XP, streaks, badges). Tagline: **Prepare. Practice. Prevail.**

The palette has five roles: **Primary** blue `#2563EB` for action and brand, **Navy** `#0F172A` for authority and selected states, **Success** `#10B981`, **Rewards** amber `#F59E0B` for gamification, on a **Canvas** of `#F8FAFC`. Dark mode is built from the same navy family (`#0B1120` / `#0F172A` / `#1E293B`), so the brand reads as one system in both themes.

## Logo

- The mark is an open book in blues with amber/orange pages (the Rewards colour). Master: `brand/logo-master.png`, kept out of `public/` so it isn't served.
- The wordmark is live text, not an image: "Exam" in the text colour and "Nation" in Primary (`#60A5FA` in dark mode), Plus Jakarta Sans 800, `-0.03em` tracking. `BrandLogo` renders icon + wordmark, `BrandMark` the icon alone (for tight spaces such as the test-screen header), and `BrandWordmark` the text alone.
- Generated files, all from `node scripts/build-brand-assets.js`: `public/logo-icon.webp`, `favicon.ico` (also copied to `src/app/`), `favicon.png`, `apple-touch-icon.png` and `og-image.png` (1200×630 social preview).
- Don't recolour, outline or put the mark on a tile; leave clear space of at least a quarter of its height.

## Hero image

- Master: `brand/hero-master.png`, a government building with the national flag on the right and open sky on the left. The script builds `public/hero.webp` (1774px) and `public/hero-900.webp` (phones).
- Desktop: the image fills the hero behind the copy, with a left-to-right fade from the surface colour so the headline sits on clean sky. Phones: the copy is centred and the image shows as a strip beneath it, cropped to the building. Dark mode dims it (`brightness(0.55)`).

## Colors

### Brand
- **Primary** `#2563EB` (hover `#1D4ED8`, deeper `#1E40AF`, tint `#EFF6FF`): main actions, links, accent buttons, active navigation, focus rings, selected options. White text on it is 5.2:1. For primary-coloured *text* use `#1D4ED8` (light) / `#60A5FA` (dark). Dark-mode fills use `#3B82F6`.
- **Navy** `#0F172A` (border `#1E293B`): selected pills and filters, dark CTA panels, leaderboard "you" row, headings. On dark surfaces navy disappears, so dark mode swaps navy CTAs for Primary.
- **Rewards** `#F59E0B` (text `#B45309` light / `#FBBF24` dark, tint `#FFFBEB`, border `#FDE68A`): XP, streak flames, badges, "medium" difficulty. Only for gamification and highlights, never for main actions.
- **Success** `#10B981` (text `#047857`): answered, correct, completion.
- **Secondary Teal** `#0D9488`: performance metrics and syllabus domain tags.

Code note: the CSS variables `--brand-orange*` and `--brand-saffron*` are legacy names. `--brand-orange` now holds Primary blue, `--brand-saffron` holds Rewards amber, and `--brand-indigo` / `--brand-navy` hold Navy. Prefer `--brand-blue` and `--rewards*` in new code.

### Canvas & Surfaces
- **Canvas**: `#F8FAFC`, the page background.
- **Card Surface**: `#FFFFFF`.
- **Sub-surface**: `#F1F5F9`, for side panels, question palettes and toolbars.
- **Dark Canvas** `#0B1120`, **Dark Surface** `#0F172A`, **Dark Sub-surface / Border** `#1E293B`.

### Text
- **Primary**: `#0F172A`. **Secondary**: `#475569`. **Muted**: `#5B677A` (4.9:1 on sub-surfaces).

### Exam CBT Semantic Status
- **Answered / Success**: `#10B981`.
- **Unanswered / Error**: `#EF4444`.
- **Review / Bookmark**: `#7C3AED`.
- **Current / Active**: `#2563EB`.
- **Streak**: `#F59E0B`.

## Typography

- **Headlines & Display**: `Plus Jakarta Sans` (`--font-display`), weights 600–800, `-0.02em` to `-0.03em` tracking.
- **Body, UI & Question Statements**: `Inter` (`--font-sans`) with `lineHeight: 1.65` so multi-line assertions are easy to scan.
- **Hindi / Devanagari**: `Noto Sans Devanagari` at `106%` size with `lineHeight: 1.75` to balance visual weight with Latin text.
- **Kannada**: `Noto Sans Kannada`.
- **Numbers & Timers**: `JetBrains Mono` (`--font-mono`).
- **Equations**: KaTeX, inline or centred, for CSAT reasoning and statistics.

## Layout

- **Strict Vertical Rhythm**: Systematic 8px baseline grid (`8px`, `16px`, `24px`, `32px`).
- **Maximum Reading Line Length**: Question bodies constrained to `72ch` (characters) max to prevent eye fatigue across wide desktop displays.
- **Modern Sticky Navbar**: Glassmorphic backdrop blur (`backdrop-filter: blur(12px); background: rgba(255,255,255,0.85);`) with subtle bottom border (`#E2E8F0`).
- **Dual Pane CBT Desktop Layout**: 
  - Left pane (72%): Question statement, passage, options, and action controls.
  - Right pane (28%): Question palette grid, time remaining countdown, and section jumper.

## Elevation & Depth

- **Smooth Ambient Multi-Stop Shadows**: Soft, diffused modern shadows replacing harsh offset borders.
  - `--shadow-sm`: `0 1px 2px 0 rgba(0, 0, 0, 0.05)`
  - `--shadow-card`: `0 1px 3px 0 rgba(0, 0, 0, 0.06), 0 1px 2px -1px rgba(0, 0, 0, 0.04)`
  - `--shadow-card-hover`: `0 10px 20px -3px rgba(0, 0, 0, 0.07), 0 4px 6px -4px rgba(0, 0, 0, 0.03)`
  - `--shadow-lg`: `0 20px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.02)`
- **Tonal Layering**: Containers use subtle border boundaries (`#E2E8F0` in light mode, `#1E293B` in dark mode) paired with clean solid fills.

## Shapes

- **Modern Rounded Scale**:
  - Micro badges, status dots, and keyboard keys: `6px` (`--radius-sm`)
  - Buttons and inputs: `8px` (`--radius`)
  - Option cards and panels: `12px` (`--radius-lg`)
  - Large feature containers and modals: `16px` (`--radius-xl`)
  - Pill badges and avatar tags: `9999px` (`rounded-full`)

## Components

### 1. Modern Question Card
- High-contrast pure white container with subtle `1px solid #E2E8F0` border and soft ambient shadow.
- Clean assertion numbering (`1.`, `2.`, `(a)`, `(b)`).
- Distinct option selection state: subtle blue tint (`#EFF6FF`), solid blue border (`#2563EB`), smooth radio ring indicator.

### 2. Modern Navigation Matrix
- Compact number grid (1–100 for GS, 1–80 for CSAT).
- Smooth rounded chips (`6px` radius).
- Distinct status color fill per question state (Answered, Marked for Review, Not Visited).

## Do's and Don'ts

### Do's
- **Do** use subtle, soft borders (`1px solid #E2E8F0`) and diffused multi-stop shadows.
- **Do** maintain high contrast (> 4.5:1 for body, > 3:1 for large text) in both Light and Dark themes.
- **Do** provide smooth transitions (`transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1)`) on interactive controls.
- **Do** treat keyboard navigation as a first-class feature for CBT testing.

### Don'ts
- **Don't** use harsh 90s-style solid offset shadows (`2px 2px 0px #1E1E1E`).
- **Don't** use thick black outlines (`1.5px solid #1E1E1E`) on white cards.
- **Don't** use yellow retro badges (`#FEF08A` with black borders); use subtle refined tints instead.
- **Don't** use decorative rainbow text gradients (`background-clip: text`) on headings or numbers.
