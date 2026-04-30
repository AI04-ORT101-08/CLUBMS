import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Sparkles, Trophy, Clock, Target, ArrowLeft, Crown, Medal, Award, ChevronRight, CheckCircle2, XCircle, Gift } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
type Quiz = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  total_questions: number;
  max_attempts_per_day: number;
  timer_mode: "per_question" | "whole_quiz" | "none";
  whole_quiz_time_seconds: number | null;
  shuffle_choices: boolean;
  show_review_after_submit: boolean;
};

type Question = {
  id: string;
  question: string;
  category: string | null;
  topic: string | null;
  difficulty: "easy" | "medium" | "hard" | "extreme";
  choices: { id: string; text: string }[];
  points: number;
  time_limit: number;
};

type Stage = "list" | "intro" | "playing" | "result";

const difficultyColor: Record<string, string> = {
  easy: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  medium: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  hard: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  extreme: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40",
};

const getRank = (score: number, total: number) => {
  const pct = total > 0 ? (score / total) * 100 : 0;
  if (pct >= 90) return { name: "Monster", color: "text-fuchsia-400", icon: Crown };
  if (pct >= 70) return { name: "Sensei", color: "text-amber-400", icon: Trophy };
  if (pct >= 40) return { name: "Otaku", color: "text-sky-400", icon: Medal };
  return { name: "Newbie", color: "text-emerald-400", icon: Award };
};

const SpaceQuiz = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [spaceTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("space-theme") as "light" | "dark") || "light",
  );
  const isDark = spaceTheme === "dark";

  const [stage, setStage] = useState<Stage>("list");
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [review, setReview] = useState<any[] | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const submittedRef = useRef(false);
  const [introLeaderboard, setIntroLeaderboard] = useState<any[]>([]);
  const [introLbLoading, setIntroLbLoading] = useState(false);
  const [listLeaderboards, setListLeaderboards] = useState<Record<string, any[]>>({});
  const [expandedLb, setExpandedLb] = useState<Record<string, boolean>>({});
  const [fullLbLoading, setFullLbLoading] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!authLoading && !user) navigate("/space/auth");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    const bg = isDark ? "#000000" : "#f9fafb";
    const prevHtml = document.documentElement.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    return () => {
      document.documentElement.style.backgroundColor = prevHtml;
      document.body.style.backgroundColor = prevBody;
    };
  }, [isDark]);

  useEffect(() => {
    if (stage === "list") loadQuizzes();
  }, [stage]);

  const loadQuizzes = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from("quizzes")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) toast.error("Không tải được danh sách quiz");
    const list: Quiz[] = data || [];
    setQuizzes(list);
    setLoading(false);
    // Fetch top 5 leaderboard for each quiz in parallel
    const entries = await Promise.all(
      list.map(async (q) => {
        const { data: lb } = await (supabase as any).rpc("get_quiz_leaderboard", { p_quiz_id: q.id, p_limit: 5 });
        return [q.id, lb || []] as const;
      }),
    );
    setListLeaderboards(Object.fromEntries(entries));
  };

  const toggleFullLeaderboard = async (quizId: string) => {
    const isExpanded = expandedLb[quizId];
    if (isExpanded) {
      // Collapse: refetch top 5
      setExpandedLb((s) => ({ ...s, [quizId]: false }));
      const { data: lb } = await (supabase as any).rpc("get_quiz_leaderboard", { p_quiz_id: quizId, p_limit: 5 });
      setListLeaderboards((s) => ({ ...s, [quizId]: lb || [] }));
      return;
    }
    setFullLbLoading((s) => ({ ...s, [quizId]: true }));
    const { data: lb } = await (supabase as any).rpc("get_quiz_leaderboard", { p_quiz_id: quizId, p_limit: 1000 });
    setListLeaderboards((s) => ({ ...s, [quizId]: lb || [] }));
    setExpandedLb((s) => ({ ...s, [quizId]: true }));
    setFullLbLoading((s) => ({ ...s, [quizId]: false }));
  };

  const startQuiz = async (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setStage("intro");
    setIntroLeaderboard([]);
    setIntroLbLoading(true);
    const { data: lb } = await (supabase as any).rpc("get_quiz_leaderboard", { p_quiz_id: quiz.id, p_limit: 10 });
    setIntroLeaderboard(lb || []);
    setIntroLbLoading(false);
  };

  const beginAttempt = async () => {
    if (!activeQuiz) return;
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("start_quiz_attempt", { p_quiz_id: activeQuiz.id });
    setLoading(false);
    if (error) {
      toast.error(error.message || "Không thể bắt đầu quiz");
      return;
    }
    let qs: Question[] = data.questions || [];
    if (activeQuiz.shuffle_choices) {
      qs = qs.map((q) => ({ ...q, choices: [...q.choices].sort(() => Math.random() - 0.5) }));
    }
    setQuestions(qs);
    setAttemptId(data.attempt_id);
    setAnswers({});
    setCurrentIdx(0);
    submittedRef.current = false;
    if (activeQuiz.timer_mode === "whole_quiz") {
      setTimeLeft(activeQuiz.whole_quiz_time_seconds || 600);
    } else if (activeQuiz.timer_mode === "per_question") {
      setTimeLeft(qs[0]?.time_limit || 20);
    } else {
      setTimeLeft(0);
    }
    setStage("playing");
  };

  // Timer
  useEffect(() => {
    if (stage !== "playing" || !activeQuiz || activeQuiz.timer_mode === "none") return;
    if (timeLeft <= 0) {
      if (activeQuiz.timer_mode === "whole_quiz") submitAttempt();
      else handleNext();
      return;
    }
    const t = setTimeout(() => setTimeLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, stage]);

  const handleSelect = (qid: string, choiceId: string) => {
    setAnswers((a) => ({ ...a, [qid]: choiceId }));
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      const next = currentIdx + 1;
      setCurrentIdx(next);
      if (activeQuiz?.timer_mode === "per_question") {
        setTimeLeft(questions[next].time_limit || 20);
      }
    } else {
      submitAttempt();
    }
  };

  const submitAttempt = async () => {
    if (submittedRef.current || !attemptId) return;
    submittedRef.current = true;
    setSubmitting(true);
    // Server expects answers as JSON: { [questionId]: answerValue }
    const payload: Record<string, string> = {};
    Object.entries(answers).forEach(([qid, val]) => { payload[qid] = val; });
    const { data, error } = await (supabase as any).rpc("submit_quiz_attempt", {
      p_attempt_id: attemptId,
      p_answers: payload,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message || "Lỗi nộp bài");
      submittedRef.current = false;
      return;
    }
    setResult(data);
    if (data.show_review) {
      const { data: rev } = await (supabase as any).rpc("get_quiz_attempt_review", { p_attempt_id: attemptId });
      setReview(rev || []);
    }
    const { data: lb } = await (supabase as any).rpc("get_quiz_leaderboard", { p_quiz_id: activeQuiz!.id, p_limit: 10 });
    setLeaderboard(lb || []);
    setStage("result");
  };

  const resetToList = () => {
    setStage("list");
    setActiveQuiz(null);
    setAttemptId(null);
    setResult(null);
    setReview(null);
    setLeaderboard([]);
  };

  const currentQ = questions[currentIdx];
  const progress = questions.length > 0 ? ((currentIdx + 1) / questions.length) * 100 : 0;

  const txt = isDark ? "text-gray-100" : "text-gray-900";
  const txtMuted = isDark ? "text-gray-400" : "text-gray-600";
  const txtSubtle = isDark ? "text-gray-500" : "text-gray-500";
  const cardCls = isDark ? "bg-gray-900 border-gray-800" : "bg-white border-gray-200 shadow-sm";
  const tileCls = isDark ? "bg-gray-800/60 border-gray-700" : "bg-gray-50 border-gray-200";

  if (authLoading || (stage === "list" && loading)) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? "bg-black" : "bg-gray-50"}`}>
        <FancySpinner className="h-10 w-10 text-pink-500" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-4 md:p-8 pt-20 md:pt-24 ${isDark ? "bg-black" : "bg-gray-50"} ${txt}`}>
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => stage === "list" ? navigate("/space") : resetToList()} className={`mb-4 ${txtMuted} hover:${txt}`}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {stage === "list" ? "Quay lại MiraiSpace" : "Về danh sách quiz"}
        </Button>

        <AnimatePresence mode="wait">
          {stage === "list" && (
            <motion.div key="list" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="mb-8 text-center">
                <Sparkles className="h-12 w-12 mx-auto text-fuchsia-400 mb-3" />
                <h1 className={`text-4xl md:text-5xl font-bold mb-2 bg-gradient-to-r ${isDark ? "from-pink-400 to-fuchsia-400" : "from-pink-500 to-fuchsia-600"} bg-clip-text text-transparent`}>Mirai Quiz</h1>
                <p className={txtMuted}>Trả lời đúng để nhận voucher và phần thưởng độc quyền!</p>
              </div>
              {quizzes.length === 0 ? (
                <Card className={cardCls}><CardContent className={`py-16 text-center ${txtMuted}`}>Chưa có quiz nào đang hoạt động.</CardContent></Card>
              ) : (
                <div className="grid gap-4">
                  {quizzes.map((q) => (
                    <motion.div key={q.id} whileHover={{ scale: 1.01 }}>
                      <Card className={`cursor-pointer overflow-hidden ${cardCls}`} onClick={() => startQuiz(q)}>
                        <CardHeader>
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <CardTitle className={`text-2xl ${txt}`}>{q.title}</CardTitle>
                              <CardDescription className={`mt-2 ${txtMuted}`}>{q.description}</CardDescription>
                            </div>
                            <ChevronRight className={`h-6 w-6 shrink-0 ${txtSubtle}`} />
                          </div>
                        </CardHeader>
                        <CardContent className={`flex flex-wrap gap-3 text-sm ${txtMuted}`}>
                          <span className="flex items-center gap-1"><Target className="h-4 w-4" /> {q.total_questions} câu</span>
                          <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {q.timer_mode === "whole_quiz" ? `${Math.round((q.whole_quiz_time_seconds||0)/60)} phút/lượt` : q.timer_mode === "per_question" ? "Tính giờ từng câu" : "Không giới hạn"}</span>
                          <span className="flex items-center gap-1"><Gift className="h-4 w-4" /> Voucher</span>
                        </CardContent>
                        <CardContent onClick={(e) => e.stopPropagation()} className="pt-0">
                          <div className={`rounded-lg border p-3 ${tileCls}`}>
                            <div className={`flex items-center justify-between mb-2 text-sm font-semibold ${txt}`}>
                              <span className="flex items-center gap-2">
                                <Trophy className="h-4 w-4 text-amber-500" />
                                {expandedLb[q.id] ? "Toàn bộ bảng xếp hạng" : "Top 5 bảng xếp hạng"}
                              </span>
                              {(listLeaderboards[q.id]?.length ?? 0) > 0 && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => toggleFullLeaderboard(q.id)}
                                  disabled={fullLbLoading[q.id]}
                                  className={`h-7 px-2 text-xs ${txtMuted}`}
                                >
                                  {fullLbLoading[q.id]
                                    ? <FancySpinner className="h-3 w-3" />
                                    : expandedLb[q.id] ? "Thu gọn" : "Hiển thị toàn bộ"}
                                </Button>
                              )}
                            </div>
                            {(listLeaderboards[q.id]?.length ?? 0) === 0 ? (
                              <div className={`text-xs py-2 ${txtMuted}`}>Chưa có ai hoàn thành. Hãy là người đầu tiên!</div>
                            ) : (
                              <div className={`space-y-1 ${expandedLb[q.id] ? "max-h-80 overflow-y-auto pr-1" : ""}`}>
                                {listLeaderboards[q.id].map((lb: any) => (
                                  <div key={lb.user_id + lb.submitted_at} className={`flex items-center gap-2 text-xs p-1.5 rounded ${lb.user_id === user?.id ? (isDark ? "bg-fuchsia-500/20" : "bg-fuchsia-50") : ""}`}>
                                    <span className="w-6 text-center font-bold">{lb.rank <= 3 ? ["🥇","🥈","🥉"][lb.rank-1] : `#${lb.rank}`}</span>
                                    <span className={`flex-1 truncate ${txt}`}>{lb.full_name || "Ẩn danh"}</span>
                                    <span className="text-fuchsia-500 font-bold">{lb.score}đ</span>
                                    <span className={`font-mono ${txtMuted}`}>{Math.floor(lb.duration_seconds/60)}:{String(lb.duration_seconds%60).padStart(2,"0")}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {stage === "intro" && activeQuiz && (
            <motion.div key="intro" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <Card className={cardCls}>
                <CardHeader className="text-center">
                  <Sparkles className="h-14 w-14 mx-auto text-fuchsia-400 mb-2" />
                  <CardTitle className={`text-3xl ${txt}`}>{activeQuiz.title}</CardTitle>
                  <CardDescription className={`mt-2 ${txtMuted}`}>{activeQuiz.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div className={`p-4 rounded-lg border text-center ${tileCls}`}>
                      <Target className="h-6 w-6 mx-auto text-sky-400 mb-1" />
                      <div className={`text-2xl font-bold ${txt}`}>{activeQuiz.total_questions}</div>
                      <div className={`text-xs ${txtMuted}`}>câu hỏi</div>
                    </div>
                    <div className={`p-4 rounded-lg border text-center ${tileCls}`}>
                      <Clock className="h-6 w-6 mx-auto text-amber-400 mb-1" />
                      <div className={`text-sm font-bold ${txt}`}>{activeQuiz.timer_mode === "whole_quiz" ? `${Math.round((activeQuiz.whole_quiz_time_seconds||0)/60)} phút` : activeQuiz.timer_mode === "per_question" ? "Mỗi câu" : "∞"}</div>
                      <div className={`text-xs ${txtMuted}`}>thời gian</div>
                    </div>
                    <div className={`p-4 rounded-lg border text-center ${tileCls}`}>
                      <Trophy className="h-6 w-6 mx-auto text-fuchsia-400 mb-1" />
                      <div className={`text-2xl font-bold ${txt}`}>{activeQuiz.max_attempts_per_day}</div>
                      <div className={`text-xs ${txtMuted}`}>lượt/ngày</div>
                    </div>
                  </div>
                  <div className={`text-sm space-y-1 p-4 rounded-lg border ${tileCls} ${txtMuted}`}>
                    <p>📝 Mỗi câu chỉ có 1 đáp án đúng.</p>
                    <p>🏆 Top 3 nhanh & điểm cao nhất sẽ nhận voucher.</p>
                    <p>⚠️ Khi đã bắt đầu, không thể tạm dừng.</p>
                  </div>
                  <Button size="lg" className="w-full bg-gradient-to-r from-pink-500 to-fuchsia-600 hover:from-pink-600 hover:to-fuchsia-700 text-white" onClick={beginAttempt} disabled={loading}>
                    {loading ? <FancySpinner className="h-5 w-5" /> : <>Bắt đầu thử thách <Sparkles className="ml-2 h-4 w-4" /></>}
                  </Button>
                </CardContent>
              </Card>

              <Card className={`${cardCls} mt-4`}>
                <CardHeader>
                  <CardTitle className={`flex items-center gap-2 ${txt}`}>
                    <Trophy className="h-5 w-5 text-amber-500" /> Bảng xếp hạng hiện tại
                  </CardTitle>
                  <CardDescription className={txtMuted}>Top 10 người chơi điểm cao nhất.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {introLbLoading ? (
                    <div className="flex justify-center py-6"><FancySpinner className="h-6 w-6 text-fuchsia-400" /></div>
                  ) : introLeaderboard.length === 0 ? (
                    <div className={`text-center py-6 text-sm ${txtMuted}`}>Chưa có ai hoàn thành quiz này. Hãy là người đầu tiên!</div>
                  ) : (
                    introLeaderboard.map((lb: any) => (
                      <div key={lb.user_id + lb.submitted_at} className={`flex items-center gap-3 p-2 rounded ${lb.user_id === user?.id ? (isDark ? "bg-fuchsia-500/20" : "bg-fuchsia-50") : (isDark ? "bg-gray-800/60" : "bg-gray-50")}`}>
                        <span className="w-8 text-center font-bold">{lb.rank <= 3 ? ["🥇","🥈","🥉"][lb.rank-1] : `#${lb.rank}`}</span>
                        <span className={`flex-1 truncate ${txt}`}>{lb.full_name || "Ẩn danh"}</span>
                        <span className="text-fuchsia-500 font-bold">{lb.score}đ</span>
                        <span className={`text-xs font-mono ${txtMuted}`}>{Math.floor(lb.duration_seconds/60)}:{String(lb.duration_seconds%60).padStart(2,"0")}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {stage === "playing" && currentQ && (
            <motion.div key={`q-${currentIdx}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
              <div className={`mb-4 flex items-center justify-between text-sm ${txtMuted}`}>
                <span>Câu {currentIdx + 1}/{questions.length}</span>
                {activeQuiz?.timer_mode !== "none" && (
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="h-4 w-4" /> {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
                  </span>
                )}
              </div>
              <Progress value={progress} className="mb-6 h-2" />
              <Card className={cardCls}>
                <CardHeader>
                  <div className="flex flex-wrap gap-2 mb-2">
                    <Badge className={difficultyColor[currentQ.difficulty]}>{currentQ.difficulty.toUpperCase()}</Badge>
                    {currentQ.category && <Badge variant="outline" className={txtMuted}>{currentQ.category}</Badge>}
                    {currentQ.topic && <Badge variant="outline" className={txtMuted}>{currentQ.topic}</Badge>}
                    <Badge variant="outline" className={txtMuted}>+{currentQ.points} điểm</Badge>
                  </div>
                  <CardTitle className={`text-xl md:text-2xl leading-relaxed ${txt}`}>{currentQ.question}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {currentQ.choices.map((c) => {
                    const selected = answers[currentQ.id] === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => handleSelect(currentQ.id, c.id)}
                        className={`w-full text-left p-4 rounded-lg border transition-all ${
                          selected
                            ? (isDark ? "bg-fuchsia-500/20 border-fuchsia-400 text-white" : "bg-fuchsia-50 border-fuchsia-500 text-fuchsia-900")
                            : (isDark ? "bg-gray-800/60 border-gray-700 text-gray-100 hover:bg-gray-700/60" : "bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100")
                        }`}
                      >
                        <span className="font-bold mr-2 uppercase">{c.id}.</span>{c.text}
                      </button>
                    );
                  })}
                  <Button onClick={handleNext} disabled={!answers[currentQ.id] || submitting} size="lg" className="w-full mt-4 bg-gradient-to-r from-pink-500 to-fuchsia-600 hover:from-pink-600 hover:to-fuchsia-700 text-white">
                    {submitting ? <FancySpinner className="h-5 w-5" /> : currentIdx === questions.length - 1 ? "Nộp bài" : "Câu tiếp theo"}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {stage === "result" && result && (
            <motion.div key="result" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <Card className={cardCls}>
                <CardHeader className="text-center">
                  {(() => { const r = getRank(result.correct_count, result.total_count); const Icon = r.icon; return <Icon className={`h-16 w-16 mx-auto ${r.color}`} />; })()}
                  <CardTitle className={`text-3xl mt-2 ${txt}`}>Hoàn thành!</CardTitle>
                  <CardDescription className={txtMuted}>Rank: <span className={`font-bold ${getRank(result.correct_count, result.total_count).color}`}>{getRank(result.correct_count, result.total_count).name}</span></CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className={`text-center p-4 rounded-lg border ${tileCls}`}>
                      <div className="text-3xl font-bold text-fuchsia-400">{result.score}</div>
                      <div className={`text-xs ${txtMuted}`}>điểm cuối</div>
                      {typeof result.time_bonus === "number" && (
                        <div className={`text-[10px] mt-1 ${txtSubtle}`}>
                          {result.base_score}đ + {result.time_bonus}đ thưởng
                        </div>
                      )}
                    </div>
                    <div className={`text-center p-4 rounded-lg border ${tileCls}`}>
                      <div className="text-3xl font-bold text-emerald-400">{result.correct_count}/{result.total_count}</div>
                      <div className={`text-xs ${txtMuted}`}>đúng</div>
                    </div>
                    <div className={`text-center p-4 rounded-lg border ${tileCls}`}>
                      <div className="text-3xl font-bold text-amber-400">#{result.rank}</div>
                      <div className={`text-xs ${txtMuted}`}>hạng</div>
                    </div>
                  </div>
                  <div className={`p-4 rounded-lg border ${isDark ? "bg-fuchsia-500/10 border-fuchsia-400/40" : "bg-fuchsia-50 border-fuchsia-200"}`}>
                    <h3 className={`font-bold flex items-center gap-2 mb-1 ${txt}`}><Gift className="h-5 w-5 text-fuchsia-500" /> Phần thưởng</h3>
                    <p className={`text-sm ${txtMuted}`}>Phần thưởng sẽ được Ban tổ chức phát sau khi kết thúc dựa trên bảng xếp hạng. Theo dõi vị trí của bạn ở bảng dưới đây nhé!</p>
                  </div>
                </CardContent>
              </Card>

              {leaderboard.length > 0 && (
                <Card className={cardCls}>
                  <CardHeader><CardTitle className={`flex items-center gap-2 ${txt}`}><Trophy className="h-5 w-5 text-amber-500" /> Bảng xếp hạng</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {leaderboard.map((lb: any) => (
                      <div key={lb.user_id + lb.submitted_at} className={`flex items-center gap-3 p-2 rounded ${lb.user_id === user?.id ? (isDark ? "bg-fuchsia-500/20" : "bg-fuchsia-50") : (isDark ? "bg-gray-800/60" : "bg-gray-50")}`}>
                        <span className="w-8 text-center font-bold">{lb.rank <= 3 ? ["🥇","🥈","🥉"][lb.rank-1] : `#${lb.rank}`}</span>
                        <span className={`flex-1 truncate ${txt}`}>{lb.full_name || "Ẩn danh"}</span>
                        <span className="text-fuchsia-500 font-bold">{lb.score}đ</span>
                        <span className={`text-xs font-mono ${txtMuted}`}>{Math.floor(lb.duration_seconds/60)}:{String(lb.duration_seconds%60).padStart(2,"0")}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {review && review.length > 0 && (
                <Card className={cardCls}>
                  <CardHeader><CardTitle className={txt}>Xem lại bài làm</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    {review.map((r: any, i: number) => (
                      <div key={r.question_id} className={`p-3 rounded-lg border ${tileCls}`}>
                        <div className="flex items-start gap-2 mb-2">
                          {r.is_correct ? <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" /> : <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />}
                          <div className={`font-medium ${txt}`}>{i+1}. {r.question}</div>
                        </div>
                        <div className={`text-sm ml-7 space-y-1 ${txtMuted}`}>
                          <div>Đáp án đúng: <span className="text-emerald-500 font-bold uppercase">{typeof r.correct_answer === "string" ? r.correct_answer : JSON.stringify(r.correct_answer)}</span></div>
                          {!r.is_correct && <div>Bạn chọn: <span className="text-red-500 uppercase">{r.selected_answer || "—"}</span></div>}
                          {r.explanation && <div className={`italic ${txtSubtle}`}>💡 {r.explanation}</div>}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Button onClick={resetToList} variant="outline" className="w-full">Về danh sách quiz</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default SpaceQuiz;