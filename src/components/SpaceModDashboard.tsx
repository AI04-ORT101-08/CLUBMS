import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Flag, Users, FileText, Trash2, Eye, AlertTriangle, Loader2, RefreshCw, Shield, TrendingUp, ChevronRight } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { vi } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

interface SpaceModDashboardProps {
  isDark: boolean;
  userId: string;
}

interface Report {
  id: string;
  post_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  reporter?: { full_name: string | null; avatar_url: string | null };
  post?: { content: string | null; user_id: string; profiles?: { full_name: string | null } | null };
}

interface SpaceUser {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string;
  post_count: number;
  is_moderator: boolean;
}

const SpaceModDashboard = ({ isDark, userId }: SpaceModDashboardProps) => {
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<"reports" | "users">("reports");
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<SpaceUser[]>([]);
  const [stats, setStats] = useState({ totalPosts: 0, totalUsers: 0, totalReports: 0, pendingReports: 0 });
  const [loading, setLoading] = useState(true);
  const [reportFilter, setReportFilter] = useState<"pending" | "resolved" | "all">("pending");
  const [dismissDialogOpen, setDismissDialogOpen] = useState(false);
  const [dismissReason, setDismissReason] = useState("");
  const [dismissingReport, setDismissingReport] = useState<Report | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deletingReport, setDeletingReport] = useState<Report | null>(null);
  const [modProfile, setModProfile] = useState<{ full_name: string | null }>({ full_name: null });
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(async () => {
    const [postsRes, reportsRes, pendingRes] = await Promise.all([
      supabase.from("space_posts").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const { data: uniqueUsers } = await supabase.from("space_posts").select("user_id");
    const uniqueUserIds = new Set(uniqueUsers?.map(u => u.user_id) || []);
    setStats({
      totalPosts: postsRes.count || 0,
      totalUsers: uniqueUserIds.size,
      totalReports: reportsRes.count || 0,
      pendingReports: pendingRes.count || 0,
    });
  }, []);

  const fetchReports = useCallback(async () => {
    let query = supabase.from("space_reports").select("*").order("created_at", { ascending: false });
    if (reportFilter === "pending") query = query.eq("status", "pending");
    else if (reportFilter === "resolved") query = query.neq("status", "pending");
    const { data } = await query;
    if (!data) { setReports([]); return; }
    const reporterIds = [...new Set(data.map(r => r.reporter_id))];
    const postIds = [...new Set(data.map(r => r.post_id))];
    const [reportersRes, postsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url").in("id", reporterIds),
      supabase.from("space_posts").select("id, content, user_id").in("id", postIds),
    ]);
    const postAuthorIds = [...new Set(postsRes.data?.map(p => p.user_id) || [])];
    const { data: authorProfiles } = await supabase.from("profiles").select("id, full_name").in("id", postAuthorIds.length > 0 ? postAuthorIds : ["none"]);
    const enriched: Report[] = data.map(r => {
      const reporter = reportersRes.data?.find(p => p.id === r.reporter_id);
      const post = postsRes.data?.find(p => p.id === r.post_id);
      const authorProfile = post ? authorProfiles?.find(p => p.id === post.user_id) : null;
      return { ...r, reporter: reporter || undefined, post: post ? { ...post, profiles: authorProfile || null } : undefined };
    });
    setReports(enriched);
  }, [reportFilter]);

  const fetchUsers = useCallback(async () => {
    const { data: posts } = await supabase.from("space_posts").select("user_id");
    if (!posts) { setUsers([]); return; }
    const userPostCount: Record<string, number> = {};
    posts.forEach(p => { userPostCount[p.user_id] = (userPostCount[p.user_id] || 0) + 1; });
    const userIds = Object.keys(userPostCount);
    if (userIds.length === 0) { setUsers([]); return; }
    const [profilesRes, modsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", userIds),
      supabase.from("space_moderators").select("user_id"),
    ]);
    const modIds = new Set(modsRes.data?.map(m => m.user_id) || []);
    const spaceUsers: SpaceUser[] = (profilesRes.data || [])
      .map(p => ({ ...p, post_count: userPostCount[p.id] || 0, is_moderator: modIds.has(p.id) }))
      .sort((a, b) => b.post_count - a.post_count);
    setUsers(spaceUsers);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchStats(), fetchReports(), fetchUsers()]).finally(() => setLoading(false));
  }, [fetchStats, fetchReports, fetchUsers]);

  useEffect(() => { fetchReports(); }, [reportFilter, fetchReports]);

  useEffect(() => {
    supabase.from("profiles").select("full_name").eq("id", userId).single().then(({ data }) => {
      if (data) setModProfile({ full_name: data.full_name });
    });
  }, [userId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchReports(), fetchStats(), fetchUsers()]);
    setRefreshing(false);
  };

  const openDeleteDialog = (report: Report) => { setDeletingReport(report); setDeleteReason(""); setDeleteDialogOpen(true); };
  const openDismissDialog = (report: Report) => { setDismissingReport(report); setDismissReason(""); setDismissDialogOpen(true); };

  const handleConfirmDelete = async () => {
    if (!deletingReport || !deletingReport.post_id || !deleteReason.trim()) return;
    const now = new Date();
    const postAuthorId = deletingReport.post?.user_id;
    await supabase.from("space_posts").delete().eq("id", deletingReport.post_id);
    await supabase.from("space_reports").update({ status: "resolved", handled_by: userId, handled_at: now.toISOString() }).eq("id", deletingReport.id);
    const notifications: any[] = [{
      user_id: deletingReport.reporter_id, actor_id: userId, type: "report_resolved", title: "Báo cáo đã được xử lý",
      content: `Bài viết bạn báo cáo đã bị xoá bởi moderator "${modProfile.full_name || "Moderator"}" vào ${format(now, "HH:mm dd/MM/yyyy")}. Cảm ơn bạn rất nhiều!`,
      reference_id: deletingReport.id,
    }];
    if (postAuthorId && postAuthorId !== deletingReport.reporter_id) {
      notifications.push({
        user_id: postAuthorId, actor_id: userId, type: "post_deleted", title: "Bài viết đã bị xoá",
        content: `Bài viết của bạn đã bị xoá bởi moderator "${modProfile.full_name || "Moderator"}" với lý do: "${deleteReason.trim()}"`,
        reference_id: deletingReport.id,
      });
    }
    await supabase.from("space_notifications").insert(notifications);
    toast({ title: "Đã xóa bài viết và thông báo cho các bên liên quan" });
    setDeleteDialogOpen(false); setDeletingReport(null); setDeleteReason("");
    fetchReports(); fetchStats();
  };

  const handleConfirmDismiss = async () => {
    if (!dismissingReport || !dismissReason.trim()) return;
    const now = new Date();
    await supabase.from("space_reports").update({ status: "dismissed", handled_by: userId, handled_at: now.toISOString() }).eq("id", dismissingReport.id);
    await supabase.from("space_notifications").insert({
      user_id: dismissingReport.reporter_id, actor_id: userId, type: "report_dismissed", title: "Yêu cầu báo cáo bị từ chối",
      content: `Yêu cầu xoá bài viết của bạn đã bị từ chối bởi "${modProfile.full_name || "Moderator"}" với lý do: "${dismissReason.trim()}"`,
      reference_id: dismissingReport.id,
    });
    toast({ title: "Đã bỏ qua báo cáo và thông báo cho người báo cáo" });
    setDismissDialogOpen(false); setDismissingReport(null); setDismissReason("");
    fetchReports(); fetchStats();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-pink-400" />
        <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Đang tải dữ liệu...</p>
      </div>
    );
  }

  const statusConfig = {
    pending: { label: "Chờ xử lý", dot: "bg-amber-400", bg: isDark ? "bg-amber-500/10 text-amber-300 border-amber-500/20" : "bg-amber-50 text-amber-700 border-amber-200" },
    resolved: { label: "Đã xử lý", dot: "bg-emerald-400", bg: isDark ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20" : "bg-emerald-50 text-emerald-700 border-emerald-200" },
    dismissed: { label: "Bỏ qua", dot: "bg-gray-400", bg: isDark ? "bg-gray-500/10 text-gray-400 border-gray-500/20" : "bg-gray-50 text-gray-500 border-gray-200" },
  };

  const statCards = [
    { label: "Bài viết", value: stats.totalPosts, icon: FileText, gradient: isDark ? "from-blue-500/20 to-blue-600/5" : "from-blue-50 to-blue-100/50", iconColor: "text-blue-400" },
    { label: "Người dùng", value: stats.totalUsers, icon: Users, gradient: isDark ? "from-emerald-500/20 to-emerald-600/5" : "from-emerald-50 to-emerald-100/50", iconColor: "text-emerald-400" },
    { label: "Tổng báo cáo", value: stats.totalReports, icon: Flag, gradient: isDark ? "from-orange-500/20 to-orange-600/5" : "from-orange-50 to-orange-100/50", iconColor: "text-orange-400" },
    { label: "Chờ xử lý", value: stats.pendingReports, icon: AlertTriangle, gradient: isDark ? "from-red-500/20 to-red-600/5" : "from-red-50 to-red-100/50", iconColor: "text-red-400" },
  ];

  const filterLabels = { pending: "Chờ xử lý", resolved: "Đã xử lý", all: "Tất cả" } as const;

  return (
    <>
      <div className="max-w-2xl mx-auto space-y-5 pb-6">

        {/* ── Header ───────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className={`text-lg font-bold tracking-tight ${isDark ? "text-white" : "text-gray-900"}`}>
              Mod Dashboard
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
              Quản lý nội dung MiraiSpace
            </p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={handleRefresh}
            className={`h-8 w-8 rounded-lg ${isDark ? "text-gray-400 hover:text-white hover:bg-white/5" : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"}`}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {/* ── Stats ────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-2.5">
          {statCards.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`relative overflow-hidden rounded-2xl p-3.5 bg-gradient-to-br ${s.gradient} ${isDark ? "border border-white/[0.06]" : "border border-gray-100"}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-[11px] font-medium uppercase tracking-wider ${isDark ? "text-gray-500" : "text-gray-400"}`}>{s.label}</p>
                  <p className={`text-2xl font-black mt-1 tabular-nums ${isDark ? "text-white" : "text-gray-900"}`}>{s.value}</p>
                </div>
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${isDark ? "bg-white/5" : "bg-white/80"}`}>
                  <s.icon className={`h-5 w-5 ${s.iconColor}`} />
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Section Toggle ───────────────────────── */}
        <div className={`flex rounded-xl p-1 ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-100 border border-gray-200/50"}`}>
          {([
            { key: "reports" as const, label: "Báo cáo", icon: Flag, count: stats.pendingReports },
            { key: "users" as const, label: "Người dùng", icon: Users, count: 0 },
          ]).map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveSection(tab.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-200 ${
                activeSection === tab.key
                  ? isDark ? "bg-white/10 text-white shadow-sm" : "bg-white text-gray-900 shadow-sm"
                  : isDark ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.count > 0 && (
                <span className="ml-0.5 h-4 min-w-[16px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Reports Section ──────────────────────── */}
        <AnimatePresence mode="wait">
          {activeSection === "reports" && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {/* Filter pills */}
              <div className="flex gap-1.5">
                {(["pending", "resolved", "all"] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setReportFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all duration-200 ${
                      reportFilter === f
                        ? isDark ? "bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/30" : "bg-pink-50 text-pink-600 ring-1 ring-pink-200"
                        : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {filterLabels[f]}
                  </button>
                ))}
              </div>

              {/* Report list */}
              {reports.length === 0 ? (
                <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  <div className={`h-16 w-16 rounded-2xl mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                    <Flag className="h-7 w-7" />
                  </div>
                  <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không có báo cáo nào</p>
                  <p className={`text-xs mt-1 ${isDark ? "text-gray-600" : "text-gray-300"}`}>Mọi thứ đều ổn! 🎉</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {reports.map((r, i) => {
                    const sc = statusConfig[r.status as keyof typeof statusConfig] || statusConfig.pending;
                    return (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03 }}
                        className={`rounded-2xl p-4 transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05]" : "bg-white border border-gray-100 hover:border-gray-200 shadow-sm"}`}
                      >
                        {/* Reporter info row */}
                        <div className="flex items-center gap-2.5 mb-3">
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={r.reporter?.avatar_url || ""} />
                            <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                              {(r.reporter?.full_name || "?")[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <span className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                              {r.reporter?.full_name || "Người dùng"}
                            </span>
                            <span className={`text-[10px] ml-2 ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                              {formatDistanceToNow(new Date(r.created_at), { addSuffix: true, locale: vi })}
                            </span>
                          </div>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.bg}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
                            {sc.label}
                          </span>
                        </div>

                        {/* Reason */}
                        <div className={`flex items-start gap-2 mb-2 px-2 py-1.5 rounded-lg ${isDark ? "bg-amber-500/5" : "bg-amber-50/70"}`}>
                          <AlertTriangle className={`h-3 w-3 mt-0.5 shrink-0 ${isDark ? "text-amber-400" : "text-amber-500"}`} />
                          <p className={`text-xs ${isDark ? "text-amber-200/80" : "text-amber-700"}`}>
                            {r.reason}
                            {r.details && <span className={`block mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>{r.details}</span>}
                          </p>
                        </div>

                        {/* Reported post preview */}
                        {r.post && (
                          <div className={`rounded-xl p-2.5 mb-3 ${isDark ? "bg-white/[0.03] border border-white/[0.04]" : "bg-gray-50 border border-gray-100"}`}>
                            <p className={`text-[10px] font-medium mb-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                              Bài viết của <span className={isDark ? "text-gray-300" : "text-gray-600"}>{r.post.profiles?.full_name || "Người dùng"}</span>
                            </p>
                            <p className={`text-xs leading-relaxed line-clamp-3 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                              {r.post.content || "[Bài viết chỉ có media]"}
                            </p>
                          </div>
                        )}

                        {/* Actions */}
                        {r.status === "pending" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => openDeleteDialog(r)}
                              className={`flex-1 h-8 text-xs font-medium gap-1.5 rounded-xl ${isDark ? "bg-red-500/10 text-red-300 hover:bg-red-500/20 border border-red-500/20" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"}`}
                              variant="ghost"
                            >
                              <Trash2 className="h-3 w-3" /> Xóa bài viết
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => openDismissDialog(r)}
                              className={`flex-1 h-8 text-xs font-medium gap-1.5 rounded-xl ${isDark ? "bg-white/5 text-gray-400 hover:bg-white/10 border border-white/[0.06]" : "bg-gray-50 text-gray-500 hover:bg-gray-100 border border-gray-200"}`}
                              variant="ghost"
                            >
                              <Eye className="h-3 w-3" /> Bỏ qua
                            </Button>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Users Section ────────────────────────── */}
          {activeSection === "users" && (
            <motion.div
              key="users"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-1.5"
            >
              {users.map((u, i) => (
                <motion.div
                  key={u.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.025 }}
                  className={`flex items-center gap-3 p-3 rounded-2xl transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05]" : "bg-white border border-gray-100 hover:border-gray-200 shadow-sm"}`}
                >
                  <div className="relative">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={u.avatar_url || ""} />
                      <AvatarFallback className={`text-xs font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                        {(u.full_name || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    {u.is_moderator && (
                      <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-blue-500 flex items-center justify-center ring-2 ring-background">
                        <Shield className="h-2.5 w-2.5 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-800"}`}>
                        {u.full_name || u.email.split("@")[0]}
                      </span>
                    </div>
                    <p className={`text-[11px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{u.email}</p>
                  </div>
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${isDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                    <FileText className={`h-3 w-3 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                    <span className={`text-sm font-bold tabular-nums ${isDark ? "text-gray-200" : "text-gray-700"}`}>{u.post_count}</span>
                  </div>
                </motion.div>
              ))}
              {users.length === 0 && (
                <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  <Users className="h-8 w-8 mx-auto mb-2" />
                  <p className={`text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có người dùng nào</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Dismiss Dialog ────────────────────────── */}
      <Dialog open={dismissDialogOpen} onOpenChange={setDismissDialogOpen}>
        <DialogContent className={isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-100 text-gray-900"}>
          <DialogHeader>
            <DialogTitle className="text-base">Lý do bỏ qua báo cáo</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Người báo cáo sẽ nhận được thông báo kèm lý do này.
            </p>
            <Textarea
              value={dismissReason}
              onChange={(e) => setDismissReason(e.target.value)}
              placeholder="Nhập lý do bỏ qua..."
              className={`min-h-[80px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDismissDialogOpen(false)} className="text-xs rounded-xl">Hủy</Button>
            <Button onClick={handleConfirmDismiss} disabled={!dismissReason.trim()} className="text-xs rounded-xl">Xác nhận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Dialog ─────────────────────────── */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className={isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-100 text-gray-900"}>
          <DialogHeader>
            <DialogTitle className="text-base">Lý do xoá bài viết</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Người đăng bài và người báo cáo sẽ nhận được thông báo.
            </p>
            <Textarea
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="Nhập lý do xoá bài..."
              className={`min-h-[80px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)} className="text-xs rounded-xl">Hủy</Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={!deleteReason.trim()} className="text-xs rounded-xl">
              Xác nhận xoá
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SpaceModDashboard;
