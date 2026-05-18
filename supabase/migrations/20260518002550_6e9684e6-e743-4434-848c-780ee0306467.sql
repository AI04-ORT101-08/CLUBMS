
ALTER TABLE public.fpt_student_registrations
  ADD COLUMN IF NOT EXISTS ticket_type text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS payment_token uuid,
  ADD COLUMN IF NOT EXISTS event_registration_id uuid REFERENCES public.event_registrations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_fpt_student_payment_token ON public.fpt_student_registrations(payment_token);
