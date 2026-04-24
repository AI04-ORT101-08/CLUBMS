CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(p_attempt_id uuid, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID := auth.uid();
  v_attempt RECORD;
  v_quiz RECORD;
  v_q RECORD;
  v_ans JSONB;
  v_is_correct BOOLEAN;
  v_points INT;
  v_base_score INT := 0;
  v_time_bonus INT := 0;
  v_score INT := 0;
  v_correct INT := 0;
  v_total INT := 0;
  v_duration INT;
  v_time_budget INT := 0;
  v_time_ratio NUMERIC := 0;
  v_rank INT;
  v_reward RECORD;
  v_voucher_id UUID;
  v_voucher_code TEXT;
  v_claims JSONB := '[]'::jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_attempt FROM public.quiz_attempts WHERE id = p_attempt_id FOR UPDATE;
  IF v_attempt IS NULL OR v_attempt.user_id <> v_user THEN RAISE EXCEPTION 'Attempt not found'; END IF;
  IF v_attempt.status <> 'in_progress' THEN RAISE EXCEPTION 'Attempt already submitted'; END IF;

  SELECT * INTO v_quiz FROM public.quizzes WHERE id = v_attempt.quiz_id;

  FOR v_q IN SELECT (q->>'id')::uuid AS qid, (q->>'points')::int AS pts, (q->>'time_limit')::int AS tlim FROM jsonb_array_elements(v_attempt.question_snapshot) q LOOP
    v_total := v_total + 1;
    v_ans := p_answers -> v_q.qid::text;

    SELECT (correct_answer = COALESCE(v_ans, 'null'::jsonb)) INTO v_is_correct
      FROM public.quiz_questions WHERE id = v_q.qid;
    v_is_correct := COALESCE(v_is_correct, false);

    v_points := CASE WHEN v_is_correct THEN v_q.pts ELSE 0 END;
    IF v_is_correct THEN
      v_correct := v_correct + 1;
      v_base_score := v_base_score + v_points;
    END IF;

    v_time_budget := v_time_budget + COALESCE(v_q.tlim, 0);

    INSERT INTO public.quiz_attempt_answers (attempt_id, question_id, selected_answer, is_correct, points_awarded)
    VALUES (p_attempt_id, v_q.qid, v_ans, v_is_correct, v_points);
  END LOOP;

  v_duration := GREATEST(1, EXTRACT(EPOCH FROM (now() - v_attempt.started_at))::int);

  -- Time bonus: up to +50% of base_score for fast submission
  IF v_quiz.timer_mode = 'whole_quiz' AND COALESCE(v_quiz.whole_quiz_time_seconds, 0) > 0 THEN
    v_time_ratio := GREATEST(0::numeric, (v_quiz.whole_quiz_time_seconds::numeric - v_duration::numeric) / v_quiz.whole_quiz_time_seconds::numeric);
    v_time_bonus := ROUND(v_base_score * 0.5 * v_time_ratio);
  ELSIF v_quiz.timer_mode = 'per_question' AND v_time_budget > 0 THEN
    v_time_ratio := GREATEST(0::numeric, (v_time_budget::numeric - v_duration::numeric) / v_time_budget::numeric);
    v_time_bonus := ROUND(v_base_score * 0.5 * v_time_ratio);
  ELSE
    v_time_bonus := 0;
  END IF;

  v_score := v_base_score + v_time_bonus;

  UPDATE public.quiz_attempts
     SET score = v_score, correct_count = v_correct, total_count = v_total,
         submitted_at = now(), duration_seconds = v_duration, status = 'submitted'
   WHERE id = p_attempt_id;

  SELECT rnk INTO v_rank FROM (
    SELECT id, RANK() OVER (ORDER BY score DESC, duration_seconds ASC) AS rnk
    FROM public.quiz_attempts WHERE quiz_id = v_attempt.quiz_id AND status = 'submitted'
  ) r WHERE id = p_attempt_id;

  FOR v_reward IN
    SELECT * FROM public.quiz_rewards
     WHERE quiz_id = v_attempt.quiz_id AND is_active = true
       AND v_score >= min_score_required
       AND (rank_position IS NULL OR rank_position >= v_rank)
       AND (total_stock IS NULL OR granted_count < total_stock)
     ORDER BY display_order
  LOOP
    IF v_reward.first_time_only AND EXISTS (
      SELECT 1 FROM public.user_reward_claims
       WHERE user_id = v_user AND reward_id = v_reward.id AND claim_status = 'granted'
    ) THEN CONTINUE; END IF;

    v_voucher_id := NULL;
    IF v_reward.reward_type = 'voucher' THEN
      v_voucher_code := 'QUIZ-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));
      INSERT INTO public.space_vouchers (
        code, user_id, event_id, discount_amount, expires_at
      ) VALUES (
        v_voucher_code, v_user,
        COALESCE((v_reward.metadata->>'event_id')::uuid, v_reward.quiz_id),
        COALESCE((v_reward.metadata->>'discount_amount')::numeric, 0),
        CASE WHEN v_reward.metadata ? 'expires_in_days'
             THEN now() + ((v_reward.metadata->>'expires_in_days')::int || ' days')::interval
             ELSE NULL END
      ) RETURNING id INTO v_voucher_id;
    END IF;

    INSERT INTO public.user_reward_claims (user_id, quiz_id, attempt_id, reward_id, voucher_id, rank_achieved, metadata)
    VALUES (v_user, v_attempt.quiz_id, p_attempt_id, v_reward.id, v_voucher_id, v_rank,
            jsonb_build_object('voucher_code', v_voucher_code));

    UPDATE public.quiz_rewards SET granted_count = granted_count + 1 WHERE id = v_reward.id;

    v_claims := v_claims || jsonb_build_object(
      'reward_id', v_reward.id, 'name', v_reward.name, 'type', v_reward.reward_type,
      'icon_url', v_reward.icon_url, 'voucher_code', v_voucher_code
    );
  END LOOP;

  IF jsonb_array_length(v_claims) > 0 THEN
    UPDATE public.quiz_attempts SET reward_granted = true WHERE id = p_attempt_id;
  END IF;

  RETURN jsonb_build_object(
    'attempt_id', p_attempt_id,
    'score', v_score,
    'base_score', v_base_score,
    'time_bonus', v_time_bonus,
    'correct_count', v_correct,
    'total_count', v_total,
    'duration_seconds', v_duration,
    'rank', v_rank,
    'rewards', v_claims,
    'show_review', v_quiz.show_review_after_submit
  );
END;
$function$;