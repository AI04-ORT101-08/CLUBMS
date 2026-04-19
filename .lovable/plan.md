
User wants the "Vé đã bán" stat card in EventAnalytics split into 3 categories: FPT tickets, normal purchased tickets, and manually-sent tickets.

Need to check EventAnalytics.tsx to see current structure and how to differentiate ticket types.

Differentiation logic:
- FPT tickets: `tickets.is_fpt_student = true`
- Manual tickets: `event_registrations.payment_method = 'manual'` (need to verify) or registration created by admin without payment
- Normal: paid via sepay/regular flow

Need to check how manual tickets are stored — likely `manual-send-ticket` edge function creates registrations with a specific payment_method like `'manual'` or directly creates tickets.

## Plan

**Goal:** Split the "Vé đã bán" card in Event Analytics into 3 separate breakdowns.

### Changes
1. **`src/components/EventAnalytics.tsx`**
   - In the `metrics` `useMemo`, compute 3 counters from the registrations + tickets data:
     - `fptTickets` — count tickets where `is_fpt_student = true`
     - `manualTickets` — count tickets from registrations with `payment_method = 'manual'` (or equivalent marker used by `manual-send-ticket`)
     - `normalTickets` — remaining paid tickets (sepay/kiosk)
   - Replace the single "Vé đã bán" stat card with either:
     - One main "Vé đã bán" card showing total + a small breakdown line (FPT / Thường / Thủ công), OR
     - Three separate compact cards in the stats grid.
   - Use the second approach (3 cards) for clearer visualization, keeping consistent styling with existing cards (icon + color: orange for FPT, pink for normal, blue for manual).

2. **Verify payment_method values** by checking `manual-send-ticket/index.ts` to confirm the exact marker used for manually-sent tickets so the filter is accurate.

### Technical notes
- No DB schema changes needed — all data already present in `tickets.is_fpt_student` and `event_registrations.payment_method`.
- Excel export in EventAnalytics can stay unchanged (out of scope).
