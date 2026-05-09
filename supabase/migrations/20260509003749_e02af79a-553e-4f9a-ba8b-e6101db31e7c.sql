ALTER TABLE public.space_posts
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz;

CREATE INDEX IF NOT EXISTS space_posts_pinned_idx
  ON public.space_posts (is_pinned, pinned_at DESC)
  WHERE is_pinned = true;