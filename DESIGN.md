---
name: MyMirai
description: Professional minimal club and event operations
colors:
  background: "hsl(36 100% 98%)"
  foreground: "hsl(22 15% 15%)"
  card: "hsl(0 0% 100%)"
  popover: "hsl(0 0% 100%)"
  primary: "hsl(357 68% 53%)"
  primary-foreground: "hsl(0 0% 100%)"
  secondary: "hsl(36 43% 93%)"
  muted: "hsl(36 40% 94%)"
  muted-foreground: "hsl(25 10% 40%)"
  border: "hsl(36 30% 86%)"
  ring: "hsl(357 68% 53%)"
  success: "hsl(152 55% 30%)"
  warning: "hsl(32 85% 33%)"
  info: "hsl(214 70% 42%)"
  accent: "hsl(36 55% 91%)"
  accent-foreground: "hsl(22 20% 20%)"
  destructive: "hsl(0 72% 48%)"
  destructive-foreground: "hsl(0 0% 100%)"
  input: "hsl(36 25% 78%)"
typography:
  body:
    fontFamily: '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "14px"
    lineHeight: 1.5
    letterSpacing: "0"
rounded:
  sm: "8px"
  md: "12px"
  lg: "14px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: "40px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
---

> 2026-12: Theme switched to bright light (forced light mode) with the warm cream palette: cream background 36 100% 98% (#FFFBF5), white cards, warm surface 36 43% 93% (#F5EFE6), red primary 357 68% 53% (#D9363E), ink foreground 22 15% 15% (#2B2420), Be Vietnam Pro, radius 0.875rem. `.dark` tokens kept for opt-in dark surfaces.

# Design System: MyMirai

## Overview

**Creative North Star: "Mirai Operations"**

Professional minimal operating interfaces with solid cream surfaces and Mirai red actions. Records, readable forms and actual community media lead; ornamental glass does not. Existing workflows and role boundaries remain authoritative.

**Key Characteristics:**
- Solid surfaces
- Compact operational hierarchy
- Mirai identity

## Colors

**The Semantic Role Rule.** Global CSS defines visual roles and Tailwind exposes them; controls consume roles rather than hardcoded colors. Green, amber and blue communicate states, not page decoration. MiraiSpace retains a light surface scope with dark text.

## Typography

Use Be Vietnam Pro, which renders Vietnamese diacritics cleanly. Management headings generally range from 24–36px; body and controls use 14–16px, labels 12–14px. Numeric comparisons use tabular figures. Letter spacing is zero. Legacy specialty screens retain their current type scales pending migration.

## Layout

Full-width solid navigation and constrained content. Admin keeps its right management rail; dashboard metrics and charts are unframed. MiraiSpace retains three desktop columns and its mobile tab structure. Tables scroll within their own container on narrow screens. Authentication remains fixed and non-scrolling. Body retains 64px bottom clearance for the fixed footer.

## Elevation & Depth

Tonal surfaces and borders establish hierarchy. Dialogs use the shared medium shadow and an overlay; ordinary content does not need a decorative glow.

## Shapes

Shared controls use 8–14px corners (radius token 0.875rem). Round avatars and media-specific shapes remain intact.

## Components

Primary buttons identify the principal action; outline and ghost variants carry secondary commands. Inputs have a solid background and visible focus ring. Popovers, menus and dialogs use solid popover surfaces. Secondary badges consume secondary tokens. Repeated records may use cards; page-wide sections should be unframed.

## Do's and Don'ts

- Do preserve actual content, brand assets, media and QR legibility.
- Do retain payment, authentication and ticket security behavior.
- Do use semantic roles for new controls.
- Do not reintroduce decorative background effects or heavy glass.
- Do not treat legacy specialist hardcoded styles as design-system precedents.

## Migration Coverage

The shared foundation and primary admin, events, auth, customer, social-feed and payment shells have been migrated. Specialist social hubs, contest panels, some management forms, and protected ticket content still contain legacy styles and are not declared fully redesigned. Purchase/check-in workflows need an active event for live verification.
