
-- Add is_polaroid flag to space_posts
ALTER TABLE public.space_posts ADD COLUMN IF NOT EXISTS is_polaroid boolean NOT NULL DEFAULT false;

-- Polaroid items: individual photos in a polaroid post
CREATE TABLE public.polaroid_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.space_posts(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  caption text,
  display_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_polaroid_items_post_id ON public.polaroid_items(post_id);

ALTER TABLE public.polaroid_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can view polaroid items" ON public.polaroid_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Superadmins can insert polaroid items" ON public.polaroid_items FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'superadmin'));
CREATE POLICY "Superadmins can delete polaroid items" ON public.polaroid_items FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'superadmin'));

-- Polaroid item likes (with IP/device tracking for fraud detection)
CREATE TABLE public.polaroid_item_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.polaroid_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address text,
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(item_id, user_id)
);
CREATE INDEX idx_polaroid_item_likes_item ON public.polaroid_item_likes(item_id);
CREATE INDEX idx_polaroid_item_likes_user ON public.polaroid_item_likes(user_id);
CREATE INDEX idx_polaroid_item_likes_ip ON public.polaroid_item_likes(ip_address);
CREATE INDEX idx_polaroid_item_likes_device ON public.polaroid_item_likes(device_id);

ALTER TABLE public.polaroid_item_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can view polaroid likes" ON public.polaroid_item_likes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can like polaroid items" ON public.polaroid_item_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike polaroid items" ON public.polaroid_item_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Polaroid item reposts
CREATE TABLE public.polaroid_item_reposts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.polaroid_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address text,
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(item_id, user_id)
);
CREATE INDEX idx_polaroid_item_reposts_item ON public.polaroid_item_reposts(item_id);

ALTER TABLE public.polaroid_item_reposts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can view polaroid reposts" ON public.polaroid_item_reposts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can repost polaroid items" ON public.polaroid_item_reposts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unrepost polaroid items" ON public.polaroid_item_reposts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Polaroid item shares
CREATE TABLE public.polaroid_item_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.polaroid_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_address text,
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_polaroid_item_shares_item ON public.polaroid_item_shares(item_id);

ALTER TABLE public.polaroid_item_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can view polaroid shares" ON public.polaroid_item_shares FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can share polaroid items" ON public.polaroid_item_shares FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Fraud detection logs
CREATE TABLE public.polaroid_fraud_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  log_type text NOT NULL, -- 'like_spam', 'share_spam', 'repost_spam'
  ip_address text,
  device_id text,
  user_ids uuid[] NOT NULL DEFAULT '{}',
  post_id uuid REFERENCES public.space_posts(id) ON DELETE SET NULL,
  item_id uuid REFERENCES public.polaroid_items(id) ON DELETE SET NULL,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_polaroid_fraud_logs_created ON public.polaroid_fraud_logs(created_at DESC);

ALTER TABLE public.polaroid_fraud_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view fraud logs" ON public.polaroid_fraud_logs FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin')
);
CREATE POLICY "System can insert fraud logs" ON public.polaroid_fraud_logs FOR INSERT TO authenticated WITH CHECK (true);

-- Function to detect and log fraud when liking polaroid items
CREATE OR REPLACE FUNCTION public.check_polaroid_fraud()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_same_ip_users uuid[];
  v_same_device_users uuid[];
  v_item_post_id uuid;
BEGIN
  SELECT post_id INTO v_item_post_id FROM public.polaroid_items WHERE id = NEW.item_id;
  
  -- Check same IP doing multiple likes on same item (within 1 hour, 3+ accounts)
  IF NEW.ip_address IS NOT NULL THEN
    SELECT array_agg(DISTINCT user_id) INTO v_same_ip_users
    FROM (
      SELECT user_id FROM public.polaroid_item_likes
      WHERE item_id = NEW.item_id AND ip_address = NEW.ip_address AND created_at > now() - interval '1 hour'
      UNION SELECT NEW.user_id
    ) sub;
    
    IF array_length(v_same_ip_users, 1) >= 3 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('like_spam', NEW.ip_address, NEW.device_id, v_same_ip_users, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', TG_TABLE_NAME, 'count', array_length(v_same_ip_users, 1), 'trigger', 'same_ip'));
    END IF;
  END IF;
  
  -- Check same device ID
  IF NEW.device_id IS NOT NULL THEN
    SELECT array_agg(DISTINCT user_id) INTO v_same_device_users
    FROM (
      SELECT user_id FROM public.polaroid_item_likes
      WHERE item_id = NEW.item_id AND device_id = NEW.device_id AND created_at > now() - interval '1 hour'
      UNION SELECT NEW.user_id
    ) sub;
    
    IF array_length(v_same_device_users, 1) >= 2 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('like_spam', NEW.ip_address, NEW.device_id, v_same_device_users, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', TG_TABLE_NAME, 'count', array_length(v_same_device_users, 1), 'trigger', 'same_device'));
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_polaroid_like_fraud_check
AFTER INSERT ON public.polaroid_item_likes
FOR EACH ROW EXECUTE FUNCTION public.check_polaroid_fraud();

-- Same fraud check for shares
CREATE OR REPLACE FUNCTION public.check_polaroid_share_fraud()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_same_ip_users uuid[];
  v_same_device_users uuid[];
  v_item_post_id uuid;
BEGIN
  SELECT post_id INTO v_item_post_id FROM public.polaroid_items WHERE id = NEW.item_id;
  
  IF NEW.ip_address IS NOT NULL THEN
    SELECT array_agg(DISTINCT user_id) INTO v_same_ip_users
    FROM (
      SELECT user_id FROM public.polaroid_item_shares
      WHERE item_id = NEW.item_id AND ip_address = NEW.ip_address AND created_at > now() - interval '1 hour'
      UNION SELECT NEW.user_id
    ) sub;
    
    IF array_length(v_same_ip_users, 1) >= 3 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('share_spam', NEW.ip_address, NEW.device_id, v_same_ip_users, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', 'polaroid_item_shares', 'count', array_length(v_same_ip_users, 1), 'trigger', 'same_ip'));
    END IF;
  END IF;
  
  IF NEW.device_id IS NOT NULL THEN
    SELECT array_agg(DISTINCT user_id) INTO v_same_device_users
    FROM (
      SELECT user_id FROM public.polaroid_item_shares
      WHERE item_id = NEW.item_id AND device_id = NEW.device_id AND created_at > now() - interval '1 hour'
      UNION SELECT NEW.user_id
    ) sub;
    
    IF array_length(v_same_device_users, 1) >= 2 THEN
      INSERT INTO public.polaroid_fraud_logs (log_type, ip_address, device_id, user_ids, post_id, item_id, details)
      VALUES ('share_spam', NEW.ip_address, NEW.device_id, v_same_device_users, v_item_post_id, NEW.item_id,
        jsonb_build_object('action', 'polaroid_item_shares', 'count', array_length(v_same_device_users, 1), 'trigger', 'same_device'));
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_polaroid_share_fraud_check
AFTER INSERT ON public.polaroid_item_shares
FOR EACH ROW EXECUTE FUNCTION public.check_polaroid_share_fraud();
