import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { BarChart3, Flag, Users, FileText, Trash2, CheckCircle, Eye, AlertTriangle, Loader2, RefreshCw, Shield } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { vi } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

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
  const [activeTab, setActiveTab] = useState("stats");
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

  const cardBg = isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm";
  const textPrimary = isDark ? "text-gray-100" : "text-gray-900";
  const textSecondary = isDark ? "text-gray-400" : "text-gray-500";
  const hoverBg = isDark ? "hover:bg-gray-800" : "hover:bg-pink-50";

  const fetchStats = useCallback(async () => {
    const [postsRes, reportsRes, pendingRes] = await Promise.all([
      supabase.from("space_posts").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }).eq("status", "pending"),
    ]);

    // Get unique users who posted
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

    // Enrich with reporter & post info
    const reporterIds = [...new Set(data.map(r => r.reporter_id))];
    const postIds = [...new Set(data.map(r => r.post_id))];

    const [reportersRes, postsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url").in("id", reporterIds),
      supabase.from("space_posts").select("id, content, user_id").in("id", postIds),
    ]);

    // Get post author names
    const postAuthorIds = [...new Set(postsRes.data?.map(p => p.user_id) || [])];
    const { data: authorProfiles } = await supabase.from("profiles").select("id, full_name").in("id", postAuthorIds.length > 0 ? postAuthorIds : ["none"]);

    const enriched: Report[] = data.map(r => {
      const reporter = reportersRes.data?.find(p => p.id === r.reporter_id);
      const post = postsRes.data?.find(p => p.id === r.post_id);
      const authorProfile = post ? authorProfiles?.find(p => p.id === post.user_id) : null;
      return {
        ...r,
        reporter: reporter || undefined,
        post: post ? { ...post, profiles: authorProfile || null } : undefined,
      };
    });

    setReports(enriched);
  }, [reportFilter]);

  const fetchUsers = useCallback(async () => {
    // Get all users who have posted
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
      .map(p => ({
        ...p,
        post_count: userPostCount[p.id] || 0,
        is_moderator: modIds.has(p.id),
      }))
      .sort((a, b) => b.post_count - a.post_count);

    setUsers(spaceUsers);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchStats(), fetchReports(), fetchUsers()]).finally(() => setLoading(false));
  }, [fetchStats, fetchReports, fetchUsers]);

  useEffect(() => {
    fetchReports();
  }, [reportFilter, fetchReports]);

  // Fetch moderator profile name
  useEffect(() => {
    supabase.from("profiles").select("full_name").eq("id", userId).single().then(({ data }) => {
      if (data) setModProfile({ full_name: data.full_name });
    });
  }, [userId]);

  const openDeleteDialog = (report: Report) => {
    setDeletingReport(report);
    setDeleteReason("");
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingReport || !deletingReport.post_id || !deleteReason.trim()) return;
    const now = new Date();
    const postAuthorId = deletingReport.post?.user_id;
    await supabase.from("space_posts").delete().eq("id", deletingReport.post_id);
    await supabase.from("space_reports").update({ status: "resolved", handled_by: userId, handled_at: now.toISOString() }).eq("id", deletingReport.id);
    
    const notifications: any[] = [
      // Notify reporter
      {
        user_id: deletingReport.reporter_id,
        actor_id: userId,
        type: "report_resolved",
        title: "Báo cáo đã được xử lý",
        content: `Bài viết bạn báo cáo đã bị xoá bởi moderator "${modProfile.full_name || "Moderator"}" vào ${format(now, "HH:mm dd/MM/yyyy")}. Cảm ơn bạn rất nhiều!`,
        reference_id: deletingReport.id,
      },
    ];

    // Notify post author
    if (postAuthorId && postAuthorId !== deletingReport.reporter_id) {
      notifications.push({
        user_id: postAuthorId,
        actor_id: userId,
        type: "post_deleted",
        title: "Bài viết đã bị xoá",
        content: `Bài viết của bạn đã bị xoá bởi moderator "${modProfile.full_name || "Moderator"}" với lý do: "${deleteReason.trim()}"`,
        reference_id: deletingReport.id,
      });
    }

    await supabase.from("space_notifications").insert(notifications);
    
    toast({ title: "Đã xóa bài viết và thông báo cho các bên liên quan" });
    setDeleteDialogOpen(false);
    setDeletingReport(null);
    setDeleteReason("");
    fetchReports();
    fetchStats();
  };

  const openDismissDialog = (report: Report) => {
    setDismissingReport(report);
    setDismissReason("");
    setDismissDialogOpen(true);
  };

  const handleConfirmDismiss = async () => {
    if (!dismissingReport || !dismissReason.trim()) return;
    const now = new Date();
    await supabase.from("space_reports").update({ status: "dismissed", handled_by: userId, handled_at: now.toISOString() }).eq("id", dismissingReport.id);
    
    // Notify reporter with reason
    await supabase.from("space_notifications").insert({
      user_id: dismissingReport.reporter_id,
      actor_id: userId,
      type: "report_dismissed",
      title: "Yêu cầu báo cáo bị từ chối",
      content: `Yêu cầu xoá bài viết của bạn đã bị từ chối bởi "${modProfile.full_name || "Moderator"}" với lý do: "${dismissReason.trim()}"`,
      reference_id: dismissingReport.id,
    });
    
    toast({ title: "Đã bỏ qua báo cáo và thông báo cho người báo cáo" });
    setDismissDialogOpen(false);
    setDismissingReport(null);
    setDismissReason("");
    fetchReports();
    fetchStats();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className={`h-8 w-8 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
      </div>
    );
  }

  const statCards = [
    { label: "Bài viết", value: stats.totalPosts, icon: FileText, color: isDark ? "text-blue-400" : "text-blue-500" },
    { label: "Người dùng", value: stats.totalUsers, icon: Users, color: isDark ? "text-green-400" : "text-green-500" },
    { label: "Báo cáo", value: stats.totalReports, icon: Flag, color: isDark ? "text-orange-400" : "text-orange-500" },
    { label: "Chờ xử lý", value: stats.pendingReports, icon: AlertTriangle, color: isDark ? "text-red-400" : "text-red-500" },
  ];

  return (
    <>
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statCards.map(s => (
          <div key={s.label} className={`rounded-xl p-3 ${cardBg}`}>
            <div className="flex items-center gap-2 mb-1">
              <s.icon className={`h-4 w-4 ${s.color}`} />
              <span className={`text-xs ${textSecondary}`}>{s.label}</span>
            </div>
            <p className={`text-2xl font-bold ${textPrimary}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className={`w-full ${isDark ? "bg-gray-800" : "bg-pink-50"}`}>
          <TabsTrigger value="reports" className="flex-1 gap-1.5 text-xs">
            <Flag className="h-3.5 w-3.5" />
            Báo cáo
            {stats.pendingReports > 0 && (
              <span className="ml-1 h-4 min-w-[16px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
                {stats.pendingReports}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="users" className="flex-1 gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" />
            Người dùng
          </TabsTrigger>
        </TabsList>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-3 mt-3">
          <div className="flex gap-2">
            {(["pending", "resolved", "all"] as const).map(f => (
              <Button
                key={f}
                size="sm"
                variant={reportFilter === f ? "default" : "ghost"}
                onClick={() => setReportFilter(f)}
                className={`text-xs ${reportFilter !== f ? (isDark ? "text-gray-400" : "text-gray-500") : ""}`}
              >
                {f === "pending" ? "Chờ xử lý" : f === "resolved" ? "Đã xử lý" : "Tất cả"}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => { fetchReports(); fetchStats(); }} className={isDark ? "text-gray-400" : "text-gray-500"}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>

          {reports.length === 0 ? (
            <div className={`text-center py-8 ${textSecondary}`}>
              <Flag className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Không có báo cáo nào</p>
            </div>
          ) : (
            <div className="space-y-2">
              {reports.map(r => (
                <div key={r.id} className={`rounded-xl p-3 ${cardBg}`}>
                  <div className="flex items-start gap-2.5">
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarImage src={r.reporter?.avatar_url || ""} />
                      <AvatarFallback className={`text-xs ${isDark ? "bg-gray-800 text-gray-400" : "bg-pink-50 text-pink-500"}`}>
                        {(r.reporter?.full_name || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-sm font-medium ${textPrimary}`}>{r.reporter?.full_name || "Người dùng"}</span>
                        <Badge variant="outline" className={`text-[10px] ${r.status === "pending" ? "border-orange-500/50 text-orange-400" : r.status === "resolved" ? "border-green-500/50 text-green-400" : "border-gray-500/50 text-gray-400"}`}>
                          {r.status === "pending" ? "Chờ xử lý" : r.status === "resolved" ? "Đã xử lý" : "Bỏ qua"}
                        </Badge>
                        <span className={`text-[10px] ${textSecondary}`}>
                          {formatDistanceToNow(new Date(r.created_at), { addSuffix: true, locale: vi })}
                        </span>
                      </div>
                      <p className={`text-xs mt-1 ${isDark ? "text-orange-300" : "text-orange-600"}`}>
                        Lý do: {r.reason}
                      </p>
                      {r.details && <p className={`text-xs mt-0.5 ${textSecondary}`}>{r.details}</p>}

                      {/* Reported post preview */}
                      {r.post && (
                        <div className={`mt-2 p-2 rounded-lg text-xs ${isDark ? "bg-gray-800/80" : "bg-gray-50"}`}>
                          <p className={`font-medium mb-0.5 ${textSecondary}`}>
                            Bài viết của {r.post.profiles?.full_name || "Người dùng"}:
                          </p>
                          <p className={`${textPrimary} line-clamp-3`}>
                            {r.post.content || "[Bài viết chỉ có media]"}
                          </p>
                        </div>
                      )}

                      {/* Actions */}
                      {r.status === "pending" && (
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" variant="ghost" onClick={() => openDeleteDialog(r)} className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 gap-1">
                            <Trash2 className="h-3 w-3" /> Xóa bài
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => openDismissDialog(r)} className={`text-xs gap-1 ${textSecondary}`}>
                            <Eye className="h-3 w-3" /> Bỏ qua
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="mt-3">
          <div className="space-y-1.5">
            {users.map(u => (
              <div key={u.id} className={`flex items-center gap-2.5 p-2.5 rounded-xl ${cardBg}`}>
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarImage src={u.avatar_url || ""} />
                  <AvatarFallback className={`text-xs ${isDark ? "bg-gray-800 text-gray-400" : "bg-pink-50 text-pink-500"}`}>
                    {(u.full_name || "?")[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-sm font-medium truncate ${textPrimary}`}>{u.full_name || u.email.split("@")[0]}</span>
                    {u.is_moderator && (
                      <Badge variant="outline" className="text-[9px] px-1 py-0 border-blue-500/50 text-blue-400 shrink-0">
                        <Shield className="h-2.5 w-2.5 mr-0.5" />Mod
                      </Badge>
                    )}
                  </div>
                  <p className={`text-[10px] ${textSecondary}`}>{u.email}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-bold ${textPrimary}`}>{u.post_count}</p>
                  <p className={`text-[10px] ${textSecondary}`}>bài viết</p>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>

      {/* Dismiss Reason Dialog */}
      <Dialog open={dismissDialogOpen} onOpenChange={setDismissDialogOpen}>
        <DialogContent className={`${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-100 text-gray-900"}`}>
          <DialogHeader>
            <DialogTitle>Lý do bỏ qua báo cáo</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Vui lòng nhập lý do bỏ qua báo cáo này. Người báo cáo sẽ nhận được thông báo.
            </p>
            <Textarea
              value={dismissReason}
              onChange={(e) => setDismissReason(e.target.value)}
              placeholder="Nhập lý do..."
              className={`min-h-[80px] ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDismissDialogOpen(false)} className="text-sm">
              Hủy
            </Button>
            <Button onClick={handleConfirmDismiss} disabled={!dismissReason.trim()} className="text-sm">
              Xác nhận bỏ qua
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Reason Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className={`${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-100 text-gray-900"}`}>
          <DialogHeader>
            <DialogTitle>Lý do xoá bài viết</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Vui lòng nhập lý do xoá bài viết. Người đăng bài và người báo cáo sẽ nhận được thông báo.
            </p>
            <Textarea
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="Nhập lý do xoá..."
              className={`min-h-[80px] ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)} className="text-sm">
              Hủy
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={!deleteReason.trim()} className="text-sm">
              Xác nhận xoá
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SpaceModDashboard;
