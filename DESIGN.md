---

> 2026-12: Theme switched to bright light (forced light mode): off-white background 228 33% 97%, white cards, rose primary 347 77% 50%, Be Vietnam Pro, radius 0.875rem. `.dark` tokens kept for opt-in dark surfaces.
name: MyMirai
description: Professional minimal club and event operations
colors:
  background: "hsl(240 6% 10%)"
  foreground: "hsl(240 5% 94%)"
  card: "hsl(240 5% 13%)"
  popover: "hsl(240 5% 15%)"
  primary: "hsl(350 76% 55%)"
  primary-foreground: "hsl(0 0% 100%)"
  secondary: "hsl(240 4% 20%)"
  muted: "hsl(240 4% 18%)"
  muted-foreground: "hsl(240 4% 68%)"
  border: "hsl(240 4% 25%)"
  ring: "hsl(350 85% 74%)"
  success: "hsl(151 54% 63%)"
  warning: "hsl(40 86% 67%)"
  info: "hsl(207 80% 73%)"
  accent: "hsl(240 4% 22%)"
  accent-foreground: "hsl(240 5% 96%)"
  destructive: "hsl(0 72% 53%)"
  destructive-foreground: "hsl(0 0% 100%)"
  input: "hsl(240 4% 31%)"
typography:
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "14px"
    lineHeight: 1.5
    letterSpacing: "0"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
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

# Design System: MyMirai

## Overview

**Creative North Star: "Mirai Operations"**

Professional minimal operating interfaces with solid charcoal surfaces and Mirai rose-red actions. Records, readable forms and actual community media lead; ornamental glass does not. Existing workflows and role boundaries remain authoritative.

**Key Characteristics:**
- Solid surfaces
- Compact operational hierarchy
- Mirai identity

## Colors

**The Semantic Role Rule.** Global CSS defines visual roles and Tailwind exposes them; controls consume roles rather than hardcoded colors. Green, amber and blue communicate states, not page decoration. MiraiSpace retains a light surface scope with dark text.

## Typography

Use the existing sans-serif stack. Management headings generally range from 24–36px; body and controls use 14–16px, labels 12–14px. Numeric comparisons use tabular figures. Letter spacing is zero. Legacy specialty screens retain their current type scales pending migration.

## Layout

Full-width solid navigation and constrained content. Admin keeps its right management rail; dashboard metrics and charts are unframed. MiraiSpace retains three desktop columns and its mobile tab structure. Tables scroll within their own container on narrow screens. Authentication remains fixed and non-scrolling. Body retains 64px bottom clearance for the fixed footer.

## Elevation & Depth

Tonal surfaces and borders establish hierarchy. Dialogs use the shared medium shadow and an overlay; ordinary content does not need a decorative glow.

## Shapes

Shared controls use 4–8px corners. Round avatars and media-specific shapes remain intact.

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
