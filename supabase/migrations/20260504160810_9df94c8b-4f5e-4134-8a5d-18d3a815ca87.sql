
-- Change fraud_logs foreign keys from SET NULL to CASCADE
ALTER TABLE public.polaroid_fraud_logs
  DROP CONSTRAINT IF EXISTS polaroid_fraud_logs_post_id_fkey,
  DROP CONSTRAINT IF EXISTS polaroid_fraud_logs_item_id_fkey;

ALTER TABLE public.polaroid_fraud_logs
  ADD CONSTRAINT polaroid_fraud_logs_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.space_posts(id) ON DELETE CASCADE,
  ADD CONSTRAINT polaroid_fraud_logs_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.polaroid_items(id) ON DELETE CASCADE;
