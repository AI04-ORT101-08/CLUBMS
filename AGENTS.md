# Project rules

- Define visual roles in `src/index.css` and expose them through Tailwind tokens; shared UI primitives consume these roles so every route inherits a coherent theme.
- Keep redesign work presentation-only: existing authentication, authorization, queries, payments and ticket security remain unchanged unless explicitly requested.
- Maintain the shared `GlassBackground` export as the route shell, without decorative backgrounds; its existing route-specific top spacing prevents navigation regressions.
- Normalize legacy utility styling in source rather than broad global overrides, so media, QR codes and theme-local content preserve their intended colors.