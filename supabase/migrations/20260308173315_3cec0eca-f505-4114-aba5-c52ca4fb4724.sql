
-- Clean up duplicates first (keep only the earliest one per user/event)
DELETE FROM public.space_vouchers
WHERE id NOT IN (
  SELECT DISTINCT ON (user_id, event_id) id
  FROM public.space_vouchers
  ORDER BY user_id, event_id, created_at ASC
);

-- Now add unique constraint
ALTER TABLE public.space_vouchers ADD CONSTRAINT unique_user_event_voucher UNIQUE (user_id, event_id);
