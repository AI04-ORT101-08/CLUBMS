
-- Allow space_likes & space_comments to target a repost instead of a post
ALTER TABLE public.space_likes ADD COLUMN IF NOT EXISTS repost_id uuid REFERENCES public.space_reposts(id) ON DELETE CASCADE;
ALTER TABLE public.space_likes ALTER COLUMN post_id DROP NOT NULL;

-- Drop old unique then re-create allowing repost target
ALTER TABLE public.space_likes DROP CONSTRAINT IF EXISTS space_likes_post_id_user_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS space_likes_post_user_uniq ON public.space_likes(post_id, user_id) WHERE post_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS space_likes_repost_user_uniq ON public.space_likes(repost_id, user_id) WHERE repost_id IS NOT NULL;

ALTER TABLE public.space_likes
  DROP CONSTRAINT IF EXISTS space_likes_target_check;
ALTER TABLE public.space_likes
  ADD CONSTRAINT space_likes_target_check CHECK (
    (post_id IS NOT NULL AND repost_id IS NULL) OR (post_id IS NULL AND repost_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_space_likes_repost_id ON public.space_likes(repost_id);

-- space_comments
ALTER TABLE public.space_comments ADD COLUMN IF NOT EXISTS repost_id uuid REFERENCES public.space_reposts(id) ON DELETE CASCADE;
ALTER TABLE public.space_comments ALTER COLUMN post_id DROP NOT NULL;

ALTER TABLE public.space_comments
  DROP CONSTRAINT IF EXISTS space_comments_target_check;
ALTER TABLE public.space_comments
  ADD CONSTRAINT space_comments_target_check CHECK (
    (post_id IS NOT NULL AND repost_id IS NULL) OR (post_id IS NULL AND repost_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_space_comments_repost_id ON public.space_comments(repost_id);
