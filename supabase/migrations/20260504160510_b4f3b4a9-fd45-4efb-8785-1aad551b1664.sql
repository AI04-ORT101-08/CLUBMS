
-- Replace like fraud check: only flag when multiple device_ids on same IP interact with same item
CREATE OR REPLACE FUNCTION public.check_polaroid_fraud()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_device_ids text[];
  v_user_ids uuid[];
  v_item_post_id uuid;
BEGIN
  SELECT post_id INTO v_item_post_id FROM public.polaroid_items WHERE id = NEW.item_id;

  IF NEW.ip_address IS NOT NULL THEN
    -- Find distinct device_ids from same IP on same item within 1 hour
    SELECT array_agg(DISTINCT device_id), array_agg(DISTINCT user_id)
    INTO v_device_ids, v_user_ids
    FROM (
      SELECT device_id, user_id FROM public.polaroid_item_likes
      WHERE item_id = NEW.item_id AND ip_address = NEW.ip_address AND created_at > now() - interval '1 hour'
      UNION ALL
      SELECT NEW.device_id, NEW.user_id
    ) sub
    WHERE device_id IS NOT NULL;

    IF array_length(v_device_ids, 1) >= 2 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('like_multi_device', NEW.ip_address, NEW.device_id, v_user_ids, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', 'like', 'device_ids', to_jsonb(v_device_ids), 'trigger', 'multiple_devices_same_ip'));
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Replace share fraud check
CREATE OR REPLACE FUNCTION public.check_polaroid_share_fraud()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_device_ids text[];
  v_user_ids uuid[];
  v_item_post_id uuid;
BEGIN
  SELECT post_id INTO v_item_post_id FROM public.polaroid_items WHERE id = NEW.item_id;

  IF NEW.ip_address IS NOT NULL THEN
    SELECT array_agg(DISTINCT device_id), array_agg(DISTINCT user_id)
    INTO v_device_ids, v_user_ids
    FROM (
      SELECT device_id, user_id FROM public.polaroid_item_shares
      WHERE item_id = NEW.item_id AND ip_address = NEW.ip_address AND created_at > now() - interval '1 hour'
      UNION ALL
      SELECT NEW.device_id, NEW.user_id
    ) sub
    WHERE device_id IS NOT NULL;

    IF array_length(v_device_ids, 1) >= 2 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('share_multi_device', NEW.ip_address, NEW.device_id, v_user_ids, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', 'share', 'device_ids', to_jsonb(v_device_ids), 'trigger', 'multiple_devices_same_ip'));
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Add ip_address and device_id columns to polaroid_item_comments for fraud tracking
ALTER TABLE public.polaroid_item_comments
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS device_id text;

-- Create comment fraud check function
CREATE OR REPLACE FUNCTION public.check_polaroid_comment_fraud()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_device_ids text[];
  v_user_ids uuid[];
  v_item_post_id uuid;
BEGIN
  SELECT post_id INTO v_item_post_id FROM public.polaroid_items WHERE id = NEW.item_id;

  IF NEW.ip_address IS NOT NULL THEN
    SELECT array_agg(DISTINCT device_id), array_agg(DISTINCT user_id)
    INTO v_device_ids, v_user_ids
    FROM (
      SELECT device_id, user_id FROM public.polaroid_item_comments
      WHERE item_id = NEW.item_id AND ip_address = NEW.ip_address AND created_at > now() - interval '1 hour'
      UNION ALL
      SELECT NEW.device_id, NEW.user_id
    ) sub
    WHERE device_id IS NOT NULL;

    IF array_length(v_device_ids, 1) >= 2 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('comment_multi_device', NEW.ip_address, NEW.device_id, v_user_ids, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', 'comment', 'device_ids', to_jsonb(v_device_ids), 'trigger', 'multiple_devices_same_ip'));
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_polaroid_comment_fraud_check
AFTER INSERT ON public.polaroid_item_comments
FOR EACH ROW EXECUTE FUNCTION public.check_polaroid_comment_fraud();
