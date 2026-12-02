# Website simplification

## Fund management (2026-12-02)
- [x] Redesign the fund list and management dialog for light desktop and mobile use
- [x] Verify signed-in fund list, member filters, scrolling and creation form without changing payments (temporary admin; 45 members, 2 paid, 43 unpaid; no overflow or runtime errors)

## Club email (2026-12-02)
- [x] Redesign recipient selection and composer for desktop and mobile
- [x] Replace decorative mail template with a plain readable letter and preserve Vietnamese text
- [x] Verify selection, filters, preview and send results
- [x] Send a real sample email to the user-provided address (one sent, zero failed; inbox receipt not observed)

## Superadmin navigation (2026-12-02)
- [x] Reorganize overview with quick actions and pending work
- [x] Expose the complete desktop menu on mobile, with readable labels and close-on-selection
- [x] Verify signed-in desktop and mobile navigation (temporary superadmin): payment dialog, settings navigation, labels after desktop collapse, no horizontal overflow or runtime errors

## Done
- [x] MiraiSpace paused behind superadmin toggle (routes gated, links hidden)
- [x] Speaker feature removed (routes redirect, menu item gone)
- [x] Simple home page with 3 main actions
- [x] Fund / bug-report emails moved to fixed mailer
- [x] Admin menu regrouped into Sự kiện / Thành viên / Tài chính & dữ liệu / Liên lạc / Hệ thống
- [x] Warm cream + red light palette applied site-wide (DESIGN.md and design.json synced)

## Open
- [ ] Shared page header for admin pages
- [ ] Per-page UI cleanup in order: Login → Dashboard → Events/Tickets/Kiosk → Members → Finance → rest
- [ ] Stability sweep: error/empty/loading states on main pages, monitoring findings

## Light & intuitive UI pass (2026-12-01)
- [x] Lighter page transitions and visual weight site-wide
- [x] Public pages (home, buy ticket, check ticket, login)
- [x] Admin overview, sidebar, shared page header
- [x] Club member pages, members list, registration approval, funds
