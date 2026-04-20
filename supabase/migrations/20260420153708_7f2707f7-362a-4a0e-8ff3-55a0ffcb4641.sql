-- ============= ENUMS =============
CREATE TYPE public.quiz_status AS ENUM ('draft', 'scheduled', 'active', 'archived');
CREATE TYPE public.quiz_timer_mode AS ENUM ('per_question', 'whole_quiz', 'none');
CREATE TYPE public.quiz_question_type AS ENUM ('single_choice', 'multiple_select', 'image', 'audio', 'text_input');
CREATE TYPE public.quiz_difficulty AS ENUM ('easy', 'medium', 'hard', 'extreme');
CREATE TYPE public.quiz_attempt_status AS ENUM ('in_progress', 'submitted', 'expired', 'abandoned');
CREATE TYPE public.quiz_reward_type AS ENUM ('voucher', 'badge', 'custom');
CREATE TYPE public.reward_claim_status AS ENUM ('granted', 'pending', 'failed', 'revoked');

-- ============= TABLES =============
CREATE TABLE public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  status public.quiz_status NOT NULL DEFAULT 'draft',
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  total_questions INTEGER NOT NULL DEFAULT 25,
  max_attempts_per_day INTEGER NOT NULL DEFAULT 1,
  timer_mode public.quiz_timer_mode NOT NULL DEFAULT 'per_question',
  whole_quiz_time_seconds INTEGER,
  shuffle_questions BOOLEAN NOT NULL DEFAULT true,
  shuffle_choices BOOLEAN NOT NULL DEFAULT true,
  show_review_after_submit BOOLEAN NOT NULL DEFAULT true,
  passing_score INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_type public.quiz_question_type NOT NULL DEFAULT 'single_choice',
  question TEXT NOT NULL,
  category TEXT,
  topic TEXT,
  difficulty public.quiz_difficulty NOT NULL DEFAULT 'easy',
  choices JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT,
  source_note TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  points INTEGER NOT NULL DEFAULT 10,
  time_limit INTEGER NOT NULL DEFAULT 20,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_quiz_questions_quiz ON public.quiz_questions(quiz_id);

CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  reward_granted BOOLEAN NOT NULL DEFAULT false,
  status public.quiz_attempt_status NOT NULL DEFAULT 'in_progress',
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_quiz_attempts_quiz_user ON public.quiz_attempts(quiz_id, user_id);
CREATE INDEX idx_quiz_attempts_leaderboard ON public.quiz_attempts(quiz_id, score DESC, duration_seconds ASC) WHERE status = 'submitted';

CREATE TABLE public.quiz_attempt_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  selected_answer JSONB,
  is_correct BOOLEAN NOT NULL DEFAULT false,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_quiz_attempt_answers_attempt ON public.quiz_attempt_answers(attempt_id);

CREATE TABLE public.quiz_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  reward_type public.quiz_reward_type NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon_url TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  rank_position INTEGER,
  min_score_required INTEGER NOT NULL DEFAULT 0,
  total_stock INTEGER,
  granted_count INTEGER NOT NULL DEFAULT 0,
  first_time_only BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_quiz_rewards_quiz ON public.quiz_rewards(quiz_id);

CREATE TABLE public.user_reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.quiz_rewards(id) ON DELETE CASCADE,
  voucher_id UUID,
  rank_achieved INTEGER,
  claim_status public.reward_claim_status NOT NULL DEFAULT 'granted',
  metadata JSONB DEFAULT '{}'::jsonb,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_user_reward_claims_user ON public.user_reward_claims(user_id);
CREATE INDEX idx_user_reward_claims_quiz ON public.user_reward_claims(quiz_id);

-- ============= TRIGGERS =============
CREATE TRIGGER trg_quizzes_updated BEFORE UPDATE ON public.quizzes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_quiz_questions_updated BEFORE UPDATE ON public.quiz_questions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_quiz_rewards_updated BEFORE UPDATE ON public.quiz_rewards
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============= RLS =============
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reward_claims ENABLE ROW LEVEL SECURITY;

-- quizzes: anyone can view active; admins full
CREATE POLICY "Anyone can view active quizzes" ON public.quizzes FOR SELECT
  USING (status IN ('active','scheduled') OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Admins manage quizzes" ON public.quizzes FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- quiz_questions: only admins direct access; users get them via RPC snapshot (no answers leaked)
CREATE POLICY "Admins manage questions" ON public.quiz_questions FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- quiz_attempts: user own; admin all
CREATE POLICY "Users view own attempts" ON public.quiz_attempts FOR SELECT
  USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Admins manage attempts" ON public.quiz_attempts FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- quiz_attempt_answers
CREATE POLICY "Users view own answers" ON public.quiz_attempt_answers FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.quiz_attempts a WHERE a.id = attempt_id AND (a.user_id = auth.uid() OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))));
CREATE POLICY "Admins manage answers" ON public.quiz_attempt_answers FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- quiz_rewards: anyone view active rewards on active quizzes
CREATE POLICY "Anyone view active rewards" ON public.quiz_rewards FOR SELECT
  USING (is_active = true OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Admins manage rewards" ON public.quiz_rewards FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- user_reward_claims
CREATE POLICY "Users view own claims" ON public.user_reward_claims FOR SELECT
  USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Admins manage claims" ON public.user_reward_claims FOR ALL
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============= RPC: start_quiz_attempt =============
CREATE OR REPLACE FUNCTION public.start_quiz_attempt(p_quiz_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_quiz RECORD;
  v_today_count INT;
  v_questions JSONB;
  v_attempt_id UUID;
  v_snapshot JSONB;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_quiz FROM public.quizzes WHERE id = p_quiz_id;
  IF v_quiz IS NULL THEN RAISE EXCEPTION 'Quiz not found'; END IF;
  IF v_quiz.status <> 'active' THEN RAISE EXCEPTION 'Quiz not active'; END IF;
  IF v_quiz.start_at IS NOT NULL AND now() < v_quiz.start_at THEN RAISE EXCEPTION 'Quiz not started yet'; END IF;
  IF v_quiz.end_at IS NOT NULL AND now() > v_quiz.end_at THEN RAISE EXCEPTION 'Quiz ended'; END IF;

  SELECT count(*) INTO v_today_count FROM public.quiz_attempts
   WHERE quiz_id = p_quiz_id AND user_id = v_user
     AND started_at >= date_trunc('day', now()) AND status IN ('submitted','in_progress');
  IF v_today_count >= v_quiz.max_attempts_per_day THEN
    RAISE EXCEPTION 'Daily attempt limit reached';
  END IF;

  -- Build snapshot (shuffle if configured), strip correct_answer/explanation
  WITH q AS (
    SELECT id, question_type, question, category, topic, difficulty, choices, points, time_limit, display_order
    FROM public.quiz_questions
    WHERE quiz_id = p_quiz_id AND is_active = true
    ORDER BY CASE WHEN v_quiz.shuffle_questions THEN random() ELSE display_order::float END
    LIMIT v_quiz.total_questions
  )
  SELECT jsonb_agg(to_jsonb(q.*)) INTO v_questions FROM q;

  v_snapshot := COALESCE(v_questions, '[]'::jsonb);

  INSERT INTO public.quiz_attempts (quiz_id, user_id, total_count, question_snapshot)
  VALUES (p_quiz_id, v_user, jsonb_array_length(v_snapshot), v_snapshot)
  RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'quiz', jsonb_build_object(
      'id', v_quiz.id, 'title', v_quiz.title, 'timer_mode', v_quiz.timer_mode,
      'whole_quiz_time_seconds', v_quiz.whole_quiz_time_seconds,
      'shuffle_choices', v_quiz.shuffle_choices,
      'show_review_after_submit', v_quiz.show_review_after_submit
    ),
    'questions', v_snapshot
  );
END;
$$;

-- ============= RPC: submit_quiz_attempt =============
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(p_attempt_id UUID, p_answers JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_attempt RECORD;
  v_quiz RECORD;
  v_q RECORD;
  v_ans JSONB;
  v_is_correct BOOLEAN;
  v_points INT;
  v_score INT := 0;
  v_correct INT := 0;
  v_total INT := 0;
  v_duration INT;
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

  -- Iterate snapshot questions
  FOR v_q IN SELECT (q->>'id')::uuid AS qid, (q->>'points')::int AS pts FROM jsonb_array_elements(v_attempt.question_snapshot) q LOOP
    v_total := v_total + 1;
    v_ans := p_answers -> v_q.qid::text;

    SELECT (correct_answer = COALESCE(v_ans, 'null'::jsonb)) INTO v_is_correct
      FROM public.quiz_questions WHERE id = v_q.qid;
    v_is_correct := COALESCE(v_is_correct, false);

    v_points := CASE WHEN v_is_correct THEN v_q.pts ELSE 0 END;
    IF v_is_correct THEN v_correct := v_correct + 1; v_score := v_score + v_points; END IF;

    INSERT INTO public.quiz_attempt_answers (attempt_id, question_id, selected_answer, is_correct, points_awarded)
    VALUES (p_attempt_id, v_q.qid, v_ans, v_is_correct, v_points);
  END LOOP;

  v_duration := GREATEST(1, EXTRACT(EPOCH FROM (now() - v_attempt.started_at))::int);

  UPDATE public.quiz_attempts
     SET score = v_score, correct_count = v_correct, total_count = v_total,
         submitted_at = now(), duration_seconds = v_duration, status = 'submitted'
   WHERE id = p_attempt_id;

  -- Compute rank within quiz
  SELECT rnk INTO v_rank FROM (
    SELECT id, RANK() OVER (ORDER BY score DESC, duration_seconds ASC) AS rnk
    FROM public.quiz_attempts WHERE quiz_id = v_attempt.quiz_id AND status = 'submitted'
  ) r WHERE id = p_attempt_id;

  -- Grant rewards
  FOR v_reward IN
    SELECT * FROM public.quiz_rewards
     WHERE quiz_id = v_attempt.quiz_id AND is_active = true
       AND v_score >= min_score_required
       AND (rank_position IS NULL OR rank_position >= v_rank)
       AND (total_stock IS NULL OR granted_count < total_stock)
     ORDER BY display_order
  LOOP
    -- first_time_only check
    IF v_reward.first_time_only AND EXISTS (
      SELECT 1 FROM public.user_reward_claims
       WHERE user_id = v_user AND reward_id = v_reward.id AND claim_status = 'granted'
    ) THEN CONTINUE; END IF;

    v_voucher_id := NULL;
    -- Auto-grant voucher
    IF v_reward.reward_type = 'voucher' THEN
      v_voucher_code := 'QUIZ-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));
      INSERT INTO public.space_vouchers (
        code, user_id,
        event_id,
        discount_amount, expires_at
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
    'score', v_score, 'correct_count', v_correct, 'total_count', v_total,
    'duration_seconds', v_duration, 'rank', v_rank,
    'rewards', v_claims,
    'show_review', v_quiz.show_review_after_submit
  );
END;
$$;

-- ============= RPC: get_quiz_leaderboard =============
CREATE OR REPLACE FUNCTION public.get_quiz_leaderboard(p_quiz_id UUID, p_limit INT DEFAULT 50)
RETURNS TABLE(rank BIGINT, user_id UUID, full_name TEXT, avatar_url TEXT, score INT, duration_seconds INT, submitted_at TIMESTAMPTZ)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT RANK() OVER (ORDER BY a.score DESC, a.duration_seconds ASC) AS rank,
         a.user_id, p.full_name, p.avatar_url, a.score, a.duration_seconds, a.submitted_at
  FROM public.quiz_attempts a
  LEFT JOIN public.profiles p ON p.id = a.user_id
  WHERE a.quiz_id = p_quiz_id AND a.status = 'submitted'
  ORDER BY a.score DESC, a.duration_seconds ASC
  LIMIT p_limit;
$$;

-- ============= RPC: get_review_data (returns answers + correct after submission) =============
CREATE OR REPLACE FUNCTION public.get_quiz_attempt_review(p_attempt_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_attempt RECORD;
  v_quiz RECORD;
  v_data JSONB;
BEGIN
  SELECT * INTO v_attempt FROM public.quiz_attempts WHERE id = p_attempt_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Not found'; END IF;
  IF v_attempt.user_id <> v_user AND NOT (has_role(v_user,'admin') OR has_role(v_user,'superadmin')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT * INTO v_quiz FROM public.quizzes WHERE id = v_attempt.quiz_id;
  IF NOT v_quiz.show_review_after_submit AND NOT (has_role(v_user,'admin') OR has_role(v_user,'superadmin')) THEN
    RAISE EXCEPTION 'Review disabled';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'question_id', q.id, 'question', q.question, 'choices', q.choices,
    'correct_answer', q.correct_answer, 'explanation', q.explanation,
    'difficulty', q.difficulty, 'category', q.category, 'topic', q.topic,
    'selected_answer', aa.selected_answer, 'is_correct', aa.is_correct, 'points_awarded', aa.points_awarded
  )) INTO v_data
  FROM public.quiz_attempt_answers aa
  JOIN public.quiz_questions q ON q.id = aa.question_id
  WHERE aa.attempt_id = p_attempt_id;

  RETURN COALESCE(v_data, '[]'::jsonb);
END;
$$;