
-- fund_payments: cascade delete when fund is deleted
ALTER TABLE public.fund_payments DROP CONSTRAINT fund_payments_fund_id_fkey;
ALTER TABLE public.fund_payments ADD CONSTRAINT fund_payments_fund_id_fkey
  FOREIGN KEY (fund_id) REFERENCES public.club_funds(id) ON DELETE CASCADE;

-- fund_payments: cascade delete when user profile is deleted
ALTER TABLE public.fund_payments DROP CONSTRAINT fund_payments_user_id_fkey;
ALTER TABLE public.fund_payments ADD CONSTRAINT fund_payments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- event_registrations: cascade delete when event is deleted
ALTER TABLE public.event_registrations DROP CONSTRAINT event_registrations_event_id_fkey;
ALTER TABLE public.event_registrations ADD CONSTRAINT event_registrations_event_id_fkey
  FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE CASCADE;
