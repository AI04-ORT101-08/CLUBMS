
-- ============ TABLES ============

CREATE TABLE public.stamp_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  cover_image_url text,
  start_at timestamptz,
  end_at timestamptz,
  is_active boolean NOT NULL DEFAULT false,
  total_stamps integer NOT NULL DEFAULT 0,
  completion_message text NOT NULL DEFAULT 'Chúc mừng bạn đã hoàn thành! Hãy đến quầy reward để nhận quà 🎁',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Chỉ cho phép 1 campaign active
CREATE UNIQUE INDEX stamp_campaigns_one_active ON public.stamp_campaigns ((is_active)) WHERE is_active = true;

CREATE TABLE public.stamps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.stamp_campaigns(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  image_url text,
  is_hidden boolean NOT NULL DEFAULT false,
  claim_token text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX stamps_campaign_idx ON public.stamps(campaign_id, sort_order);

CREATE TABLE public.stamp_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.stamp_campaigns(id) ON DELETE CASCADE,
  stamp_id uuid NOT NULL REFERENCES public.stamps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stamp_id, user_id)
);

CREATE INDEX stamp_claims_user_campaign_idx ON public.stamp_claims(campaign_id, user_id);
CREATE INDEX stamp_claims_user_idx ON public.stamp_claims(user_id);

CREATE TABLE public.stamp_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.stamp_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, user_id)
);

CREATE INDEX stamp_completions_campaign_idx ON public.stamp_completions(campaign_id);

-- ============ TRIGGERS ============

CREATE TRIGGER update_stamp_campaigns_updated_at
  BEFORE UPDATE ON public.stamp_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_stamps_updated_at
  BEFORE UPDATE ON public.stamps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Recompute total_stamps khi thêm/xóa stamp
CREATE OR REPLACE FUNCTION public.recompute_campaign_total_stamps()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign uuid;
BEGIN
  v_campaign := COALESCE(NEW.campaign_id, OLD.campaign_id);
  UPDATE public.stamp_campaigns
     SET total_stamps = (SELECT count(*) FROM public.stamps WHERE campaign_id = v_campaign)
   WHERE id = v_campaign;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER stamps_recompute_total
  AFTER INSERT OR DELETE ON public.stamps
  FOR EACH ROW EXECUTE FUNCTION public.recompute_campaign_total_stamps();

-- ============ RPC: claim_stamp ============

CREATE OR REPLACE FUNCTION public.claim_stamp(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_stamp record;
  v_campaign record;
  v_already boolean;
  v_collected int;
  v_total int;
  v_is_complete boolean := false;
  v_recent_count int;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_token IS NULL OR length(trim(p_token)) = 0 THEN
    RAISE EXCEPTION 'Mã QR không hợp lệ' USING ERRCODE = 'P0001';
  END IF;

  -- Rate limit: max 1 claim/giây/user
  SELECT count(*) INTO v_recent_count
    FROM public.stamp_claims
   WHERE user_id = v_user AND claimed_at > now() - interval '1 second';
  IF v_recent_count > 0 THEN
    RAISE EXCEPTION 'Vui lòng chờ một chút rồi thử lại' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_stamp FROM public.stamps WHERE claim_token = trim(p_token);
  IF v_stamp IS NULL THEN
    RAISE EXCEPTION 'Mã QR không hợp lệ' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_campaign FROM public.stamp_campaigns WHERE id = v_stamp.campaign_id;
  IF NOT v_campaign.is_active THEN
    RAISE EXCEPTION 'Sự kiện không còn hoạt động' USING ERRCODE = 'P0001';
  END IF;
  IF v_campaign.start_at IS NOT NULL AND now() < v_campaign.start_at THEN
    RAISE EXCEPTION 'Sự kiện chưa bắt đầu' USING ERRCODE = 'P0001';
  END IF;
  IF v_campaign.end_at IS NOT NULL AND now() > v_campaign.end_at THEN
    RAISE EXCEPTION 'Sự kiện đã kết thúc' USING ERRCODE = 'P0001';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.stamp_claims WHERE stamp_id = v_stamp.id AND user_id = v_user
  ) INTO v_already;

  IF NOT v_already THEN
    INSERT INTO public.stamp_claims (campaign_id, stamp_id, user_id)
    VALUES (v_stamp.campaign_id, v_stamp.id, v_user);
  END IF;

  SELECT count(*) INTO v_collected
    FROM public.stamp_claims
   WHERE campaign_id = v_stamp.campaign_id AND user_id = v_user;

  v_total := v_campaign.total_stamps;

  IF v_total > 0 AND v_collected >= v_total THEN
    INSERT INTO public.stamp_completions (campaign_id, user_id)
    VALUES (v_stamp.campaign_id, v_user)
    ON CONFLICT (campaign_id, user_id) DO NOTHING;
    v_is_complete := true;
  END IF;

  RETURN jsonb_build_object(
    'stamp', jsonb_build_object(
      'id', v_stamp.id,
      'name', v_stamp.name,
      'description', v_stamp.description,
      'image_url', v_stamp.image_url,
      'is_hidden', v_stamp.is_hidden
    ),
    'already_claimed', v_already,
    'collected', v_collected,
    'total', v_total,
    'is_complete', v_is_complete,
    'completion_message', v_campaign.completion_message
  );
END;
$$;

-- ============ RLS ============

ALTER TABLE public.stamp_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamp_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamp_completions ENABLE ROW LEVEL SECURITY;

-- stamp_campaigns
CREATE POLICY "Anyone can view active campaign"
  ON public.stamp_campaigns FOR SELECT
  USING (is_active = true OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins manage campaigns"
  ON public.stamp_campaigns FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- stamps: ai cũng xem được (client lọc hidden), claim_token chỉ admin cần
CREATE POLICY "Anyone can view stamps of active campaigns"
  ON public.stamps FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.stamp_campaigns c WHERE c.id = campaign_id AND c.is_active = true)
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'superadmin'::app_role)
  );

CREATE POLICY "Admins manage stamps"
  ON public.stamps FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- stamp_claims
CREATE POLICY "Users view own claims"
  ON public.stamp_claims FOR SELECT
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins delete claims"
  ON public.stamp_claims FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- INSERT chỉ qua RPC (SECURITY DEFINER bypass RLS) — không cần policy INSERT cho user

-- stamp_completions
CREATE POLICY "Users view own completions"
  ON public.stamp_completions FOR SELECT
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins delete completions"
  ON public.stamp_completions FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- ============ STORAGE ============

INSERT INTO storage.buckets (id, name, public)
VALUES ('stamp-images', 'stamp-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Stamp images public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'stamp-images');

CREATE POLICY "Admins upload stamp images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'stamp-images'
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  );

CREATE POLICY "Admins update stamp images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'stamp-images'
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  );

CREATE POLICY "Admins delete stamp images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'stamp-images'
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  );
