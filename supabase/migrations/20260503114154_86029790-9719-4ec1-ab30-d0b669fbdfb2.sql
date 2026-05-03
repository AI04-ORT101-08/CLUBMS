CREATE OR REPLACE FUNCTION public.grant_quiz_rewards_by_leaderboard(p_quiz_id uuid, p_top_n int DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_row RECORD;
  v_reward RECORD;
  v_voucher_id UUID;
  v_voucher_code TEXT;
  v_granted_total INT := 0;
  v_skipped INT := 0;
  v_results JSONB := '[]'::jsonb;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT (public.has_role(v_caller, 'admin'::app_role) OR public.has_role(v_caller, 'superadmin'::app_role)) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  FOR v_row IN
    WITH best AS (
      SELECT DISTINCT ON (user_id) id, user_id, score, duration_seconds
      FROM public.quiz_attempts
      WHERE quiz_id = p_quiz_id AND status = 'submitted'
      ORDER BY user_id, score DESC, duration_seconds ASC
    ),
    ranked AS (
      SELECT id AS attempt_id, user_id, score,
             RANK() OVER (ORDER BY score DESC, duration_seconds ASC) AS rnk
      FROM best
    )
    SELECT * FROM ranked
    WHERE (p_top_n IS NULL OR rnk <= p_top_n)
  LOOP
    FOR v_reward IN
      SELECT * FROM public.quiz_rewards
       WHERE quiz_id = p_quiz_id AND is_active = true
         AND v_row.score >= min_score_required
         AND (rank_position IS NULL OR rank_position >= v_row.rnk)
         AND (total_stock IS NULL OR granted_count < total_stock)
       ORDER BY display_order
    LOOP
      IF EXISTS (
        SELECT 1 FROM public.user_reward_claims
         WHERE user_id = v_row.user_id AND reward_id = v_reward.id AND claim_status = 'granted'
      ) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;

      v_voucher_id := NULL;
      v_voucher_code := NULL;
      IF v_reward.reward_type = 'voucher' THEN
        v_voucher_code := 'QUIZ-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));
        INSERT INTO public.space_vouchers (
          code, user_id, event_id, discount_amount, expires_at
        ) VALUES (
          v_voucher_code, v_row.user_id,
          COALESCE((v_reward.metadata->>'event_id')::uuid, p_quiz_id),
          COALESCE((v_reward.metadata->>'discount_amount')::numeric, 0),
          CASE WHEN v_reward.metadata ? 'expires_in_days'
               THEN now() + ((v_reward.metadata->>'expires_in_days')::int || ' days')::interval
               ELSE NULL END
        ) RETURNING id INTO v_voucher_id;
      END IF;

      INSERT INTO public.user_reward_claims (user_id, quiz_id, attempt_id, reward_id, voucher_id, rank_achieved, metadata)
      VALUES (v_row.user_id, p_quiz_id, v_row.attempt_id, v_reward.id, v_voucher_id, v_row.rnk,
              jsonb_build_object('voucher_code', v_voucher_code, 'granted_by', v_caller, 'granted_manually', true));

      UPDATE public.quiz_rewards SET granted_count = granted_count + 1 WHERE id = v_reward.id;
      UPDATE public.quiz_attempts SET reward_granted = true WHERE id = v_row.attempt_id;

      v_granted_total := v_granted_total + 1;
      v_results := v_results || jsonb_build_object(
        'user_id', v_row.user_id, 'rank', v_row.rnk, 'score', v_row.score,
        'reward_id', v_reward.id, 'reward_name', v_reward.name,
        'voucher_code', v_voucher_code
      );
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'granted', v_granted_total,
    'skipped', v_skipped,
    'details', v_results
  );
END;
$$;