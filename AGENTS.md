# Project rules

- Define visual roles in `src/index.css` and expose them through Tailwind tokens; shared UI primitives consume these roles so every route inherits a coherent theme.
- Keep redesign work presentation-only: existing authentication, authorization, queries, payments and ticket security remain unchanged unless explicitly requested.
- Maintain the shared `GlassBackground` export as the route shell, without decorative backgrounds; its existing route-specific top spacing prevents navigation regressions.
- Normalize legacy utility styling in source rather than broad global overrides, so media, QR codes and theme-local content preserve their intended colors.
- Keep DESIGN.md and .impeccable/design.json synchronized when shared visual roles change; they document the implemented system and explicitly distinguish legacy migration coverage.
- Gate optional modules with `useFeatureFlag` (system_settings `{enabled}`) and route-level gates like `SpaceDisabledGate`, so they can be paused without deleting data.
- Edge functions send SMTP mail through `supabase/functions/_shared/smtp.ts` (nodemailer, base64 + plain-text), never denomailer, which corrupts Vietnamese text.
- Admin desktop and mobile navigation share AdminSidebar items and callbacks; a visible menu trigger, mobile-expanded labels, and close-on-selection keep every existing tool reachable on touch screens.
- Club email preview and outgoing HTML use the same escaped plain-text template; email-only semantic colors are embedded because mail clients cannot inherit application CSS variables.
- Fund management uses one responsive fund register and one filtered member list inside a bounded scrollable dialog, so mobile and desktop retain the same actions without duplicate layouts.
