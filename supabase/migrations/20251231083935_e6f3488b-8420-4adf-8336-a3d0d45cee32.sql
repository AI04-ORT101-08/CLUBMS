-- Add email settings columns to club_funds table
ALTER TABLE public.club_funds 
ADD COLUMN IF NOT EXISTS email_notifications_enabled boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS notify_all_on_create boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS send_payment_reminders boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS last_reminder_sent_at timestamp with time zone;

-- Create index for reminder query
CREATE INDEX IF NOT EXISTS idx_club_funds_reminder ON public.club_funds (is_active, send_payment_reminders, last_reminder_sent_at) WHERE is_active = true AND send_payment_reminders = true;