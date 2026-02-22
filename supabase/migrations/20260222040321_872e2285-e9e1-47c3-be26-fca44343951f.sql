
-- Add resolved_at column to track when bug was marked resolved
ALTER TABLE public.bug_reports ADD COLUMN IF NOT EXISTS resolved_at timestamp with time zone;

-- Add in_progress status support (no constraint needed, status is just text)
