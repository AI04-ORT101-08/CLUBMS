import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { ArrowLeft, Plus, Pencil, Trash2, Sparkles, Trophy, BarChart3, Eye, Copy, Upload, Download, FileJson, Library, BookOpen, Power, PowerOff, Gift, Crown, Medal, Award } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
const sb = supabase as any;

type Quiz = any;
type Question = any;
type Reward = any;

const emptyQuiz: Partial<Quiz> = {
  slug: "",
  title: "",
  description: "",
  status: "draft",
  total_questions: 25,
  max_attempts_per_day: 1,
  timer_mode: "per_question",
  whole_quiz_time_seconds: 600,
  shuffle_questions: true,
  shuffle_choices: true,
  show_review_after_submit: true,
  passing_score: 0,
};

const emptyQuestion: Partial<Question> = {
  question: "",
  category: "",
  topic: "",
  difficulty: "easy",
  choices: [{ id: "a", text: "" }, { id: "b", text: "" }, { id: "c", text: "" }, { id: "d", text: "" }],
  correct_answer: "a",
  explanation: "",
  points: 10,
  time_limit: 20,
  display_order: 0,
  is_active: true,
};

const emptyReward: Partial<Reward> = {
  reward_type: "voucher",
  name: "",
  description: "",
  rank_position: 1,
  min_score_required: 0,
  total_stock: 1,
  first_time_only: true,
  is_active: true,
  display_order: 0,
  metadata: { discount_amount: 50000, expires_in_days: 30 },
};

const QuizAdmin = () => {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [stats, setStats] = useState<{ attempts: number; submitted: number; avgScore: number; rewards: number } | null>(null);
  const [quizMaxScores, setQuizMaxScores] = useState<Record<string, { base: number; max: number; questionCount: number }>>({});

  const [quizDialog, setQuizDialog] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Partial<Quiz>>(emptyQuiz);

  const [questionDialog, setQuestionDialog] = useState(false);
  const [editingQ, setEditingQ] = useState<Partial<Question>>(emptyQuestion);

  const [rewardDialog, setRewardDialog] = useState(false);
  const [editingR, setEditingR] = useState<Partial<Reward>>(emptyReward);

  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loadingLb, setLoadingLb] = useState(false);
  const [granting, setGranting] = useState(false);
  const [topN, setTopN] = useState<string>("");

  useEffect(() => { loadQuizzes(); }, []);
  useEffect(() => { if (selected) loadDetails(selected.id); }, [selected]);

  const loadQuizzes = async () => {
    setLoading(true);
    const { data, error } = await sb.from("quizzes").select("*").order("created_at", { ascending: false });
    if (error) toast.error(error.message); else setQuizzes(data || []);
    setLoading(false);
    // Tải tổng điểm tối đa cho mỗi quiz (base + 50% time bonus)
    if (data && data.length > 0) {
      const ids = data.map((q: any) => q.id);
      const { data: qs } = await sb
        .from("quiz_questions")
        .select("quiz_id, points, is_active")
        .in("quiz_id", ids)
        .eq("is_active", true);
      const map: Record<string, { base: number; max: number; questionCount: number }> = {};
      data.forEach((quiz: any) => {
        const quizQs = (qs || []).filter((x: any) => x.quiz_id === quiz.id);
        const totalAvailable = quizQs.length;
        const limit = quiz.total_questions || totalAvailable;
        const sorted = quizQs.map((x: any) => x.points || 0).sort((a: number, b: number) => b - a);
        const used = sorted.slice(0, limit);
        const base = used.reduce((s: number, p: number) => s + p, 0);
        // Giả định người chơi mất ~2.5s/câu để hoàn thành
        const estDuration = used.length * 2.5;
        let timeBudget = 0;
        if (quiz.timer_mode === "whole_quiz" && quiz.whole_quiz_time_seconds) {
          timeBudget = quiz.whole_quiz_time_seconds;
        } else if (quiz.timer_mode === "per_question") {
          // mặc định 20s/câu (theo schema) — nếu admin set khác thì sẽ chính xác hơn khi vào chi tiết
          timeBudget = used.length * 20;
        }
        let timeBonus = 0;
        if (timeBudget > 0) {
          const ratio = Math.max(0, (timeBudget - estDuration) / timeBudget);
          timeBonus = Math.round(base * 0.5 * ratio);
        }
        const max = base + timeBonus;
        map[quiz.id] = { base, max, questionCount: used.length };
      });
      setQuizMaxScores(map);
    }
  };

  const loadDetails = async (quizId: string) => {
    const [{ data: qs }, { data: rs }, { data: at }] = await Promise.all([
      sb.from("quiz_questions").select("*").eq("quiz_id", quizId).order("display_order"),
      sb.from("quiz_rewards").select("*").eq("quiz_id", quizId).order("display_order"),
      sb.from("quiz_attempts").select("score,status").eq("quiz_id", quizId),
    ]);
    setQuestions(qs || []);
    setRewards(rs || []);
    const submitted = (at || []).filter((a: any) => a.status === "submitted");
    const avg = submitted.length ? submitted.reduce((s: number, a: any) => s + a.score, 0) / submitted.length : 0;
    const { count: rwCount } = await sb.from("user_reward_claims").select("*", { count: "exact", head: true }).eq("quiz_id", quizId);
    setStats({ attempts: at?.length || 0, submitted: submitted.length, avgScore: Math.round(avg), rewards: rwCount || 0 });
    loadLeaderboard(quizId);
  };

  const loadLeaderboard = async (quizId: string) => {
    setLoadingLb(true);
    const { data, error } = await sb.rpc("get_quiz_leaderboard", { p_quiz_id: quizId, p_limit: 100 });
    if (error) toast.error("Lỗi tải bảng xếp hạng: " + error.message);
    setLeaderboard(data || []);
    setLoadingLb(false);
  };

  const grantRewards = async () => {
    if (!selected) return;
    if (!confirm("Phát thưởng dựa trên bảng xếp hạng hiện tại? Mỗi người chỉ nhận mỗi loại quà tối đa 1 lần.")) return;
    setGranting(true);
    const params: any = { p_quiz_id: selected.id };
    if (topN && parseInt(topN) > 0) params.p_top_n = parseInt(topN);
    const { data, error } = await sb.rpc("grant_quiz_rewards_by_leaderboard", params);
    setGranting(false);
    if (error) return toast.error("Lỗi phát thưởng: " + error.message);
    toast.success(`Đã phát ${data?.granted || 0} phần thưởng (bỏ qua ${data?.skipped || 0} đã nhận trước đó)`);
    loadDetails(selected.id);
  };

  const saveQuiz = async () => {
    const payload = { ...editingQuiz };
    if (!payload.slug || !payload.title) { toast.error("Cần slug và title"); return; }
    if (editingQuiz.id) {
      const { error } = await sb.from("quizzes").update(payload).eq("id", editingQuiz.id);
      if (error) return toast.error(error.message);
      toast.success("Đã cập nhật quiz");
    } else {
      const { error } = await sb.from("quizzes").insert(payload);
      if (error) return toast.error(error.message);
      toast.success("Đã tạo quiz");
    }
    setQuizDialog(false);
    loadQuizzes();
  };

  const deleteQuiz = async (id: string) => {
    if (!confirm("Xoá quiz và toàn bộ dữ liệu liên quan?")) return;
    const { error } = await sb.from("quizzes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Đã xoá");
    if (selected?.id === id) setSelected(null);
    loadQuizzes();
  };

  const toggleQuizStatus = async (q: Quiz) => {
    const newStatus = q.status === "active" ? "archived" : "active";
    const { error } = await sb.from("quizzes").update({ status: newStatus }).eq("id", q.id);
    if (error) return toast.error(error.message);
    toast.success(newStatus === "active" ? "Đã kích hoạt quiz" : "Đã tắt quiz");
    if (selected?.id === q.id) setSelected({ ...selected, status: newStatus });
    loadQuizzes();
  };

  const duplicateQuiz = async (q: Quiz) => {
    const newSlug = `${q.slug}-copy-${Date.now()}`;
    const { data: nq, error } = await sb.from("quizzes").insert({
      ...q, id: undefined, created_at: undefined, updated_at: undefined,
      slug: newSlug, title: q.title + " (Copy)", status: "draft",
    }).select().single();
    if (error) return toast.error(error.message);
    const { data: qs } = await sb.from("quiz_questions").select("*").eq("quiz_id", q.id);
    if (qs?.length) {
      const cleaned = qs.map((x: any) => ({ ...x, id: undefined, created_at: undefined, updated_at: undefined, quiz_id: nq.id }));
      await sb.from("quiz_questions").insert(cleaned);
    }
    toast.success("Đã nhân bản");
    loadQuizzes();
  };

  const saveQuestion = async () => {
    if (!selected) return;
    const payload: any = { ...editingQ, quiz_id: selected.id };
    if (editingQ.id) {
      const { error } = await sb.from("quiz_questions").update(payload).eq("id", editingQ.id);
      if (error) return toast.error(error.message);
    } else {
      payload.display_order = questions.length;
      const { error } = await sb.from("quiz_questions").insert(payload);
      if (error) return toast.error(error.message);
    }
    toast.success("Đã lưu câu hỏi");
    setQuestionDialog(false);
    loadDetails(selected.id);
  };

  const deleteQuestion = async (id: string) => {
    if (!confirm("Xoá câu hỏi?")) return;
    await sb.from("quiz_questions").delete().eq("id", id);
    if (selected) loadDetails(selected.id);
  };

  const saveReward = async () => {
    if (!selected) return;
    const payload: any = { ...editingR, quiz_id: selected.id };
    if (editingR.id) {
      const { error } = await sb.from("quiz_rewards").update(payload).eq("id", editingR.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await sb.from("quiz_rewards").insert(payload);
      if (error) return toast.error(error.message);
    }
    toast.success("Đã lưu phần thưởng");
    setRewardDialog(false);
    loadDetails(selected.id);
  };

  const deleteReward = async (id: string) => {
    if (!confirm("Xoá phần thưởng?")) return;
    await sb.from("quiz_rewards").delete().eq("id", id);
    if (selected) loadDetails(selected.id);
  };

  const exportJson = () => {
    if (!selected) return;
    const payload = { quiz: selected, questions, rewards };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${selected.slug}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File) => {
    if (!selected) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      // Hỗ trợ 3 định dạng:
      //  1) { questions: [...] }   (chỉ câu hỏi)
      //  2) [ {...}, {...} ]        (mảng câu hỏi trực tiếp)
      //  3) { quiz: {...}, questions: [...] } -> chỉ lấy phần questions
      const list: any[] = Array.isArray(json)
        ? json
        : Array.isArray(json.questions)
          ? json.questions
          : [];
      if (list.length === 0) {
        return toast.error("File phải là mảng câu hỏi hoặc chứa { questions: [...] }");
      }
      const baseOrder = questions.length;
      const cleaned = list.map((q: any, i: number) => ({
        quiz_id: selected.id,
        question_type: q.question_type || "single_choice",
        question: q.question,
        category: q.category ?? null,
        topic: q.topic ?? null,
        difficulty: q.difficulty || "easy",
        choices: q.choices || [],
        correct_answer: q.correct_answer,
        explanation: q.explanation ?? null,
        source_note: q.source_note ?? null,
        points: q.points ?? 10,
        time_limit: q.time_limit ?? 20,
        display_order: q.display_order ?? baseOrder + i,
        is_active: q.is_active !== false,
        tags: q.tags ?? [],
      }));
      const { error } = await sb.from("quiz_questions").insert(cleaned);
      if (error) return toast.error(error.message);
      toast.success(`Đã import ${cleaned.length} câu hỏi`);
      loadDetails(selected.id);
    } catch (e: any) { toast.error("File không hợp lệ"); }
  };

  // Import a full quiz pack (quiz + questions + optional rewards) from JSON
  const importQuizPack = async (file: File) => {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (!json.quiz || !json.quiz.title || !json.quiz.slug) {
        return toast.error("File phải có { quiz: { slug, title, ... }, questions: [...], rewards?: [...] }");
      }
      if (!Array.isArray(json.questions) || json.questions.length === 0) {
        return toast.error("Cần ít nhất 1 câu hỏi trong 'questions'");
      }
      // Ensure unique slug
      const baseSlug = json.quiz.slug;
      const finalSlug = `${baseSlug}-${Date.now().toString(36)}`;
      const quizPayload: any = {
        slug: finalSlug,
        title: json.quiz.title,
        description: json.quiz.description ?? null,
        cover_image: json.quiz.cover_image ?? null,
        status: json.quiz.status || "draft",
        start_at: json.quiz.start_at ?? null,
        end_at: json.quiz.end_at ?? null,
        total_questions: json.quiz.total_questions ?? json.questions.length,
        max_attempts_per_day: json.quiz.max_attempts_per_day ?? 1,
        timer_mode: json.quiz.timer_mode || "per_question",
        whole_quiz_time_seconds: json.quiz.whole_quiz_time_seconds ?? null,
        shuffle_questions: json.quiz.shuffle_questions ?? true,
        shuffle_choices: json.quiz.shuffle_choices ?? true,
        show_review_after_submit: json.quiz.show_review_after_submit ?? true,
        passing_score: json.quiz.passing_score ?? 0,
      };
      const { data: nq, error: qErr } = await sb.from("quizzes").insert(quizPayload).select().single();
      if (qErr) return toast.error("Lỗi tạo quiz: " + qErr.message);

      const questionsPayload = json.questions.map((q: any, i: number) => ({
        quiz_id: nq.id,
        question_type: q.question_type || "single_choice",
        question: q.question,
        category: q.category ?? null,
        topic: q.topic ?? null,
        difficulty: q.difficulty || "easy",
        choices: q.choices || [],
        correct_answer: q.correct_answer,
        explanation: q.explanation ?? null,
        source_note: q.source_note ?? null,
        points: q.points ?? 10,
        time_limit: q.time_limit ?? 20,
        display_order: q.display_order ?? i,
        is_active: q.is_active !== false,
        tags: q.tags ?? [],
      }));
      const { error: qsErr } = await sb.from("quiz_questions").insert(questionsPayload);
      if (qsErr) return toast.error("Lỗi import câu hỏi: " + qsErr.message);

      if (Array.isArray(json.rewards) && json.rewards.length > 0) {
        const rewardsPayload = json.rewards.map((r: any, i: number) => ({
          quiz_id: nq.id,
          reward_type: r.reward_type || "voucher",
          name: r.name,
          description: r.description ?? null,
          icon_url: r.icon_url ?? null,
          rank_position: r.rank_position ?? null,
          min_score_required: r.min_score_required ?? 0,
          total_stock: r.total_stock ?? null,
          first_time_only: r.first_time_only !== false,
          is_active: r.is_active !== false,
          display_order: r.display_order ?? i,
          metadata: r.metadata ?? {},
        }));
        const { error: rErr } = await sb.from("quiz_rewards").insert(rewardsPayload);
        if (rErr) toast.error("Quiz đã tạo nhưng lỗi reward: " + rErr.message);
      }

      toast.success(`Đã import bộ "${nq.title}" với ${questionsPayload.length} câu`);
      await loadQuizzes();
      setSelected(nq);
    } catch (e: any) {
      toast.error("File JSON không hợp lệ: " + (e?.message || ""));
    }
  };

  const downloadSampleJson = () => {
    const sample = {
      quiz: {
        slug: "sample-quiz",
        title: "Bộ câu hỏi mẫu",
        description: "Mô tả ngắn về bộ câu hỏi",
        cover_image: null,
        status: "draft",
        total_questions: 2,
        max_attempts_per_day: 1,
        timer_mode: "per_question",
        whole_quiz_time_seconds: null,
        shuffle_questions: true,
        shuffle_choices: true,
        show_review_after_submit: true,
        passing_score: 0,
        start_at: null,
        end_at: null,
      },
      questions: [
        {
          question_type: "single_choice",
          question: "Tác giả của Dandadan là ai?",
          category: "Anime",
          topic: "Dandadan",
          difficulty: "medium",
          choices: [
            { id: "a", text: "Yukinobu Tatsu" },
            { id: "b", text: "Tatsuki Fujimoto" },
            { id: "c", text: "Gege Akutami" },
            { id: "d", text: "Koyoharu Gotouge" },
          ],
          correct_answer: "a",
          explanation: "Dandadan được sáng tác bởi Yukinobu Tatsu.",
          source_note: "Shueisha — Shonen Jump+",
          points: 10,
          time_limit: 20,
          display_order: 0,
          is_active: true,
          tags: ["anime", "manga"],
        },
        {
          question_type: "single_choice",
          question: "Producer Vocaloid nổi tiếng với 'Senbonzakura'?",
          category: "Vocaloid",
          topic: "Producers",
          difficulty: "easy",
          choices: [
            { id: "a", text: "wowaka" },
            { id: "b", text: "Kurousa-P" },
            { id: "c", text: "DECO*27" },
            { id: "d", text: "Mitchie M" },
          ],
          correct_answer: "b",
          explanation: "Senbonzakura được sáng tác bởi Kurousa-P năm 2011.",
          points: 10,
          time_limit: 20,
          display_order: 1,
          is_active: true,
          tags: ["vocaloid"],
        },
      ],
      rewards: [
        {
          reward_type: "voucher",
          name: "Voucher hạng 1",
          description: "Voucher cho người chơi đứng nhất",
          rank_position: 1,
          min_score_required: 0,
          total_stock: 1,
          first_time_only: true,
          is_active: true,
          display_order: 0,
          metadata: { discount_amount: 50000, expires_in_days: 30 },
        },
      ],
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "quiz-sample.json"; a.click();
    URL.revokeObjectURL(url);
  };

  // Mẫu JSON chỉ chứa câu hỏi (dùng để import vào quiz đã tồn tại)
  const downloadQuestionsSampleJson = () => {
    const sample = {
      questions: [
        {
          question_type: "single_choice",
          question: "Tác giả của Dandadan là ai?",
          category: "Anime",
          topic: "Dandadan",
          difficulty: "medium",
          choices: [
            { id: "a", text: "Yukinobu Tatsu" },
            { id: "b", text: "Tatsuki Fujimoto" },
            { id: "c", text: "Gege Akutami" },
            { id: "d", text: "Koyoharu Gotouge" },
          ],
          correct_answer: "a",
          explanation: "Dandadan được sáng tác bởi Yukinobu Tatsu.",
          source_note: "Shueisha — Shonen Jump+",
          points: 10,
          time_limit: 20,
          display_order: 0,
          is_active: true,
          tags: ["anime", "manga"],
        },
        {
          question_type: "single_choice",
          question: "Producer Vocaloid nổi tiếng với 'Senbonzakura'?",
          category: "Vocaloid",
          topic: "Producers",
          difficulty: "easy",
          choices: [
            { id: "a", text: "wowaka" },
            { id: "b", text: "Kurousa-P" },
            { id: "c", text: "DECO*27" },
            { id: "d", text: "Mitchie M" },
          ],
          correct_answer: "b",
          explanation: "Senbonzakura được sáng tác bởi Kurousa-P năm 2011.",
          points: 10,
          time_limit: 20,
          display_order: 1,
          is_active: true,
          tags: ["vocaloid"],
        },
      ],
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "quiz-questions-sample.json"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 pt-20 md:pt-24">
      <div className="max-w-7xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/admin")} className="mb-4 text-white/80 hover:text-white">
          <ArrowLeft className="mr-2 h-4 w-4" /> Về Admin
        </Button>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold flex items-center gap-2 text-white"><Sparkles className="h-7 w-7 text-fuchsia-400" /> Quản lý Quiz</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={downloadSampleJson}>
              <Download className="mr-2 h-4 w-4" /> Tải JSON mẫu
            </Button>
            <label className="cursor-pointer">
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importQuizPack(f);
                  e.target.value = "";
                }}
              />
              <span className="inline-flex items-center justify-center px-4 h-10 rounded-md border border-input bg-background hover:bg-accent text-sm font-medium">
                <Upload className="mr-2 h-4 w-4" /> Import bộ JSON
              </span>
            </label>
            <Button onClick={() => { setEditingQuiz(emptyQuiz); setQuizDialog(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Tạo quiz mới
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12"><FancySpinner className="h-8 w-8 mx-auto text-primary" /></div>
        ) : (
          <Tabs defaultValue="manage" className="space-y-4">
            <TabsList>
              <TabsTrigger value="manage"><Sparkles className="h-4 w-4 mr-1" />Quản lý quiz</TabsTrigger>
              <TabsTrigger value="library"><Library className="h-4 w-4 mr-1" />Bộ câu hỏi ({quizzes.length})</TabsTrigger>
              <TabsTrigger value="docs"><BookOpen className="h-4 w-4 mr-1" />Hướng dẫn JSON</TabsTrigger>
            </TabsList>

            <TabsContent value="docs">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-sky-400" /> Hướng dẫn soạn file JSON
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-8 text-sm leading-relaxed">
                  {/* FORMAT 1 */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-sky-400">📄 Định dạng 1: Chỉ câu hỏi (Question-only)</h3>
                    <p className="text-white/70">Dùng khi bạn muốn <strong>import thêm câu hỏi</strong> vào một quiz đã có sẵn. File chỉ chứa mảng câu hỏi, không cần thông tin quiz.</p>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-4 overflow-x-auto">
                      <pre className="text-xs text-green-300 whitespace-pre">{`[
  {
    "question": "Ai là tác giả của manga One Piece?",
    "choices": [
      { "id": "a", "text": "Eiichiro Oda" },
      { "id": "b", "text": "Akira Toriyama" },
      { "id": "c", "text": "Masashi Kishimoto" },
      { "id": "d", "text": "Tite Kubo" }
    ],
    "correct_answer": "a",
    "question_type": "single_choice",
    "difficulty": "easy",
    "category": "Manga",
    "topic": "Tác giả",
    "explanation": "Eiichiro Oda bắt đầu serialise One Piece từ 1997.",
    "points": 10,
    "time_limit": 20,
    "tags": ["manga", "one-piece"],
    "source_note": "Wikipedia"
  }
]`}</pre>
                    </div>
                    <p className="text-white/50 text-xs">💡 Cũng chấp nhận dạng <code className="bg-white/10 px-1 rounded">{"{ \"questions\": [...] }"}</code></p>
                  </section>

                  {/* FORMAT 2 */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-fuchsia-400">📦 Định dạng 2: Quiz Pack đầy đủ</h3>
                    <p className="text-white/70">Dùng khi bạn muốn <strong>tạo quiz mới hoàn chỉnh</strong> kèm câu hỏi và phần thưởng (ở tab Bộ câu hỏi).</p>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-4 overflow-x-auto">
                      <pre className="text-xs text-fuchsia-300 whitespace-pre">{`{
  "title": "Anime Quiz Vol. 1",
  "slug": "anime-quiz-vol-1",
  "description": "Bộ câu hỏi về anime và manga",
  "status": "draft",
  "total_questions": 25,
  "max_attempts_per_day": 3,
  "timer_mode": "per_question",
  "whole_quiz_time_seconds": 600,
  "shuffle_questions": true,
  "shuffle_choices": true,
  "show_review_after_submit": true,
  "passing_score": 50,
  "questions": [ ... ],
  "rewards": [
    {
      "reward_type": "voucher",
      "name": "Voucher 50K",
      "description": "Giảm 50.000đ cho sự kiện tiếp theo",
      "rank_position": 1,
      "min_score_required": 80,
      "total_stock": 5,
      "first_time_only": true,
      "metadata": {
        "discount_amount": 50000,
        "expires_in_days": 30
      }
    }
  ]
}`}</pre>
                    </div>
                  </section>

                  {/* FIELD REFERENCE */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-amber-400">📋 Chi tiết các trường câu hỏi</h3>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-white/80 w-40">Trường</TableHead>
                            <TableHead className="text-white/80 w-24">Bắt buộc</TableHead>
                            <TableHead className="text-white/80 w-32">Kiểu</TableHead>
                            <TableHead className="text-white/80 w-32">Mặc định</TableHead>
                            <TableHead className="text-white/80">Mô tả</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="text-xs">
                          <TableRow><TableCell className="font-mono text-green-300">question</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string</TableCell><TableCell>—</TableCell><TableCell>Nội dung câu hỏi</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-green-300">choices</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>{"array<{id, text}>"}</TableCell><TableCell>—</TableCell><TableCell>Mảng đáp án. Mỗi phần tử có <code>id</code> (a/b/c/d) và <code>text</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-green-300">correct_answer</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string | string[]</TableCell><TableCell>—</TableCell><TableCell>ID đáp án đúng. Single choice: <code>"a"</code>. Multi choice: <code>["a","c"]</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">question_type</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>"single_choice"</TableCell><TableCell>Loại: <code>single_choice</code> | <code>multiple_choice</code> | <code>true_false</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">difficulty</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>"easy"</TableCell><TableCell>Độ khó: <code>easy</code> | <code>medium</code> | <code>hard</code> | <code>extreme</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">category</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>null</TableCell><TableCell>Phân loại lớn (VD: "Manga", "Anime", "Game")</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">topic</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>null</TableCell><TableCell>Chủ đề cụ thể (VD: "Naruto", "One Piece")</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">explanation</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>""</TableCell><TableCell>Giải thích đáp án đúng (hiện sau khi nộp)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">points</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>10</TableCell><TableCell>Điểm thưởng khi trả lời đúng</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">time_limit</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>20</TableCell><TableCell>Giới hạn thời gian mỗi câu (giây)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">tags</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string[]</TableCell><TableCell>null</TableCell><TableCell>Mảng tag tự do (VD: <code>["anime", "2024"]</code>)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">source_note</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>null</TableCell><TableCell>Ghi chú nguồn tham khảo</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">display_order</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>Tự tính</TableCell><TableCell>Thứ tự hiển thị, tự gán nếu bỏ trống</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">is_active</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>boolean</TableCell><TableCell>true</TableCell><TableCell>Câu hỏi có hoạt động không</TableCell></TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </section>

                  {/* QUIZ FIELDS */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-amber-400">📋 Chi tiết các trường Quiz (chỉ dùng cho Định dạng 2)</h3>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-white/80 w-44">Trường</TableHead>
                            <TableHead className="text-white/80 w-24">Bắt buộc</TableHead>
                            <TableHead className="text-white/80 w-32">Kiểu</TableHead>
                            <TableHead className="text-white/80 w-32">Mặc định</TableHead>
                            <TableHead className="text-white/80">Mô tả</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="text-xs">
                          <TableRow><TableCell className="font-mono text-green-300">title</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string</TableCell><TableCell>—</TableCell><TableCell>Tên quiz hiển thị</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-green-300">slug</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string</TableCell><TableCell>—</TableCell><TableCell>Slug URL (chữ thường, gạch ngang, không dấu)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">description</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>""</TableCell><TableCell>Mô tả ngắn về quiz</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">status</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>"draft"</TableCell><TableCell><code>draft</code> | <code>scheduled</code> | <code>active</code> | <code>archived</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">total_questions</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>25</TableCell><TableCell>Số câu hỏi mỗi lượt chơi</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">max_attempts_per_day</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>1</TableCell><TableCell>Số lượt chơi tối đa/ngày</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">timer_mode</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>"per_question"</TableCell><TableCell><code>per_question</code> | <code>whole_quiz</code> | <code>none</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">whole_quiz_time_seconds</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>600</TableCell><TableCell>Thời gian toàn lượt (giây), dùng khi timer_mode = whole_quiz</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">shuffle_questions</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>boolean</TableCell><TableCell>true</TableCell><TableCell>Xáo trộn thứ tự câu hỏi</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">shuffle_choices</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>boolean</TableCell><TableCell>true</TableCell><TableCell>Xáo trộn đáp án</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">passing_score</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>0</TableCell><TableCell>Điểm tối thiểu để đạt (0 = không yêu cầu)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">show_review_after_submit</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>boolean</TableCell><TableCell>true</TableCell><TableCell>Cho phép xem lại đáp án sau khi nộp</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">questions</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>array</TableCell><TableCell>[]</TableCell><TableCell>Mảng câu hỏi (xem bảng ở trên)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">rewards</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>array</TableCell><TableCell>[]</TableCell><TableCell>Mảng phần thưởng</TableCell></TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </section>

                  {/* REWARD FIELDS */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-amber-400">🏆 Chi tiết các trường Reward</h3>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-white/80 w-44">Trường</TableHead>
                            <TableHead className="text-white/80 w-24">Bắt buộc</TableHead>
                            <TableHead className="text-white/80 w-32">Kiểu</TableHead>
                            <TableHead className="text-white/80">Mô tả</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="text-xs">
                          <TableRow><TableCell className="font-mono text-green-300">reward_type</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string</TableCell><TableCell><code>voucher</code> | <code>badge</code> | <code>custom</code></TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-green-300">name</TableCell><TableCell><Badge variant="destructive" className="text-[10px]">Bắt buộc</Badge></TableCell><TableCell>string</TableCell><TableCell>Tên phần thưởng</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">description</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>string</TableCell><TableCell>Mô tả chi tiết</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">rank_position</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>Hạng xếp hạng (1 = nhất, null = generic)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">min_score_required</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>Điểm tối thiểu để nhận thưởng</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">total_stock</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>number</TableCell><TableCell>Tổng số lượng (null = vô hạn)</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">first_time_only</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>boolean</TableCell><TableCell>Chỉ nhận 1 lần duy nhất</TableCell></TableRow>
                          <TableRow><TableCell className="font-mono text-sky-300">metadata</TableCell><TableCell><Badge className="text-[10px] bg-white/10">Tùy chọn</Badge></TableCell><TableCell>object</TableCell><TableCell>Voucher: <code>{"{ discount_amount, expires_in_days }"}</code></TableCell></TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </section>

                  {/* TIPS */}
                  <section className="space-y-2 rounded-lg bg-sky-500/10 border border-sky-500/20 p-4">
                    <h3 className="text-base font-bold text-sky-400">🎯 Ví dụ theo từng loại câu hỏi</h3>
                  </section>

                  {/* SINGLE CHOICE */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-emerald-400">① Single Choice — Trắc nghiệm 1 đáp án</h3>
                    <p className="text-white/70 text-xs">Chỉ có 1 đáp án đúng. <code>correct_answer</code> là <strong>string</strong> chứa id đáp án.</p>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-4 overflow-x-auto">
                      <pre className="text-xs text-emerald-300 whitespace-pre">{`{
  "question": "Thủ đô của Nhật Bản là gì?",
  "question_type": "single_choice",
  "choices": [
    { "id": "a", "text": "Tokyo" },
    { "id": "b", "text": "Osaka" },
    { "id": "c", "text": "Kyoto" },
    { "id": "d", "text": "Nagoya" }
  ],
  "correct_answer": "a",
  "difficulty": "easy",
  "points": 10,
  "time_limit": 15,
  "explanation": "Tokyo là thủ đô của Nhật Bản từ 1868."
}`}</pre>
                    </div>
                  </section>

                  {/* MULTIPLE CHOICE */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-fuchsia-400">② Multiple Choice — Trắc nghiệm nhiều đáp án</h3>
                    <p className="text-white/70 text-xs">Có thể có 2+ đáp án đúng. <code>correct_answer</code> là <strong>mảng string</strong> chứa các id đáp án đúng. Người chơi phải chọn đúng <strong>tất cả</strong> để được điểm.</p>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-4 overflow-x-auto">
                      <pre className="text-xs text-fuchsia-300 whitespace-pre">{`{
  "question": "Những nhân vật nào thuộc băng Mũ Rơm trong One Piece?",
  "question_type": "multiple_choice",
  "choices": [
    { "id": "a", "text": "Luffy" },
    { "id": "b", "text": "Naruto" },
    { "id": "c", "text": "Zoro" },
    { "id": "d", "text": "Goku" },
    { "id": "e", "text": "Nami" }
  ],
  "correct_answer": ["a", "c", "e"],
  "difficulty": "medium",
  "points": 20,
  "time_limit": 25,
  "explanation": "Luffy, Zoro và Nami đều là thành viên băng Mũ Rơm."
}`}</pre>
                    </div>
                  </section>

                  {/* TRUE/FALSE */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-amber-400">③ True / False — Đúng hoặc Sai</h3>
                    <p className="text-white/70 text-xs">Chỉ có 2 đáp án cố định: <code>"a"</code> = Đúng, <code>"b"</code> = Sai. <code>correct_answer</code> là <strong>string</strong>.</p>
                    <div className="rounded-lg bg-black/40 border border-white/10 p-4 overflow-x-auto">
                      <pre className="text-xs text-amber-300 whitespace-pre">{`{
  "question": "Attack on Titan được sáng tác bởi Hajime Isayama.",
  "question_type": "true_false",
  "choices": [
    { "id": "a", "text": "Đúng" },
    { "id": "b", "text": "Sai" }
  ],
  "correct_answer": "a",
  "difficulty": "easy",
  "points": 5,
  "time_limit": 10,
  "explanation": "Hajime Isayama là tác giả manga Attack on Titan (Shingeki no Kyojin)."
}`}</pre>
                    </div>
                  </section>

                  {/* COMPARISON TABLE */}
                  <section className="space-y-3">
                    <h3 className="text-lg font-bold text-rose-400">⚖️ So sánh nhanh các loại câu hỏi</h3>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-white/80">Loại</TableHead>
                            <TableHead className="text-white/80">question_type</TableHead>
                            <TableHead className="text-white/80">Số choices</TableHead>
                            <TableHead className="text-white/80">correct_answer</TableHead>
                            <TableHead className="text-white/80">Cách chấm điểm</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="text-xs">
                          <TableRow>
                            <TableCell className="font-medium text-emerald-300">Single Choice</TableCell>
                            <TableCell className="font-mono">single_choice</TableCell>
                            <TableCell>2 — 6</TableCell>
                            <TableCell className="font-mono">"a"</TableCell>
                            <TableCell>Đúng id → full điểm</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium text-fuchsia-300">Multiple Choice</TableCell>
                            <TableCell className="font-mono">multiple_choice</TableCell>
                            <TableCell>3 — 6</TableCell>
                            <TableCell className="font-mono">["a","c"]</TableCell>
                            <TableCell>Phải chọn đúng <strong>tất cả</strong> id, không thừa không thiếu</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium text-amber-300">True / False</TableCell>
                            <TableCell className="font-mono">true_false</TableCell>
                            <TableCell>Bắt buộc 2</TableCell>
                            <TableCell className="font-mono">"a" hoặc "b"</TableCell>
                            <TableCell>Đúng id → full điểm</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </section>

                  {/* TIPS */}
                  <section className="space-y-2 rounded-lg bg-sky-500/10 border border-sky-500/20 p-4">
                    <h3 className="text-base font-bold text-sky-400">💡 Mẹo & Lưu ý</h3>
                    <ul className="list-disc list-inside space-y-1 text-white/70 text-xs">
                      <li><strong>choices.id</strong> phải là chữ cái thường liên tiếp: a, b, c, d, e... Tối đa 6 đáp án.</li>
                      <li><strong>correct_answer</strong> ở <code>single_choice</code>/<code>true_false</code> là string đơn (<code>"a"</code>), ở <code>multiple_choice</code> là mảng (<code>["a","c"]</code>).</li>
                      <li><strong>true_false</strong>: chỉ cần 2 choice, id <code>"a"</code> (Đúng) và <code>"b"</code> (Sai).</li>
                      <li><strong>tags</strong> là mảng string tự do, dùng để phân loại/lọc câu hỏi.</li>
                      <li><strong>display_order</strong> sẽ tự động gán khi import nếu bỏ trống.</li>
                      <li><strong>slug</strong> phải là duy nhất, chỉ chứa chữ thường, số và dấu gạch ngang.</li>
                      <li>File JSON phải có encoding <strong>UTF-8</strong> để hỗ trợ tiếng Việt.</li>
                      <li>Import câu hỏi (Định dạng 1) sẽ <strong>thêm</strong> vào cuối quiz, không ghi đè.</li>
                    </ul>
                  </section>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="library">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileJson className="h-4 w-4 text-fuchsia-400" /> Tất cả bộ câu hỏi
                  </CardTitle>
                  <div className="text-xs text-white/60">
                    Quản lý các bộ đã import từ JSON hoặc tạo thủ công. Bấm "Mở" để vào chi tiết.
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tiêu đề</TableHead>
                        <TableHead>Slug</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Số câu</TableHead>
                        <TableHead>Điểm tối đa</TableHead>
                        <TableHead>Tạo lúc</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {quizzes.map((q) => (
                        <TableRow key={q.id}>
                          <TableCell className="font-medium">{q.title}</TableCell>
                          <TableCell className="text-white/60 text-xs">{q.slug}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                q.status === "active"
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                                  : q.status === "archived"
                                  ? "bg-zinc-500/20 text-zinc-300 border-zinc-400/40"
                                  : "bg-amber-500/20 text-amber-300 border-amber-400/40"
                              }
                            >
                              {q.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{q.total_questions}</TableCell>
                          <TableCell>
                            {quizMaxScores[q.id] ? (
                              <div className="flex flex-col">
                                <span className="font-bold text-fuchsia-300">{quizMaxScores[q.id].max}đ</span>
                                <span className="text-[10px] text-white/50">
                                  {quizMaxScores[q.id].base}đ gốc + {quizMaxScores[q.id].max - quizMaxScores[q.id].base}đ thưởng
                                </span>
                              </div>
                            ) : (
                              <span className="text-white/40 text-xs">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-white/60">
                            {q.created_at ? new Date(q.created_at).toLocaleString("vi-VN") : "—"}
                          </TableCell>
                          <TableCell className="flex gap-1 justify-end">
                            <Button size="sm" variant="outline" onClick={() => setSelected(q)}>Mở</Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => toggleQuizStatus(q)}
                              title={q.status === "active" ? "Tắt (archive)" : "Kích hoạt"}
                            >
                              {q.status === "active" ? (
                                <PowerOff className="h-4 w-4 text-rose-400" />
                              ) : (
                                <Power className="h-4 w-4 text-emerald-400" />
                              )}
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => duplicateQuiz(q)} title="Nhân bản">
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => deleteQuiz(q.id)} title="Xoá">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {quizzes.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-white/60 py-8">
                            Chưa có bộ câu hỏi nào. Bấm "Import bộ JSON" hoặc "Tạo quiz mới" ở trên.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="mt-4">
                <CardHeader>
                  <CardTitle className="text-base">Định dạng file JSON</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-white/70 space-y-2">
                  <p>File JSON cần có cấu trúc sau (bấm <b>Tải JSON mẫu</b> để xem ví dụ đầy đủ):</p>
                  <pre className="text-xs bg-black/30 p-3 rounded-lg overflow-x-auto border border-white/10">{`{
  "quiz": { "slug", "title", "description", "status", "total_questions",
            "max_attempts_per_day", "timer_mode", "whole_quiz_time_seconds",
            "shuffle_questions", "shuffle_choices", "show_review_after_submit",
            "passing_score", "start_at", "end_at", "cover_image" },
  "questions": [{
    "question_type": "single_choice",
    "question": "...", "category", "topic", "difficulty",
    "choices": [{ "id": "a", "text": "..." }, ...],
    "correct_answer": "a",
    "explanation", "source_note", "points", "time_limit",
    "display_order", "is_active", "tags": []
  }],
  "rewards": [{
    "reward_type": "voucher" | "badge" | "custom",
    "name", "description", "icon_url", "rank_position",
    "min_score_required", "total_stock", "first_time_only",
    "is_active", "display_order",
    "metadata": { "discount_amount": 50000, "expires_in_days": 30 }
  }]
}`}</pre>
                  <p className="text-xs text-white/50">
                    Slug sẽ được tự động hậu tố để tránh trùng. Tất cả câu hỏi sẽ được tạo mới cho bộ vừa import.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="manage">
            <div className="grid lg:grid-cols-[300px_1fr] gap-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Bộ quiz</CardTitle></CardHeader>
              <CardContent className="space-y-2 max-h-[70vh] overflow-y-auto">
                {quizzes.map((q) => (
                  <div key={q.id} className={`p-3 rounded-lg cursor-pointer border ${selected?.id === q.id ? "bg-fuchsia-500/20 border-fuchsia-400" : "bg-white/5 border-white/10 hover:bg-white/10"}`} onClick={() => setSelected(q)}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium truncate">{q.title}</div>
                      <Badge variant="outline" className="text-xs">{q.status}</Badge>
                    </div>
                    <div className="text-xs text-white/60 truncate">{q.slug}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {selected ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <CardTitle>{selected.title}</CardTitle>
                        <div className="text-sm text-white/60">{selected.description}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => window.open("/space/quiz", "_blank")}><Eye className="h-4 w-4 mr-1" />Preview</Button>
                        <Button size="sm" variant="outline" onClick={exportJson}>Export JSON</Button>
                        <Button size="sm" variant="outline" onClick={downloadQuestionsSampleJson}>
                          <Download className="h-4 w-4 mr-1" />Mẫu câu hỏi
                        </Button>
                        <label className="cursor-pointer">
                          <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
                          <span className="inline-flex items-center justify-center px-3 h-9 rounded-md border border-input bg-background hover:bg-accent text-sm">Import câu hỏi</span>
                        </label>
                        <Button size="sm" variant="outline" onClick={() => duplicateQuiz(selected)}><Copy className="h-4 w-4 mr-1" />Nhân bản</Button>
                        <Button size="sm" variant="outline" onClick={() => { setEditingQuiz(selected); setQuizDialog(true); }}><Pencil className="h-4 w-4 mr-1" />Sửa</Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteQuiz(selected.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  </CardHeader>
                </Card>

                <Tabs defaultValue="questions">
                  <TabsList>
                    <TabsTrigger value="questions">Câu hỏi ({questions.length})</TabsTrigger>
                    <TabsTrigger value="rewards">Phần thưởng ({rewards.length})</TabsTrigger>
                    <TabsTrigger value="leaderboard"><Trophy className="h-4 w-4 mr-1" />Bảng xếp hạng ({leaderboard.length})</TabsTrigger>
                    <TabsTrigger value="stats">Thống kê</TabsTrigger>
                  </TabsList>

                  <TabsContent value="questions">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">Danh sách câu hỏi</CardTitle>
                        <Button size="sm" onClick={() => { setEditingQ(emptyQuestion); setQuestionDialog(true); }}><Plus className="h-4 w-4 mr-1" />Thêm câu</Button>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader><TableRow><TableHead>#</TableHead><TableHead>Câu hỏi</TableHead><TableHead>Loại</TableHead><TableHead>Điểm</TableHead><TableHead></TableHead></TableRow></TableHeader>
                          <TableBody>
                            {questions.map((q, i) => (
                              <TableRow key={q.id}>
                                <TableCell>{i + 1}</TableCell>
                                <TableCell className="max-w-md truncate">{q.question}</TableCell>
                                <TableCell><Badge variant="outline">{q.difficulty}</Badge></TableCell>
                                <TableCell>{q.points}</TableCell>
                                <TableCell className="flex gap-1">
                                  <Button size="icon" variant="ghost" onClick={() => { setEditingQ({ ...q, choices: q.choices, correct_answer: q.correct_answer }); setQuestionDialog(true); }}><Pencil className="h-4 w-4" /></Button>
                                  <Button size="icon" variant="ghost" onClick={() => deleteQuestion(q.id)}><Trash2 className="h-4 w-4" /></Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="rewards">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">Phần thưởng</CardTitle>
                        <Button size="sm" onClick={() => { setEditingR(emptyReward); setRewardDialog(true); }}><Plus className="h-4 w-4 mr-1" />Thêm thưởng</Button>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader><TableRow><TableHead>Tên</TableHead><TableHead>Loại</TableHead><TableHead>Hạng</TableHead><TableHead>Điểm tối thiểu</TableHead><TableHead>Stock</TableHead><TableHead>Đã phát</TableHead><TableHead></TableHead></TableRow></TableHeader>
                          <TableBody>
                            {rewards.map((r) => (
                              <TableRow key={r.id}>
                                <TableCell>{r.name}</TableCell>
                                <TableCell><Badge>{r.reward_type}</Badge></TableCell>
                                <TableCell>{r.rank_position || "—"}</TableCell>
                                <TableCell>{r.min_score_required}</TableCell>
                                <TableCell>{r.total_stock || "∞"}</TableCell>
                                <TableCell>{r.granted_count}</TableCell>
                                <TableCell className="flex gap-1">
                                  <Button size="icon" variant="ghost" onClick={() => { setEditingR({ ...r, metadata: r.metadata || {} }); setRewardDialog(true); }}><Pencil className="h-4 w-4" /></Button>
                                  <Button size="icon" variant="ghost" onClick={() => deleteReward(r.id)}><Trash2 className="h-4 w-4" /></Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="stats">
                    <Card>
                      <CardHeader><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" />Thống kê</CardTitle></CardHeader>
                      <CardContent>
                        {stats ? (
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <div className="p-4 rounded-lg bg-white/5 border border-white/10"><div className="text-3xl font-bold text-sky-400">{stats.attempts}</div><div className="text-xs text-white/60">Tổng lượt</div></div>
                            <div className="p-4 rounded-lg bg-white/5 border border-white/10"><div className="text-3xl font-bold text-emerald-400">{stats.submitted}</div><div className="text-xs text-white/60">Đã nộp</div></div>
                            <div className="p-4 rounded-lg bg-white/5 border border-white/10"><div className="text-3xl font-bold text-amber-400">{stats.avgScore}</div><div className="text-xs text-white/60">Điểm TB</div></div>
                            <div className="p-4 rounded-lg bg-white/5 border border-white/10"><div className="text-3xl font-bold text-fuchsia-400">{stats.rewards}</div><div className="text-xs text-white/60">Reward đã phát</div></div>
                          </div>
                        ) : <div className="text-white/60">Đang tải...</div>}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="leaderboard">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
                        <div>
                          <CardTitle className="text-base flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-400" />Bảng xếp hạng</CardTitle>
                          <p className="text-xs text-white/60 mt-1">Phát thưởng dựa trên thứ hạng và điểm tối thiểu của từng phần thưởng. Mỗi user nhận tối đa 1 lần mỗi loại quà.</p>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-white/60 whitespace-nowrap">Top</span>
                            <input
                              type="number"
                              min="1"
                              placeholder="Tất cả"
                              value={topN}
                              onChange={(e) => setTopN(e.target.value)}
                              className="w-20 h-9 rounded-md border border-white/20 bg-white/10 backdrop-blur-sm px-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-pink-500"
                            />
                          </div>
                          <Button size="sm" variant="outline" onClick={() => loadLeaderboard(selected.id)} disabled={loadingLb}>
                            {loadingLb ? <FancySpinner className="h-4 w-4" /> : "Tải lại"}
                          </Button>
                          <Button size="sm" onClick={grantRewards} disabled={granting || leaderboard.length === 0} className="bg-gradient-to-r from-pink-500 to-fuchsia-600 hover:from-pink-600 hover:to-fuchsia-700">
                            {granting ? <FancySpinner className="h-4 w-4 mr-1" /> : <Gift className="h-4 w-4 mr-1" />}
                            Phát thưởng ngay
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {loadingLb ? (
                          <div className="text-center py-8 text-white/60"><FancySpinner className="h-5 w-5 inline mr-2" />Đang tải...</div>
                        ) : leaderboard.length === 0 ? (
                          <div className="text-center py-8 text-white/60">Chưa có lượt thi nào.</div>
                        ) : (
                          <Table>
                            <TableHeader><TableRow><TableHead>Hạng</TableHead><TableHead>Người chơi</TableHead><TableHead>Điểm</TableHead><TableHead>Đúng</TableHead><TableHead>Thời gian</TableHead><TableHead>Nộp lúc</TableHead></TableRow></TableHeader>
                            <TableBody>
                              {leaderboard.map((lb: any) => {
                                const rankIcon = lb.rank === 1 ? <Crown className="h-4 w-4 text-amber-400 inline mr-1" /> : lb.rank === 2 ? <Medal className="h-4 w-4 text-gray-300 inline mr-1" /> : lb.rank === 3 ? <Award className="h-4 w-4 text-amber-700 inline mr-1" /> : null;
                                return (
                                  <TableRow key={(lb.user_id || "") + lb.submitted_at}>
                                    <TableCell className="font-bold">{rankIcon}#{lb.rank}</TableCell>
                                    <TableCell>{lb.full_name || "Ẩn danh"}</TableCell>
                                    <TableCell className="text-fuchsia-400 font-bold">{lb.score}đ</TableCell>
                                    <TableCell>{lb.correct_count}/{lb.total_count}</TableCell>
                                    <TableCell className="font-mono text-xs">{Math.floor((lb.duration_seconds || 0)/60)}:{String((lb.duration_seconds || 0)%60).padStart(2,"0")}</TableCell>
                                    <TableCell className="text-xs text-white/60">{lb.submitted_at ? new Date(lb.submitted_at).toLocaleString("vi-VN") : "—"}</TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>
            ) : (
              <Card><CardContent className="py-16 text-center text-white/60">Chọn một quiz từ danh sách để xem chi tiết.</CardContent></Card>
            )}
            </div>
            </TabsContent>
          </Tabs>
        )}

        {/* Quiz Dialog */}
        <Dialog open={quizDialog} onOpenChange={setQuizDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editingQuiz.id ? "Sửa Quiz" : "Tạo Quiz mới"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Slug</Label><Input value={editingQuiz.slug || ""} onChange={(e) => setEditingQuiz({ ...editingQuiz, slug: e.target.value })} /></div>
                <div><Label>Tiêu đề</Label><Input value={editingQuiz.title || ""} onChange={(e) => setEditingQuiz({ ...editingQuiz, title: e.target.value })} /></div>
              </div>
              <div><Label>Mô tả</Label><Textarea value={editingQuiz.description || ""} onChange={(e) => setEditingQuiz({ ...editingQuiz, description: e.target.value })} /></div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Trạng thái</Label>
                  <Select value={editingQuiz.status as string} onValueChange={(v) => setEditingQuiz({ ...editingQuiz, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="draft">Nháp</SelectItem><SelectItem value="scheduled">Lên lịch</SelectItem><SelectItem value="active">Hoạt động</SelectItem><SelectItem value="archived">Lưu trữ</SelectItem></SelectContent>
                  </Select>
                </div>
                <div><Label>Số câu/lượt</Label><Input type="number" value={editingQuiz.total_questions || 25} onChange={(e) => setEditingQuiz({ ...editingQuiz, total_questions: parseInt(e.target.value) })} /></div>
                <div><Label>Lượt/ngày</Label><Input type="number" value={editingQuiz.max_attempts_per_day || 1} onChange={(e) => setEditingQuiz({ ...editingQuiz, max_attempts_per_day: parseInt(e.target.value) })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Chế độ Timer</Label>
                  <Select value={editingQuiz.timer_mode as string} onValueChange={(v) => setEditingQuiz({ ...editingQuiz, timer_mode: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="per_question">Mỗi câu</SelectItem><SelectItem value="whole_quiz">Toàn lượt</SelectItem><SelectItem value="none">Không giới hạn</SelectItem></SelectContent>
                  </Select>
                </div>
                <div><Label>Thời gian toàn lượt (giây)</Label><Input type="number" value={editingQuiz.whole_quiz_time_seconds || 0} onChange={(e) => setEditingQuiz({ ...editingQuiz, whole_quiz_time_seconds: parseInt(e.target.value) })} /></div>
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <label className="flex items-center gap-2"><Switch checked={!!editingQuiz.shuffle_questions} onCheckedChange={(v) => setEditingQuiz({ ...editingQuiz, shuffle_questions: v })} /> Trộn câu</label>
                <label className="flex items-center gap-2"><Switch checked={!!editingQuiz.shuffle_choices} onCheckedChange={(v) => setEditingQuiz({ ...editingQuiz, shuffle_choices: v })} /> Trộn đáp án</label>
                <label className="flex items-center gap-2"><Switch checked={!!editingQuiz.show_review_after_submit} onCheckedChange={(v) => setEditingQuiz({ ...editingQuiz, show_review_after_submit: v })} /> Cho xem lại</label>
              </div>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setQuizDialog(false)}>Hủy</Button><Button onClick={saveQuiz}>Lưu</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Question Dialog */}
        <Dialog open={questionDialog} onOpenChange={setQuestionDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editingQ.id ? "Sửa câu hỏi" : "Thêm câu hỏi"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Câu hỏi</Label><Textarea value={editingQ.question || ""} onChange={(e) => setEditingQ({ ...editingQ, question: e.target.value })} /></div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Danh mục</Label><Input value={editingQ.category || ""} onChange={(e) => setEditingQ({ ...editingQ, category: e.target.value })} /></div>
                <div><Label>Chủ đề</Label><Input value={editingQ.topic || ""} onChange={(e) => setEditingQ({ ...editingQ, topic: e.target.value })} /></div>
                <div><Label>Độ khó</Label>
                  <Select value={editingQ.difficulty as string} onValueChange={(v) => setEditingQ({ ...editingQ, difficulty: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="easy">Dễ</SelectItem><SelectItem value="medium">Trung bình</SelectItem><SelectItem value="hard">Khó</SelectItem><SelectItem value="extreme">Cực khó</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>4 đáp án (chọn đáp án đúng)</Label>
                {(editingQ.choices as any[] || []).map((c: any, idx: number) => (
                  <div key={c.id} className="flex items-center gap-2 mt-2">
                    <input type="radio" name="correct" checked={editingQ.correct_answer === c.id} onChange={() => setEditingQ({ ...editingQ, correct_answer: c.id })} />
                    <span className="font-bold uppercase w-6">{c.id}</span>
                    <Input value={c.text} onChange={(e) => {
                      const newChoices = [...(editingQ.choices as any[])];
                      newChoices[idx] = { ...c, text: e.target.value };
                      setEditingQ({ ...editingQ, choices: newChoices });
                    }} />
                  </div>
                ))}
              </div>
              <div><Label>Giải thích</Label><Textarea value={editingQ.explanation || ""} onChange={(e) => setEditingQ({ ...editingQ, explanation: e.target.value })} /></div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Điểm</Label><Input type="number" value={editingQ.points || 10} onChange={(e) => setEditingQ({ ...editingQ, points: parseInt(e.target.value) })} /></div>
                <div><Label>Time limit (s)</Label><Input type="number" value={editingQ.time_limit || 20} onChange={(e) => setEditingQ({ ...editingQ, time_limit: parseInt(e.target.value) })} /></div>
                <div><Label>Thứ tự</Label><Input type="number" value={editingQ.display_order || 0} onChange={(e) => setEditingQ({ ...editingQ, display_order: parseInt(e.target.value) })} /></div>
              </div>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setQuestionDialog(false)}>Hủy</Button><Button onClick={saveQuestion}>Lưu</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reward Dialog */}
        <Dialog open={rewardDialog} onOpenChange={setRewardDialog}>
          <DialogContent className="max-w-xl">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-400" />{editingR.id ? "Sửa thưởng" : "Thêm thưởng"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Tên thưởng</Label><Input value={editingR.name || ""} onChange={(e) => setEditingR({ ...editingR, name: e.target.value })} /></div>
              <div><Label>Mô tả</Label><Textarea value={editingR.description || ""} onChange={(e) => setEditingR({ ...editingR, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Loại</Label>
                  <Select value={editingR.reward_type as string} onValueChange={(v) => setEditingR({ ...editingR, reward_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="voucher">Voucher</SelectItem><SelectItem value="badge">Huy hiệu</SelectItem><SelectItem value="custom">Vật phẩm tùy chỉnh</SelectItem></SelectContent>
                  </Select>
                </div>
                <div><Label>Hạng (1, 2, 3...)</Label><Input type="number" value={editingR.rank_position || ""} onChange={(e) => setEditingR({ ...editingR, rank_position: e.target.value ? parseInt(e.target.value) : null })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Điểm tối thiểu</Label><Input type="number" value={editingR.min_score_required || 0} onChange={(e) => setEditingR({ ...editingR, min_score_required: parseInt(e.target.value) })} /></div>
                <div><Label>Số lượng</Label><Input type="number" value={editingR.total_stock || ""} onChange={(e) => setEditingR({ ...editingR, total_stock: e.target.value ? parseInt(e.target.value) : null })} /></div>
              </div>
              {editingR.reward_type === "voucher" && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                  <div><Label>Mệnh giá voucher (đ)</Label><Input type="number" value={(editingR.metadata as any)?.discount_amount || 0} onChange={(e) => setEditingR({ ...editingR, metadata: { ...(editingR.metadata as any), discount_amount: parseInt(e.target.value) } })} /></div>
                  <div><Label>Hết hạn sau (ngày)</Label><Input type="number" value={(editingR.metadata as any)?.expires_in_days || 30} onChange={(e) => setEditingR({ ...editingR, metadata: { ...(editingR.metadata as any), expires_in_days: parseInt(e.target.value) } })} /></div>
                </div>
              )}
              <label className="flex items-center gap-2"><Switch checked={!!editingR.first_time_only} onCheckedChange={(v) => setEditingR({ ...editingR, first_time_only: v })} /> Chỉ nhận 1 lần</label>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setRewardDialog(false)}>Hủy</Button><Button onClick={saveReward}>Lưu</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default QuizAdmin;