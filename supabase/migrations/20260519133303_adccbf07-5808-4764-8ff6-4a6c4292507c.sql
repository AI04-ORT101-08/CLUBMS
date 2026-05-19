ALTER TABLE public.fpt_student_registrations
  ALTER COLUMN student_doc_url DROP NOT NULL;

ALTER TABLE public.fpt_student_registrations
  ADD COLUMN IF NOT EXISTS payment_link_sent_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_link_last_sent_at timestamp with time zone;