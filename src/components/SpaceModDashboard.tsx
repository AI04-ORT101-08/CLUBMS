import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Flag, Users, FileText, Trash2, Eye, AlertTriangle, RefreshCw, Shield, ChevronRight, MessageSquare, Gavel, ShieldAlert, Ban, Bot, EyeOff, Search, TagIcon, Check, X, MessageCircleWarning, PenOff, ToggleLeft, ToggleRight, Calendar } from "lucide-react";
import { Camera, Heart, Repeat2, Share2, MessageCircle, ArrowLeft } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { vi } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { getTagByValue, getAllTags } from "@/lib/postTags";
import { addCustomTag, removeCustomTag, usePostTags } from "@/hooks/usePostTags";
import { DEFAULT_TAGS } from "@/lib/postTags";
import FacebookMediaGrid from "@/components/FacebookMediaGrid";
import { Progress } from "@/components/ui/progress";

import { FancySpinner } from "@/components/FancySpinner";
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
  post?: { content: string | null; user_id: string; image_url: string | null; media_urls: string[] | null; profiles?: { full_name: string | null; avatar_url: string | null } | null; tagged_users?: { id: string; full_name: string | null }[] };
}

interface GroupedReport {
  post_id: string;
  post: Report["post"];
  reports: Report[];
  latestAt: string;
  hasPending: boolean;
}

interface SpaceUser {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string;
  post_count: number;
  is_moderator: boolean;
  is_banned: boolean;
  ban_reason: string | null;
  ban_until: string | null;
  is_post_banned: boolean;
  post_ban_reason: string | null;
  post_ban_until: string | null;
  post_ban_id: string | null;
}

const SpaceModDashboard = ({ isDark, userId }: SpaceModDashboardProps) => {
  const { toast } = useToast();
  const { tags: POST_TAGS } = usePostTags();
  const [activeSection, setActiveSection] = useState<"reports" | "users" | "posts" | "tags" | "events" | "polaroid">("reports");
  const [fraudLogs, setFraudLogs] = useState<any[]>([]);
  const [fraudLoading, setFraudLoading] = useState(false);
  const [polaroidPosts, setPolaroidPosts] = useState<any[]>([]);
  const [polaroidPostsLoading, setPolaroidPostsLoading] = useState(false);
  const [polaroidAnalysisPost, setPolaroidAnalysisPost] = useState<any | null>(null);
  const [polaroidAnalysisTab, setPolaroidAnalysisTab] = useState<"stats" | "activities" | "log" | "buff">("stats");
  const [buffItemId, setBuffItemId] = useState<string>("");
  const [buffNames, setBuffNames] = useState<string>("");
  const [buffSubmitting, setBuffSubmitting] = useState(false);
  const [mKeyCount, setMKeyCount] = useState(0);
  const [buffRevealed, setBuffRevealed] = useState(false);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [polaroidItemStats, setPolaroidItemStats] = useState<any[]>([]);
  const [polaroidPostStats, setPolaroidPostStats] = useState<any>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<SpaceUser[]>([]);
  const [stats, setStats] = useState({ totalPosts: 0, totalUsers: 0, totalReports: 0, pendingReports: 0 });
  const [loading, setLoading] = useState(true);
  const [reportFilter, setReportFilter] = useState<"pending" | "resolved" | "all">("pending");
  const [dismissReason, setDismissReason] = useState("");
  const [dismissingReport, setDismissingReport] = useState<Report | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [modProfile, setModProfile] = useState<{ full_name: string | null }>({ full_name: null });
  const [refreshing, setRefreshing] = useState(false);
  const [detailGroup, setDetailGroup] = useState<GroupedReport | null>(null);
  const [detailTab, setDetailTab] = useState(0);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionDialogGroup, setActionDialogGroup] = useState<GroupedReport | null>(null);
  const [actionTab, setActionTab] = useState<"dismiss" | "advanced">("dismiss");
  const [advancedActions, setAdvancedActions] = useState<{ deletePost: boolean; warnUser: boolean; banUser: boolean }>({ deletePost: false, warnUser: false, banUser: false });
  const [banDuration, setBanDuration] = useState<number | null>(null); // days, null = permanent
  const [advancedReason, setAdvancedReason] = useState("");
  // Posts management
  const [allPosts, setAllPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsTagFilter, setPostsTagFilter] = useState<string | null>(null);
  const [postsSearch, setPostsSearch] = useState("");
  const [postActionLoading, setPostActionLoading] = useState<string | null>(null);
  const [warnPostDialog, setWarnPostDialog] = useState<any | null>(null);
  const [warnMessage, setWarnMessage] = useState("");
  // Tag suggestions
  const [tagSuggestions, setTagSuggestions] = useState<any[]>([]);
  const [tagSuggestionsLoading, setTagSuggestionsLoading] = useState(false);
  const [tagRejectReason, setTagRejectReason] = useState("");
  const [rejectingTagId, setRejectingTagId] = useState<string | null>(null);
  const [pendingTagCount, setPendingTagCount] = useState(0);
  const [showCreateTag, setShowCreateTag] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [creatingTag, setCreatingTag] = useState(false);
  const [deletingTag, setDeletingTag] = useState<string | null>(null);
  const [confirmDeleteTag, setConfirmDeleteTag] = useState<string | null>(null);
  // User management
  const [userActionDialog, setUserActionDialog] = useState<SpaceUser | null>(null);
  const [userActionType, setUserActionType] = useState<"warn" | "post_ban" | "ban" | null>(null);
  const [userActionReason, setUserActionReason] = useState("");
  const [userBanDuration, setUserBanDuration] = useState<number | null>(7);
  const [userActionLoading, setUserActionLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  // Events management
  const [spaceEvents, setSpaceEvents] = useState<{ id: string; name: string; description: string; is_active: boolean; activated_at?: string; expires_at?: string }[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [togglingEvent, setTogglingEvent] = useState<string | null>(null);
  const [eventManageId, setEventManageId] = useState<string | null>(null);
  const [eventLogData, setEventLogData] = useState<any[]>([]);
  const [eventLogLoading, setEventLogLoading] = useState(false);
  const [event2Users, setEvent2Users] = useState<any[]>([]);
  const [event2Loading, setEvent2Loading] = useState(false);
  const [disqualifyingUser, setDisqualifyingUser] = useState<string | null>(null);

  // Secret key combo: press 'm' 10 times to reveal buff like tab
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        setMKeyCount(prev => {
          const next = prev + 1;
          if (next >= 10) {
            setBuffRevealed(true);
            return 0;
          }
          return next;
        });
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setMKeyCount(0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (polaroidAnalysisTab === "buff" && !buffRevealed) {
      setPolaroidAnalysisTab("stats");
    }
  }, [polaroidAnalysisTab, buffRevealed]);

  // ── Group reports by post ──────────────────────────────────
  const groupedReports = useMemo(() => {
    const map = new Map<string, GroupedReport>();
    reports.forEach(r => {
      const existing = map.get(r.post_id);
      if (existing) {
        existing.reports.push(r);
        if (r.created_at > existing.latestAt) existing.latestAt = r.created_at;
        if (r.status === "pending") existing.hasPending = true;
      } else {
        map.set(r.post_id, {
          post_id: r.post_id,
          post: r.post,
          reports: [r],
          latestAt: r.created_at,
          hasPending: r.status === "pending",
        });
      }
    });
    return [...map.values()].sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime());
  }, [reports]);

  // ── data fetching ──────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    const [postsRes, reportsRes, pendingRes] = await Promise.all([
      supabase.from("space_posts").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }),
      supabase.from("space_reports").select("*", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const { data: uniqueUsers } = await supabase.from("space_posts").select("user_id");
    const uniqueUserIds = new Set(uniqueUsers?.map(u => u.user_id) || []);
    setStats({ totalPosts: postsRes.count || 0, totalUsers: uniqueUserIds.size, totalReports: reportsRes.count || 0, pendingReports: pendingRes.count || 0 });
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
      supabase.from("space_posts").select("id, content, user_id, image_url, media_urls").in("id", postIds),
    ]);
    const postAuthorIds = [...new Set(postsRes.data?.map(p => p.user_id) || [])];
    const [authorProfilesRes, tagsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url").in("id", postAuthorIds.length > 0 ? postAuthorIds : ["none"]),
      supabase.from("space_post_tags").select("post_id, tagged_user_id").in("post_id", postIds),
    ]);
    const authorProfiles = authorProfilesRes.data;
    // Get tagged user names
    const taggedUserIds = [...new Set(tagsRes.data?.map(t => t.tagged_user_id) || [])];
    const { data: taggedProfiles } = await supabase.from("profiles").select("id, full_name").in("id", taggedUserIds.length > 0 ? taggedUserIds : ["none"]);
    const enriched: Report[] = data.map(r => {
      const reporter = reportersRes.data?.find(p => p.id === r.reporter_id);
      const post = postsRes.data?.find(p => p.id === r.post_id);
      const authorProfile = post ? authorProfiles?.find(p => p.id === post.user_id) : null;
      const postTags = tagsRes.data?.filter(t => t.post_id === r.post_id).map(t => {
        const profile = taggedProfiles?.find(p => p.id === t.tagged_user_id);
        return { id: t.tagged_user_id, full_name: profile?.full_name || null };
      }) || [];
      return { ...r, reporter: reporter || undefined, post: post ? { ...post, profiles: authorProfile || null, tagged_users: postTags } : undefined };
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
    const [profilesRes, modsRes, bansRes, postBansRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", userIds),
      supabase.from("space_moderators").select("user_id"),
      supabase.from("space_banned_users").select("user_id, reason, banned_until").in("user_id", userIds),
      supabase.from("space_post_bans" as any).select("id, user_id, reason, banned_until, is_active").in("user_id", userIds).eq("is_active", true),
    ]);
    const modIds = new Set(modsRes.data?.map(m => m.user_id) || []);
    const bansMap = new Map<string, { reason: string | null; banned_until: string | null }>();
    (bansRes.data || []).forEach((b: any) => bansMap.set(b.user_id, { reason: b.reason, banned_until: b.banned_until }));
    const postBansMap = new Map<string, { id: string; reason: string; banned_until: string | null }>();
    ((postBansRes.data as any[]) || []).forEach((b: any) => postBansMap.set(b.user_id, { id: b.id, reason: b.reason, banned_until: b.banned_until }));
    const spaceUsers: SpaceUser[] = (profilesRes.data || [])
      .map(p => {
        const ban = bansMap.get(p.id);
        const postBan = postBansMap.get(p.id);
        return {
          ...p,
          post_count: userPostCount[p.id] || 0,
          is_moderator: modIds.has(p.id),
          is_banned: !!ban,
          ban_reason: ban?.reason || null,
          ban_until: ban?.banned_until || null,
          is_post_banned: !!postBan,
          post_ban_reason: postBan?.reason || null,
          post_ban_until: postBan?.banned_until || null,
          post_ban_id: postBan?.id || null,
        };
      })
      .sort((a, b) => b.post_count - a.post_count);
    setUsers(spaceUsers);
  }, []);

  const fetchAllPosts = useCallback(async () => {
    setPostsLoading(true);
    const { data } = await supabase.from("space_posts").select("*").order("created_at", { ascending: false });
    if (!data) { setAllPosts([]); setPostsLoading(false); return; }
    const userIds = [...new Set(data.map(p => p.user_id))];
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", userIds.length > 0 ? userIds : ["none"]);
    const enriched = data.map(p => ({
      ...p,
      profiles: profiles?.find(pr => pr.id === p.user_id) || null,
    }));
    setAllPosts(enriched);
    setPostsLoading(false);
  }, []);

  const fetchTagSuggestions = useCallback(async () => {
    setTagSuggestionsLoading(true);
    const { data } = await supabase.from("tag_suggestions" as any).select("*").order("created_at", { ascending: false });
    const suggestions = (data as any[]) || [];
    // Enrich with user profiles
    const userIds = [...new Set(suggestions.map((s: any) => s.user_id))];
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", userIds.length > 0 ? userIds : ["none"]);
    const enriched = suggestions.map((s: any) => ({ ...s, profile: profiles?.find(p => p.id === s.user_id) || null }));
    setTagSuggestions(enriched);
    setPendingTagCount(enriched.filter((s: any) => s.status === "pending").length);
    setTagSuggestionsLoading(false);
  }, []);

  const handleApproveTag = async (suggestion: any) => {
    const { error } = await supabase.from("tag_suggestions" as any).update({ status: "approved", handled_by: userId, handled_at: new Date().toISOString() } as any).eq("id", suggestion.id);
    if (error) { toast({ title: "Lỗi", variant: "destructive" }); return; }
    // Actually add tag to the system
    const added = await addCustomTag(suggestion.tag_name);
    if (!added) {
      toast({ title: "Tag đã tồn tại trong hệ thống", variant: "destructive" });
    }
    // Notify requester
    await supabase.from("space_notifications").insert({
      user_id: suggestion.user_id, actor_id: userId, type: "tag_approved",
      title: "✅ Tag đã được duyệt",
      content: `Tag "${suggestion.tag_name}" đã được duyệt và thêm vào hệ thống!`,
    });
    // Notify all users who have posted (broadcast)
    const { data: allUserIds } = await supabase.from("space_posts").select("user_id");
    const uniqueIds = [...new Set((allUserIds || []).map((u: any) => u.user_id))].filter(id => id !== suggestion.user_id);
    if (uniqueIds.length > 0) {
      const notifications = uniqueIds.map(uid => ({
        user_id: uid, actor_id: userId, type: "new_tag",
        title: "🏷️ Tag mới",
        content: `Tag "${suggestion.tag_name}" đã được thêm vào MiraiSpace!`,
      }));
      await supabase.from("space_notifications").insert(notifications);
    }
    toast({ title: `Đã duyệt và thêm tag "${suggestion.tag_name}"` });
    fetchTagSuggestions();
  };

  const handleRejectTag = async (suggestion: any) => {
    if (!tagRejectReason.trim()) { toast({ title: "Vui lòng nhập lý do từ chối", variant: "destructive" }); return; }
    const { error } = await supabase.from("tag_suggestions" as any).update({ status: "rejected", handled_by: userId, handled_at: new Date().toISOString(), reject_reason: tagRejectReason.trim() } as any).eq("id", suggestion.id);
    if (error) { toast({ title: "Lỗi", variant: "destructive" }); return; }
    // Notify requester
    await supabase.from("space_notifications").insert({
      user_id: suggestion.user_id, actor_id: userId, type: "tag_rejected",
      title: "❌ Tag bị từ chối",
      content: `Tag "${suggestion.tag_name}" mà bạn đề xuất đã bị từ chối. Lý do: ${tagRejectReason.trim()}`,
    });
    setRejectingTagId(null);
    setTagRejectReason("");
    toast({ title: `Đã từ chối tag "${suggestion.tag_name}"` });
    fetchTagSuggestions();
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;
    setCreatingTag(true);
    try {
      // Add tag to DB system
      const added = await addCustomTag(newTagName.trim());
      if (!added) {
        toast({ title: "Tag đã tồn tại trong hệ thống", variant: "destructive" });
        setCreatingTag(false);
        return;
      }
      // Also record in tag_suggestions
      await supabase.from("tag_suggestions" as any).insert({
        user_id: userId, tag_name: newTagName.trim(), reason: "Tạo bởi moderator",
        status: "approved", handled_by: userId, handled_at: new Date().toISOString(),
      } as any);
      const { data: allUserIds } = await supabase.from("space_posts").select("user_id");
      const uniqueIds = [...new Set((allUserIds || []).map((u: any) => u.user_id))].filter(id => id !== userId);
      if (uniqueIds.length > 0) {
        await supabase.from("space_notifications").insert(uniqueIds.map(uid => ({
          user_id: uid, actor_id: userId, type: "new_tag",
          title: "🏷️ Tag mới", content: `Tag "${newTagName.trim()}" đã được thêm vào MiraiSpace!`,
        })));
      }
      toast({ title: `Đã tạo tag "${newTagName.trim()}"` });
      setNewTagName(""); setShowCreateTag(false);
      fetchTagSuggestions();
    } catch { toast({ title: "Lỗi", variant: "destructive" }); }
    finally { setCreatingTag(false); }
  };

  const handleDeleteTag = async (tagValue: string) => {
    setDeletingTag(tagValue);
    try {
      const removed = await removeCustomTag(tagValue);
      if (!removed) {
        toast({ title: "Không thể xóa tag mặc định", variant: "destructive" });
      } else {
        toast({ title: `Đã xóa tag "${tagValue}"` });
      }
      setConfirmDeleteTag(null);
    } catch { toast({ title: "Lỗi", variant: "destructive" }); }
    finally { setDeletingTag(null); }
  };

  const fetchEvents = useCallback(async () => {
    setEventsLoading(true);
    try {
      const { data, error } = await supabase.from("system_settings").select("value").eq("key", "space_events").single();
      if (error) throw error;
      const val = data.value as { events: typeof spaceEvents };
      setSpaceEvents(val.events || []);
    } catch { setSpaceEvents([]); }
    finally { setEventsLoading(false); }
  }, []);

  const toggleEvent = async (eventId: string) => {
    setTogglingEvent(eventId);
    try {
      const now = new Date().toISOString();
      const updated = spaceEvents.map(e => {
        if (e.id !== eventId) return e;
        const newActive = !e.is_active;
        if (eventId === "first-2-weeks" && newActive) {
          return { ...e, is_active: true, activated_at: now, expires_at: new Date(Date.now() + 14 * 86400000).toISOString() };
        }
        return { ...e, is_active: newActive };
      });
      const { error } = await supabase.from("system_settings").update({ value: { events: updated } as any, updated_at: now, updated_by: userId }).eq("key", "space_events");
      if (error) throw error;
      setSpaceEvents(updated);
      const ev = updated.find(e => e.id === eventId);
      toast({ title: ev?.is_active ? `Đã bật "${ev.name}"` : `Đã tắt "${ev?.name}"` });
    } catch (err: any) { toast({ title: "Lỗi", description: err.message, variant: "destructive" }); }
    finally { setTogglingEvent(null); }
  };

  // Event 1 management - log of created accounts
  const fetchEvent1Log = useCallback(async () => {
    setEventLogLoading(true);
    try {
      const { data: vouchers } = await supabase
        .from("space_vouchers")
        .select("*")
        .eq("event_id", "dang-ky-nhanh-tay")
        .order("created_at", { ascending: false });
      if (!vouchers || vouchers.length === 0) { setEventLogData([]); setEventLogLoading(false); return; }
      const userIds = vouchers.map(v => v.user_id);
      const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url, email, created_at").in("id", userIds);
      const enriched = vouchers.map(v => ({
        ...v,
        profile: profiles?.find(p => p.id === v.user_id) || null,
      }));
      setEventLogData(enriched);
    } catch { setEventLogData([]); }
    setEventLogLoading(false);
  }, []);

  // Event 2 management - user progress
  const fetchEvent2Users = useCallback(async () => {
    setEvent2Loading(true);
    try {
      const ev = spaceEvents.find(e => e.id === "first-2-weeks");
      const activatedAt = ev?.activated_at || (ev?.expires_at ? new Date(new Date(ev.expires_at).getTime() - 14 * 86400000).toISOString() : new Date().toISOString());

      // Get all users who have posted since event started
      const { data: allPosts } = await supabase.from("space_posts").select("user_id, created_at").gte("created_at", activatedAt);
      const { data: allLikes } = await supabase.from("space_likes").select("user_id, created_at").gte("created_at", activatedAt);
      const { data: allReposts } = await supabase.from("space_reposts").select("user_id, created_at").gte("created_at", activatedAt);

      const userIds = [...new Set([
        ...(allPosts || []).map(p => p.user_id),
        ...(allLikes || []).map(l => l.user_id),
        ...(allReposts || []).map(r => r.user_id),
      ])];

      if (userIds.length === 0) { setEvent2Users([]); setEvent2Loading(false); return; }

      const [profilesRes, vouchersRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", userIds),
        supabase.from("space_vouchers").select("user_id, id, is_used, code").eq("event_id", "first-2-weeks").in("user_id", userIds),
      ]);

      const users = userIds.map(uid => {
        const profile = profilesRes.data?.find(p => p.id === uid);
        const voucher = vouchersRes.data?.find(v => v.user_id === uid);
        
        // Calculate progress
        const userPosts = (allPosts || []).filter(p => p.user_id === uid);
        const postDays = new Set(userPosts.map(p => new Date(p.created_at).toDateString())).size;
        const userLikes = (allLikes || []).filter(l => l.user_id === uid).length;
        
        const userRepostsList = (allReposts || []).filter(r => r.user_id === uid);
        const repostsByDay: Record<string, number> = {};
        userRepostsList.forEach(r => {
          const day = new Date(r.created_at).toDateString();
          repostsByDay[day] = (repostsByDay[day] || 0) + 1;
        });
        const cappedReposts = Object.values(repostsByDay).reduce((sum, count) => sum + Math.min(count, 5), 0);

        const totalProgress = (Math.min(postDays, 5) / 5 + Math.min(userLikes, 10) / 10 + Math.min(cappedReposts, 12) / 12) / 3 * 100;

        return {
          id: uid,
          profile,
          postDays: Math.min(postDays, 5),
          totalLikes: Math.min(userLikes, 10),
          totalReposts: Math.min(cappedReposts, 12),
          totalPosts: userPosts.length,
          totalProgress: Math.round(totalProgress),
          isComplete: postDays >= 5 && userLikes >= 10 && cappedReposts >= 12,
          voucher,
          isDisqualified: voucher ? (voucher as any).is_used === true && !(voucher as any).used_for_registration_id : false,
        };
      }).sort((a, b) => b.totalProgress - a.totalProgress);

      setEvent2Users(users);
    } catch { setEvent2Users([]); }
    setEvent2Loading(false);
  }, [spaceEvents]);

  const handleDisqualifyUser = async (uid: string) => {
    setDisqualifyingUser(uid);
    try {
      // Delete their event voucher
      await supabase.from("space_vouchers").delete().eq("user_id", uid).eq("event_id", "first-2-weeks");
      // Notify user
      await supabase.from("space_notifications").insert({
        user_id: uid,
        actor_id: userId,
        type: "event_disqualified",
        title: "⚠️ Vô hiệu giải thưởng",
        content: `Giải thưởng sự kiện "Mirai Grand Prix" của bạn đã bị vô hiệu bởi moderator do phát hiện gian lận.`,
      });
      toast({ title: "Đã vô hiệu giải thưởng người dùng" });
      fetchEvent2Users();
    } catch { toast({ title: "Lỗi", variant: "destructive" }); }
    setDisqualifyingUser(null);
  };

  useEffect(() => { setLoading(true); Promise.all([fetchStats(), fetchReports(), fetchUsers()]).finally(() => setLoading(false)); }, [fetchStats, fetchReports, fetchUsers]);
  useEffect(() => { fetchReports(); }, [reportFilter, fetchReports]);
  useEffect(() => { supabase.from("profiles").select("full_name").eq("id", userId).single().then(({ data }) => { if (data) setModProfile({ full_name: data.full_name }); }); }, [userId]);
  useEffect(() => { if (activeSection === "posts" && allPosts.length === 0) fetchAllPosts(); }, [activeSection, allPosts.length, fetchAllPosts]);
  useEffect(() => { if (activeSection === "tags") fetchTagSuggestions(); }, [activeSection, fetchTagSuggestions]);
  useEffect(() => { fetchTagSuggestions(); }, [fetchTagSuggestions]); // initial count
  useEffect(() => { if (activeSection === "events") fetchEvents(); }, [activeSection, fetchEvents]);
  useEffect(() => {
    if (activeSection === "polaroid") {
      setPolaroidPostsLoading(true);
      setPolaroidAnalysisPost(null);
      supabase.from("space_posts").select("*").eq("is_polaroid", true).order("created_at", { ascending: false }).limit(50)
        .then(async ({ data: posts }) => {
          if (!posts || posts.length === 0) { setPolaroidPosts([]); setPolaroidPostsLoading(false); return; }
          const userIds = [...new Set(posts.map((p: any) => p.user_id))];
          const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", userIds);
          const profileMap = new Map((profiles || []).map(p => [p.id, p]));
          const postIds = posts.map((p: any) => p.id);
          const { data: items } = await supabase.from("polaroid_items").select("post_id").in("post_id", postIds);
          const itemCountMap: Record<string, number> = {};
          (items || []).forEach((i: any) => { itemCountMap[i.post_id] = (itemCountMap[i.post_id] || 0) + 1; });
          setPolaroidPosts(posts.map((p: any) => ({ ...p, profile: profileMap.get(p.user_id), item_count: itemCountMap[p.id] || 0 })));
          setPolaroidPostsLoading(false);
        });
    }
  }, [activeSection]);

  const loadPolaroidAnalysis = async (postId: string) => {
    setAnalysisLoading(true);
    // Post-level stats
    const [likesRes, commentsRes, repostsRes] = await Promise.all([
      supabase.from("space_likes").select("id").eq("post_id", postId),
      supabase.from("space_comments").select("id").eq("post_id", postId),
      supabase.from("space_reposts" as any).select("id").eq("original_post_id", postId),
    ]);
    setPolaroidPostStats({
      likes: likesRes.data?.length || 0,
      comments: commentsRes.data?.length || 0,
      reposts: repostsRes.data?.length || 0,
    });
    // Per-item stats
    const { data: items } = await supabase.from("polaroid_items").select("*").eq("post_id", postId).order("display_order");
    if (items && items.length > 0) {
      const itemIds = items.map(i => i.id);
      const [iLikes, iReposts, iShares, iComments] = await Promise.all([
        supabase.from("polaroid_item_likes").select("item_id").in("item_id", itemIds),
        supabase.from("polaroid_item_reposts").select("item_id").in("item_id", itemIds),
        supabase.from("polaroid_item_shares").select("item_id").in("item_id", itemIds),
        supabase.from("polaroid_item_comments").select("item_id").in("item_id", itemIds),
      ]);
      const count = (arr: any[] | null, id: string) => (arr || []).filter((r: any) => r.item_id === id).length;
      setPolaroidItemStats(items.map(item => ({
        ...item,
        likes_count: count(iLikes.data, item.id),
        reposts_count: count(iReposts.data, item.id),
        shares_count: count(iShares.data, item.id),
        comments_count: count(iComments.data, item.id),
      })));
    } else {
      setPolaroidItemStats([]);
    }
    setAnalysisLoading(false);
  };

  const loadFraudLogs = async (postId: string) => {
    setFraudLoading(true);
    const { data } = await supabase.from("polaroid_fraud_logs").select("*").eq("post_id", postId).order("created_at", { ascending: false });
    // Fetch profile names for user_ids
    const logs = data || [];
    const allUserIds = [...new Set(logs.flatMap((l: any) => l.user_ids || []))];
    // Fetch item info for item_id
    const allItemIds = [...new Set(logs.map((l: any) => l.item_id).filter(Boolean))];
    let itemMap: Record<string, { caption: string; display_order: number }> = {};
    if (allItemIds.length > 0) {
      const { data: items } = await supabase.from("polaroid_items").select("id, caption, display_order").in("id", allItemIds);
      items?.forEach((it: any) => { itemMap[it.id] = { caption: it.caption || '', display_order: it.display_order ?? 0 }; });
    }
    // Fetch profile for item owners (user who posted)
    let profileMap: Record<string, { name: string; email: string }> = {};
    if (allUserIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("id, full_name, email").in("id", allUserIds);
      profiles?.forEach((p: any) => { profileMap[p.id] = { name: p.full_name || p.email || p.id, email: p.email || '' }; });
    }
    setFraudLogs(logs.map((l: any) => ({ ...l, _profileMap: profileMap, _itemMap: itemMap })));
    setFraudLoading(false);
  };

  const loadActivityLogs = async (postId: string) => {
    setActivityLoading(true);
    // Fetch all polaroid items for this post
    const { data: items } = await supabase.from("polaroid_items").select("id, caption, display_order").eq("post_id", postId).order("display_order");
    if (!items || items.length === 0) { setActivityLogs([]); setActivityLoading(false); return; }
    const itemIds = items.map(i => i.id);
    const itemMap = new Map(items.map(i => [i.id, i]));

    // Fetch all interactions in parallel
    const [likes, reposts, shares, comments] = await Promise.all([
      supabase.from("polaroid_item_likes").select("id, item_id, user_id, created_at, ip_address, device_id").in("item_id", itemIds).order("created_at", { ascending: false }).limit(200),
      supabase.from("polaroid_item_reposts").select("id, item_id, user_id, created_at, ip_address, device_id").in("item_id", itemIds).order("created_at", { ascending: false }).limit(200),
      supabase.from("polaroid_item_shares").select("id, item_id, user_id, created_at, ip_address, device_id").in("item_id", itemIds).order("created_at", { ascending: false }).limit(200),
      supabase.from("polaroid_item_comments").select("id, item_id, user_id, created_at, content").in("item_id", itemIds).order("created_at", { ascending: false }).limit(200),
    ]);

    // Collect user IDs for profile lookup
    const allEntries = [
      ...(likes.data || []).map(e => ({ ...e, action: "like" as const })),
      ...(reposts.data || []).map(e => ({ ...e, action: "repost" as const })),
      ...(shares.data || []).map(e => ({ ...e, action: "share" as const })),
      ...(comments.data || []).map(e => ({ ...e, action: "comment" as const })),
    ];
    const userIds = [...new Set(allEntries.map(e => e.user_id))];
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", userIds);
    const profileMap = new Map((profiles || []).map(p => [p.id, p]));

    const merged = allEntries.map(e => ({
      ...e,
      profile: profileMap.get(e.user_id),
      item: itemMap.get(e.item_id),
    })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setActivityLogs(merged);
    setActivityLoading(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchReports(), fetchStats(), fetchUsers(), activeSection === "posts" ? fetchAllPosts() : Promise.resolve(), activeSection === "tags" ? fetchTagSuggestions() : Promise.resolve(), activeSection === "events" ? fetchEvents() : Promise.resolve()]);
    setRefreshing(false);
  };

  // ── post moderation actions ────────────────────────────────
  const handleToggleAiContent = async (post: any) => {
    setPostActionLoading(post.id);
    const newVal = !post.is_ai_content;
    await supabase.from("space_posts").update({ is_ai_content: newVal } as any).eq("id", post.id);
    if (newVal) {
      await supabase.from("space_notifications").insert({
        user_id: post.user_id, actor_id: userId, type: "ai_content_flag",
        title: "🤖 Bài viết được đánh dấu AI",
        content: `Bài viết của bạn đã được đánh dấu là nội dung được tạo bởi AI bởi moderator "${modProfile.full_name || "Moderator"}"`,
        reference_id: post.id,
      });
    }
    setAllPosts(prev => prev.map(p => p.id === post.id ? { ...p, is_ai_content: newVal } : p));
    setPostActionLoading(null);
    toast({ title: newVal ? "Đã đánh dấu nội dung AI" : "Đã bỏ đánh dấu nội dung AI" });
  };

  const handleToggleSensitive = async (post: any) => {
    setPostActionLoading(post.id);
    const newVal = !post.is_sensitive;
    await supabase.from("space_posts").update({ is_sensitive: newVal } as any).eq("id", post.id);
    if (newVal) {
      await supabase.from("space_notifications").insert({
        user_id: post.user_id, actor_id: userId, type: "sensitive_flag",
        title: "⚠️ Nội dung nhạy cảm",
        content: `Bài viết của bạn đã được đánh dấu là nội dung nhạy cảm bởi moderator "${modProfile.full_name || "Moderator"}"`,
        reference_id: post.id,
      });
    }
    setAllPosts(prev => prev.map(p => p.id === post.id ? { ...p, is_sensitive: newVal } : p));
    setPostActionLoading(null);
    toast({ title: newVal ? "Đã đánh dấu nhạy cảm" : "Đã bỏ đánh dấu nhạy cảm" });
  };

  const handleModDeletePost = async (post: any) => {
    setPostActionLoading(post.id);
    await supabase.from("space_posts").delete().eq("id", post.id);
    await supabase.from("space_notifications").insert({
      user_id: post.user_id, actor_id: userId, type: "post_deleted",
      title: "Bài viết đã bị xoá",
      content: `Bài viết của bạn đã bị xoá bởi moderator "${modProfile.full_name || "Moderator"}"`,
      reference_id: post.id,
    });
    setAllPosts(prev => prev.filter(p => p.id !== post.id));
    setPostActionLoading(null);
    fetchStats();
    toast({ title: "Đã xoá bài viết" });
  };

  const handleWarnPostAuthor = async () => {
    if (!warnPostDialog || !warnMessage.trim()) return;
    setPostActionLoading(warnPostDialog.id);
    await supabase.from("space_notifications").insert({
      user_id: warnPostDialog.user_id, actor_id: userId, type: "warning",
      title: "⚠️ Cảnh báo từ Moderator",
      content: `Bạn đã nhận được cảnh báo từ moderator "${modProfile.full_name || "Moderator"}" về bài viết của bạn: "${warnMessage.trim()}"`,
      reference_id: warnPostDialog.id,
    });
    setPostActionLoading(null);
    setWarnPostDialog(null);
    setWarnMessage("");
    toast({ title: "Đã gửi cảnh báo" });
  };

  // ── User management actions ─────────────────────────────────
  const openUserAction = (user: SpaceUser, type: "warn" | "post_ban" | "ban") => {
    setUserActionDialog(user);
    setUserActionType(type);
    setUserActionReason("");
    setUserBanDuration(7);
  };

  const handleUserWarn = async () => {
    if (!userActionDialog || !userActionReason.trim()) return;
    setUserActionLoading(true);
    await supabase.from("space_notifications").insert({
      user_id: userActionDialog.id, actor_id: userId, type: "warning",
      title: "⚠️ Cảnh báo từ Moderator",
      content: `Bạn đã nhận được cảnh báo từ moderator "${modProfile.full_name || "Moderator"}": "${userActionReason.trim()}"`,
    });
    toast({ title: `Đã gửi cảnh báo đến ${userActionDialog.full_name || "người dùng"}` });
    setUserActionLoading(false);
    setUserActionDialog(null); setUserActionType(null);
  };

  const handleUserPostBan = async () => {
    if (!userActionDialog || !userActionReason.trim()) return;
    setUserActionLoading(true);
    const bannedUntil = userBanDuration ? new Date(Date.now() + userBanDuration * 86400000).toISOString() : null;
    await supabase.from("space_post_bans" as any).insert({
      user_id: userActionDialog.id,
      banned_by: userId,
      reason: userActionReason.trim(),
      banned_until: bannedUntil,
      is_active: true,
    } as any);
    const durationLabel = userBanDuration ? `${userBanDuration} ngày` : "vĩnh viễn";
    await supabase.from("space_notifications").insert({
      user_id: userActionDialog.id, actor_id: userId, type: "post_ban",
      title: "🚫 Bạn đã bị cấm đăng bài",
      content: `Bạn đã bị cấm đăng bài trên MiraiSpace trong ${durationLabel} bởi moderator "${modProfile.full_name || "Moderator"}". Lý do: "${userActionReason.trim()}"`,
    });
    toast({ title: `Đã cấm đăng bài ${userActionDialog.full_name || "người dùng"} trong ${durationLabel}` });
    setUserActionLoading(false);
    setUserActionDialog(null); setUserActionType(null);
    fetchUsers();
  };

  const handleUserBan = async () => {
    if (!userActionDialog || !userActionReason.trim()) return;
    setUserActionLoading(true);
    const bannedUntil = userBanDuration ? new Date(Date.now() + userBanDuration * 86400000).toISOString() : null;
    await supabase.from("space_banned_users").insert({
      user_id: userActionDialog.id,
      banned_by: userId,
      reason: userActionReason.trim(),
      banned_until: bannedUntil,
    });
    const durationLabel = userBanDuration ? `${userBanDuration} ngày` : "vĩnh viễn";
    await supabase.from("space_notifications").insert({
      user_id: userActionDialog.id, actor_id: userId, type: "banned",
      title: "⛔ Tài khoản bị cấm",
      content: `Tài khoản của bạn đã bị cấm khỏi MiraiSpace (${durationLabel}) bởi moderator "${modProfile.full_name || "Moderator"}". Lý do: "${userActionReason.trim()}"`,
    });
    toast({ title: `Đã cấm ${userActionDialog.full_name || "người dùng"} (${durationLabel})` });
    setUserActionLoading(false);
    setUserActionDialog(null); setUserActionType(null);
    fetchUsers();
  };

  const handleTogglePostBan = async (user: SpaceUser) => {
    if (user.is_post_banned && user.post_ban_id) {
      // Unban
      await supabase.from("space_post_bans" as any).update({ is_active: false } as any).eq("id", user.post_ban_id);
      await supabase.from("space_notifications").insert({
        user_id: user.id, actor_id: userId, type: "post_unban",
        title: "✅ Đã gỡ lệnh cấm đăng bài",
        content: `Bạn đã được gỡ lệnh cấm đăng bài trên MiraiSpace bởi moderator "${modProfile.full_name || "Moderator"}"`,
      });
      toast({ title: `Đã gỡ cấm đăng bài cho ${user.full_name || "người dùng"}` });
      fetchUsers();
    }
  };

  const handleUnbanUser = async (user: SpaceUser) => {
    await supabase.from("space_banned_users").delete().eq("user_id", user.id);
    await supabase.from("space_notifications").insert({
      user_id: user.id, actor_id: userId, type: "unbanned",
      title: "✅ Đã gỡ lệnh cấm",
      content: `Tài khoản của bạn đã được gỡ lệnh cấm khỏi MiraiSpace bởi moderator "${modProfile.full_name || "Moderator"}"`,
    });
    toast({ title: `Đã gỡ cấm ${user.full_name || "người dùng"}` });
    fetchUsers();
  };

  const openActionDialog = (group: GroupedReport) => {
    setActionDialogGroup(group);
    setDeleteReason("");
    setAdvancedReason("");
    setAdvancedActions({ deletePost: false, warnUser: false, banUser: false });
    setBanDuration(null);
    setDismissReason("");
    const pendingReports = group.reports.filter(r => r.status === "pending");
    setDismissingReport(pendingReports.length > 0 ? pendingReports[0] : null);
    setActionTab("dismiss");
    setActionDialogOpen(true);
  };

  const handleConfirmAdvanced = async () => {
    const group = actionDialogGroup;
    if (!group || !group.post_id || !advancedReason.trim()) return;
    if (!advancedActions.deletePost && !advancedActions.warnUser && !advancedActions.banUser) return;
    const now = new Date();
    const postAuthorId = group.post?.user_id;
    const modName = modProfile.full_name || "Moderator";

    // Delete post
    if (advancedActions.deletePost) {
      await supabase.from("space_posts").delete().eq("id", group.post_id);
      const pendingIds = group.reports.filter(r => r.status === "pending").map(r => r.id);
      if (pendingIds.length > 0) {
        await supabase.from("space_reports").update({ status: "resolved", handled_by: userId, handled_at: now.toISOString() }).in("id", pendingIds);
      }
      // Notify reporters
      const reporterIds = [...new Set(group.reports.filter(r => r.status === "pending").map(r => r.reporter_id))];
      const reporterNotifs = reporterIds.map(rid => ({
        user_id: rid, actor_id: userId, type: "report_resolved", title: "Báo cáo đã được xử lý",
        content: `Bài viết bạn báo cáo đã bị xoá bởi moderator "${modName}" vào ${format(now, "HH:mm dd/MM/yyyy")}. Cảm ơn bạn rất nhiều!`,
        reference_id: group.post_id,
      }));
      if (reporterNotifs.length > 0) await supabase.from("space_notifications").insert(reporterNotifs);
    }

    // Warn user
    if (advancedActions.warnUser && postAuthorId) {
      await supabase.from("space_notifications").insert({
        user_id: postAuthorId, actor_id: userId, type: "warning", title: "⚠️ Cảnh báo từ Moderator",
        content: `Bạn đã nhận được cảnh báo từ moderator "${modName}" với lý do: "${advancedReason.trim()}"`,
        reference_id: group.post_id,
      });
    }

    // Ban user
    if (advancedActions.banUser && postAuthorId) {
      const bannedUntil = banDuration ? new Date(Date.now() + banDuration * 24 * 60 * 60 * 1000).toISOString() : null;
      const durationLabel = banDuration ? `${banDuration} ngày` : "vĩnh viễn";
      await supabase.from("space_banned_users" as any).upsert({ user_id: postAuthorId, banned_by: userId, reason: advancedReason.trim(), banned_until: bannedUntil }, { onConflict: "user_id" });
      await supabase.from("space_notifications").insert({
        user_id: postAuthorId, actor_id: userId, type: "banned", title: "🚫 Tài khoản đã bị cấm",
        content: `Tài khoản của bạn đã bị cấm khỏi MiraiSpace (${durationLabel}) bởi moderator "${modName}" với lý do: "${advancedReason.trim()}"`,
        reference_id: group.post_id,
      });
    }

    // Notify post author about deletion (if not already warned/banned)
    if (advancedActions.deletePost && postAuthorId && !advancedActions.warnUser && !advancedActions.banUser) {
      await supabase.from("space_notifications").insert({
        user_id: postAuthorId, actor_id: userId, type: "post_deleted", title: "Bài viết đã bị xoá",
        content: `Bài viết của bạn đã bị xoá bởi moderator "${modName}" với lý do: "${advancedReason.trim()}"`,
        reference_id: group.post_id,
      });
    }

    const actions = [
      advancedActions.deletePost && "xoá bài viết",
      advancedActions.warnUser && "cảnh báo",
      advancedActions.banUser && "cấm tài khoản",
    ].filter(Boolean).join(", ");
    toast({ title: `Đã thực hiện: ${actions}` });
    setActionDialogOpen(false); setActionDialogGroup(null); setAdvancedReason(""); setDetailGroup(null);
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
    toast({ title: "Đã bỏ qua báo cáo" });
    setActionDialogOpen(false); setActionDialogGroup(null); setDismissingReport(null); setDismissReason("");
    fetchReports(); fetchStats();
    // Refresh detail group if open
    if (detailGroup) {
      const updated = detailGroup.reports.map(r => r.id === dismissingReport.id ? { ...r, status: "dismissed" } : r);
      setDetailGroup({ ...detailGroup, reports: updated });
    }
  };

  // ── loading ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <FancySpinner className="h-7 w-7 text-pink-400" />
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
    { label: "Bài viết", value: stats.totalPosts, icon: FileText, gradient: isDark ? "from-blue-500/20 to-blue-600/5" : "from-blue-50 to-blue-100/50", iconColor: "text-blue-400", onClick: () => setActiveSection("posts") },
    { label: "Người dùng", value: stats.totalUsers, icon: Users, gradient: isDark ? "from-emerald-500/20 to-emerald-600/5" : "from-emerald-50 to-emerald-100/50", iconColor: "text-emerald-400" },
    { label: "Tổng báo cáo", value: stats.totalReports, icon: Flag, gradient: isDark ? "from-orange-500/20 to-orange-600/5" : "from-orange-50 to-orange-100/50", iconColor: "text-orange-400" },
    { label: "Chờ xử lý", value: stats.pendingReports, icon: AlertTriangle, gradient: isDark ? "from-red-500/20 to-red-600/5" : "from-red-50 to-red-100/50", iconColor: "text-red-400" },
  ];

  const filterLabels = { pending: "Chờ xử lý", resolved: "Đã xử lý", all: "Tất cả" } as const;

  return (
    <>
      <div className="max-w-2xl mx-auto space-y-5 pb-6">
        {/* ── Header ─────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className={`text-lg font-bold tracking-tight ${isDark ? "text-white" : "text-gray-900"}`}>Mod Dashboard</h2>
            <p className={`text-xs mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>Quản lý nội dung MiraiSpace</p>
          </div>
          <Button size="icon" variant="ghost" onClick={handleRefresh}
            className={`h-8 w-8 rounded-lg ${isDark ? "text-gray-400 hover:text-white hover:bg-white/5" : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"}`}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {/* ── Stats ──────────────────────────────── */}
        <div className="grid grid-cols-2 gap-2.5">
          {statCards.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              onClick={s.onClick}
              className={`relative overflow-hidden rounded-2xl p-3.5 bg-gradient-to-br ${s.gradient} ${isDark ? "border border-white/[0.06]" : "border border-gray-100"} ${s.onClick ? "cursor-pointer hover:scale-[1.02] transition-transform" : ""}`}>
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

        {/* ── Section Toggle ─────────────────────── */}
        <div className={`flex rounded-xl p-1 ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-100 border border-gray-200/50"}`}>
          {([
            { key: "reports" as const, label: "Báo cáo", icon: Flag, count: stats.pendingReports },
            { key: "posts" as const, label: "Bài viết", icon: FileText, count: 0 },
            { key: "tags" as const, label: "Tag", icon: TagIcon, count: pendingTagCount },
            { key: "users" as const, label: "Người dùng", icon: Users, count: 0 },
            { key: "events" as const, label: "Event", icon: Calendar, count: 0 },
            { key: "polaroid" as const, label: "Polaroid", icon: Camera, count: 0 },
          ]).map(tab => (
            <button key={tab.key} onClick={() => setActiveSection(tab.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-200 ${
                activeSection === tab.key
                  ? isDark ? "bg-white/10 text-white shadow-sm" : "bg-white text-gray-900 shadow-sm"
                  : isDark ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"
              }`}>
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.count > 0 && (
                <span className="ml-0.5 h-4 min-w-[16px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1">{tab.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Reports Section (Grouped by Post) ──── */}
        <AnimatePresence mode="wait">
          {activeSection === "reports" && (
            <motion.div key="reports" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.2 }} className="space-y-3">
              {/* Filter pills */}
              <div className="flex gap-1.5">
                {(["pending", "resolved", "all"] as const).map(f => (
                  <button key={f} onClick={() => setReportFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all duration-200 ${
                      reportFilter === f
                        ? isDark ? "bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/30" : "bg-pink-50 text-pink-600 ring-1 ring-pink-200"
                        : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                    }`}>
                    {filterLabels[f]}
                  </button>
                ))}
              </div>

              {groupedReports.length === 0 ? (
                <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  <div className={`h-16 w-16 rounded-2xl mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                    <Flag className="h-7 w-7" />
                  </div>
                  <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không có báo cáo nào</p>
                  <p className={`text-xs mt-1 ${isDark ? "text-gray-600" : "text-gray-300"}`}>Mọi thứ đều ổn! 🎉</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {groupedReports.map((g, i) => {
                    const pendingCount = g.reports.filter(r => r.status === "pending").length;
                    return (
                      <motion.div key={g.post_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                        className={`rounded-2xl overflow-hidden transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                        
                        {/* Post preview */}
                        <div className="p-4 pb-3">
                          <div className="flex items-center gap-2 mb-2.5">
                            <div className={`h-6 w-6 rounded-full flex items-center justify-center ${isDark ? "bg-pink-500/15" : "bg-pink-50"}`}>
                              <FileText className={`h-3 w-3 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
                            </div>
                            <span className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                              {g.post?.profiles?.full_name || "Người dùng"}
                            </span>
                            <span className={`text-[10px] ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                              {formatDistanceToNow(new Date(g.latestAt), { addSuffix: true, locale: vi })}
                            </span>
                          </div>
                          <div className={`rounded-xl p-2.5 ${isDark ? "bg-white/[0.03] border border-white/[0.04]" : "bg-gray-50 border border-gray-100"}`}>
                            <p className={`text-xs leading-relaxed line-clamp-3 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                              {g.post?.content || "[Bài viết chỉ có media]"}
                            </p>
                          </div>
                        </div>

                        {/* Report count bar + action */}
                        <div className={`flex items-center justify-between px-4 py-2.5 ${isDark ? "bg-white/[0.02] border-t border-white/[0.04]" : "bg-gray-50/50 border-t border-gray-100"}`}>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5">
                              <Flag className={`h-3.5 w-3.5 ${isDark ? "text-red-400" : "text-red-500"}`} />
                              <span className={`text-xs font-bold tabular-nums ${isDark ? "text-red-300" : "text-red-600"}`}>{g.reports.length}</span>
                              <span className={`text-[11px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>báo cáo</span>
                            </div>
                            {pendingCount > 0 && (
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${statusConfig.pending.bg}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${statusConfig.pending.dot}`} />
                                {pendingCount} chờ xử lý
                              </span>
                            )}
                          </div>
                          <Button size="sm" variant="ghost"
                            onClick={() => { setDetailGroup(g); setDetailTab(0); }}
                            className={`h-7 text-[11px] font-medium gap-1 rounded-lg ${isDark ? "text-pink-300 hover:bg-pink-500/10" : "text-pink-600 hover:bg-pink-50"}`}>
                            Xem chi tiết <ChevronRight className="h-3 w-3" />
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Users Section ────────────────────────── */}
          {activeSection === "users" && (
            <motion.div key="users" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-2">
              <Input
                placeholder="Tìm người dùng..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className={`h-9 rounded-xl text-sm ${isDark ? "bg-white/[0.04] border-white/[0.08] text-gray-200 placeholder:text-gray-600" : "bg-white border-gray-200 text-gray-900"}`}
              />
              {users
                .filter(u => !userSearch.trim() || (u.full_name || "").toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase()))
                .map((u, i) => (
                <motion.div key={u.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}
                  className={`rounded-2xl overflow-hidden transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                  <div className="flex items-center gap-3 p-3">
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
                        <span className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-800"}`}>{u.full_name || u.email.split("@")[0]}</span>
                        {u.is_banned && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isDark ? "bg-red-500/20 text-red-300" : "bg-red-50 text-red-600"}`}>BAN</span>
                        )}
                        {u.is_post_banned && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isDark ? "bg-orange-500/20 text-orange-300" : "bg-orange-50 text-orange-600"}`}>CẤM BÀI</span>
                        )}
                      </div>
                      <p className={`text-[11px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{u.email}</p>
                    </div>
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${isDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                      <FileText className={`h-3 w-3 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                      <span className={`text-sm font-bold tabular-nums ${isDark ? "text-gray-200" : "text-gray-700"}`}>{u.post_count}</span>
                    </div>
                  </div>
                  {/* Status info */}
                  {(u.is_banned || u.is_post_banned) && (
                    <div className={`px-3 pb-2 space-y-1`}>
                      {u.is_banned && (
                        <div className={`flex items-center justify-between text-[10px] px-2 py-1 rounded-lg ${isDark ? "bg-red-500/10 text-red-300" : "bg-red-50 text-red-600"}`}>
                          <span>⛔ Ban: {u.ban_reason} {u.ban_until ? `(đến ${new Date(u.ban_until).toLocaleDateString('vi-VN')})` : "(vĩnh viễn)"}</span>
                          <button onClick={() => handleUnbanUser(u)} className={`font-semibold underline ml-2 ${isDark ? "text-green-400 hover:text-green-300" : "text-green-600 hover:text-green-500"}`}>Gỡ</button>
                        </div>
                      )}
                      {u.is_post_banned && (
                        <div className={`flex items-center justify-between text-[10px] px-2 py-1 rounded-lg ${isDark ? "bg-orange-500/10 text-orange-300" : "bg-orange-50 text-orange-600"}`}>
                          <span>🚫 Cấm bài: {u.post_ban_reason} {u.post_ban_until ? `(đến ${new Date(u.post_ban_until).toLocaleDateString('vi-VN')})` : "(vĩnh viễn)"}</span>
                          <button onClick={() => handleTogglePostBan(u)} className={`font-semibold underline ml-2 ${isDark ? "text-green-400 hover:text-green-300" : "text-green-600 hover:text-green-500"}`}>Gỡ</button>
                        </div>
                      )}
                    </div>
                  )}
                  {/* Actions */}
                  {!u.is_moderator && (
                    <div className={`flex items-center gap-1 px-3 py-2 ${isDark ? "bg-white/[0.02] border-t border-white/[0.04]" : "bg-gray-50/50 border-t border-gray-100"}`}>
                      <Button size="sm" variant="ghost" onClick={() => openUserAction(u, "warn")}
                        className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${isDark ? "text-gray-500 hover:text-yellow-300" : "text-gray-400 hover:text-yellow-600"}`}>
                        <AlertTriangle className="h-3.5 w-3.5" /> Cảnh báo
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openUserAction(u, "post_ban")}
                        disabled={u.is_post_banned}
                        className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${isDark ? "text-gray-500 hover:text-orange-300" : "text-gray-400 hover:text-orange-600"}`}>
                        <PenOff className="h-3.5 w-3.5" /> Cấm bài
                      </Button>
                      <div className="flex-1" />
                      <Button size="sm" variant="ghost" onClick={() => openUserAction(u, "ban")}
                        disabled={u.is_banned}
                        className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${isDark ? "text-gray-500 hover:text-red-400" : "text-gray-400 hover:text-red-500"}`}>
                        <Ban className="h-3.5 w-3.5" /> Ban
                      </Button>
                    </div>
                  )}
                </motion.div>
              ))}
              {users.filter(u => !userSearch.trim() || (u.full_name || "").toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase())).length === 0 && (
                <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  <Users className="h-8 w-8 mx-auto mb-2" />
                  <p className={`text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có người dùng nào</p>
                </div>
              )}
            </motion.div>
          )}

          {/* ── Tag Suggestions Section ──────────── */}
          {activeSection === "tags" && (
            <motion.div key="tags" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-3">
              {/* ── Tag Management ── */}
              <div className={`p-3 rounded-2xl ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                <h4 className={`text-xs font-semibold mb-2 flex items-center gap-1.5 ${isDark ? "text-gray-200" : "text-gray-700"}`}>
                  <TagIcon className="h-3.5 w-3.5" /> Quản lý tag ({POST_TAGS.length})
                </h4>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {POST_TAGS.map(tag => {
                    const isDefault = DEFAULT_TAGS.some(dt => dt.value === tag.value);
                    const isConfirming = confirmDeleteTag === tag.value;
                    return (
                      <div key={tag.value} className={`group inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-all ${isDark ? tag.darkColor + " " + tag.darkTextColor : tag.color + " " + tag.textColor}`}>
                        <span>{tag.label}</span>
                        {!isDefault && (
                          isConfirming ? (
                            <span className="flex items-center gap-0.5 ml-0.5">
                              <button
                                onClick={() => handleDeleteTag(tag.value)}
                                disabled={deletingTag === tag.value}
                                className={`p-0.5 rounded-full ${isDark ? "bg-red-500/30 text-red-300 hover:bg-red-500/50" : "bg-red-200 text-red-600 hover:bg-red-300"}`}
                              >
                                {deletingTag === tag.value ? <FancySpinner className="h-2.5 w-2.5" /> : <Check className="h-2.5 w-2.5" />}
                              </button>
                              <button
                                onClick={() => setConfirmDeleteTag(null)}
                                className={`p-0.5 rounded-full ${isDark ? "bg-gray-700 text-gray-400 hover:bg-gray-600" : "bg-gray-200 text-gray-500 hover:bg-gray-300"}`}
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteTag(tag.value)}
                              className={`p-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? "hover:bg-red-500/30 text-red-400" : "hover:bg-red-200 text-red-500"}`}
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          )
                        )}
                        {isDefault && (
                          <span className={`text-[9px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>●</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {/* Create tag inline */}
                {showCreateTag ? (
                  <div className="space-y-2">
                    <Input
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="Tên tag mới..."
                      maxLength={30}
                      onKeyDown={(e) => e.key === "Enter" && newTagName.trim() && handleCreateTag()}
                      className={`h-8 text-sm rounded-xl ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-gray-50 border-gray-200"}`}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" className={`text-xs h-7 rounded-lg ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
                        onClick={handleCreateTag} disabled={creatingTag || !newTagName.trim()}>
                        {creatingTag ? <FancySpinner className="h-3 w-3 mr-1" /> : <Check className="h-3 w-3 mr-1" />} Tạo
                      </Button>
                      <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => { setShowCreateTag(false); setNewTagName(""); }}>Hủy</Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setShowCreateTag(true)}
                    className={`w-full text-xs rounded-xl ${isDark ? "border-gray-700 text-gray-300 hover:bg-gray-800" : ""}`}>
                    <TagIcon className="h-3.5 w-3.5 mr-1.5" /> Tạo tag mới
                  </Button>
                )}
              </div>

              {/* ── Tag Suggestions ── */}
              <h4 className={`text-xs font-semibold flex items-center gap-1.5 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                <MessageCircleWarning className="h-3.5 w-3.5" /> Đề xuất tag từ người dùng
                {pendingTagCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isDark ? "bg-yellow-500/20 text-yellow-400" : "bg-yellow-100 text-yellow-700"}`}>
                    {pendingTagCount}
                  </span>
                )}
              </h4>
              {tagSuggestionsLoading ? (
                <div className="flex justify-center py-12"><FancySpinner className="h-6 w-6 text-pink-500" /></div>
              ) : tagSuggestions.length === 0 ? (
                <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  <TagIcon className="h-8 w-8 mx-auto mb-2" />
                  <p className={`text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có đề xuất tag nào</p>
                </div>
              ) : (
                tagSuggestions.map((s: any) => (
                  <motion.div key={s.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    className={`p-3 rounded-2xl transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                    <div className="flex items-start gap-3">
                      <Avatar className="h-8 w-8 mt-0.5">
                        <AvatarImage src={s.profile?.avatar_url || ""} />
                        <AvatarFallback className={`text-xs ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                          {(s.profile?.full_name || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-800"}`}>
                            {s.profile?.full_name || "Ẩn danh"}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                            s.status === "pending"
                              ? isDark ? "bg-yellow-500/20 text-yellow-400" : "bg-yellow-100 text-yellow-700"
                              : s.status === "approved"
                              ? isDark ? "bg-green-500/20 text-green-400" : "bg-green-100 text-green-700"
                              : isDark ? "bg-red-500/20 text-red-400" : "bg-red-100 text-red-700"
                          }`}>
                            {s.status === "pending" ? "Chờ duyệt" : s.status === "approved" ? "Đã duyệt" : "Từ chối"}
                          </span>
                        </div>
                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mb-1.5 ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                          <TagIcon className="h-3 w-3" /> {s.tag_name}
                        </div>
                        <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{s.reason}</p>
                        <p className={`text-[10px] mt-1 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                          {formatDistanceToNow(new Date(s.created_at), { addSuffix: true, locale: vi })}
                        </p>
                        {s.status === "rejected" && s.reject_reason && (
                          <p className={`text-xs mt-1 ${isDark ? "text-red-400" : "text-red-500"}`}>Lý do từ chối: {s.reject_reason}</p>
                        )}
                      </div>
                    </div>
                    {s.status === "pending" && (
                      <div className="mt-3 space-y-2">
                        {rejectingTagId === s.id ? (
                          <div className="space-y-2">
                            <Input
                              value={tagRejectReason}
                              onChange={(e) => setTagRejectReason(e.target.value)}
                              placeholder="Lý do từ chối..."
                              className={`h-8 text-xs rounded-xl ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-gray-50 border-gray-200"}`}
                            />
                            <div className="flex gap-2">
                              <Button size="sm" variant="destructive" className="text-xs h-7 rounded-lg" onClick={() => handleRejectTag(s)} disabled={!tagRejectReason.trim()}>
                                Xác nhận từ chối
                              </Button>
                              <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => { setRejectingTagId(null); setTagRejectReason(""); }}>
                                Hủy
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <Button size="sm" className={`text-xs h-7 rounded-lg ${isDark ? "bg-green-600 hover:bg-green-700" : "bg-green-500 hover:bg-green-600"} text-white`} onClick={() => handleApproveTag(s)}>
                              <Check className="h-3 w-3 mr-1" /> Duyệt
                            </Button>
                            <Button size="sm" variant="outline" className={`text-xs h-7 rounded-lg ${isDark ? "border-gray-700 text-gray-300" : ""}`} onClick={() => setRejectingTagId(s.id)}>
                              <X className="h-3 w-3 mr-1" /> Từ chối
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ))
              )}
            </motion.div>
          )}

          {activeSection === "posts" && (
            <motion.div key="posts" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-3">
              {/* Search + Tag filter */}
              <Input
                placeholder="Tìm bài viết..."
                value={postsSearch}
                onChange={(e) => setPostsSearch(e.target.value)}
                className={`h-9 rounded-xl text-sm ${isDark ? "bg-white/[0.04] border-white/[0.08] text-gray-200 placeholder:text-gray-600" : "bg-white border-gray-200 text-gray-900"}`}
              />
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setPostsTagFilter(null)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                    postsTagFilter === null
                      ? isDark ? "bg-pink-900/40 text-pink-300 ring-1 ring-pink-500/50" : "bg-pink-100 text-pink-700 ring-1 ring-pink-300"
                      : isDark ? "bg-gray-800 text-gray-400 hover:bg-gray-700" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                  }`}>
                  Tất cả
                </button>
                {POST_TAGS.map(tag => (
                  <button key={tag.value} onClick={() => setPostsTagFilter(postsTagFilter === tag.value ? null : tag.value)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                      postsTagFilter === tag.value
                        ? `${isDark ? tag.darkColor : tag.color} ${isDark ? tag.darkTextColor : tag.textColor} ring-1 ring-current`
                        : isDark ? "bg-gray-800 text-gray-400 hover:bg-gray-700" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}>
                    {tag.label}
                  </button>
                ))}
              </div>

              {postsLoading ? (
                <div className="flex justify-center py-12"><FancySpinner className="h-6 w-6 text-pink-400" /></div>
              ) : (
                <div className="space-y-2.5">
                  {allPosts
                    .filter(p => !postsTagFilter || (p.tags && (p.tags as string[]).includes(postsTagFilter)))
                    .filter(p => !postsSearch.trim() || (p.content || "").toLowerCase().includes(postsSearch.toLowerCase()) || (p.profiles?.full_name || "").toLowerCase().includes(postsSearch.toLowerCase()))
                    .map((post, i) => (
                    <motion.div key={post.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
                      className={`rounded-2xl overflow-hidden ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                      {/* Post header */}
                      <div className="p-3 pb-2">
                        <div className="flex items-center gap-2 mb-2">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={post.profiles?.avatar_url || ""} />
                            <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                              {(post.profiles?.full_name || "?")[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold truncate ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                              {post.profiles?.full_name || "Người dùng"}
                            </p>
                            <p className={`text-[10px] ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: vi })}
                            </p>
                          </div>
                          {/* Status badges */}
                          <div className="flex gap-1">
                            {post.is_ai_content && (
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-50 text-purple-600"}`}>AI</span>
                            )}
                            {post.is_sensitive && (
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isDark ? "bg-red-500/20 text-red-300" : "bg-red-50 text-red-600"}`}>18+</span>
                            )}
                          </div>
                        </div>

                        {/* Tags */}
                        {post.tags && (post.tags as string[]).length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-1.5">
                            {(post.tags as string[]).map((tv: string) => {
                              const tag = getTagByValue(tv);
                              if (!tag) return null;
                              return <span key={tv} className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${isDark ? `${tag.darkColor} ${tag.darkTextColor}` : `${tag.color} ${tag.textColor}`}`}>#{tag.label}</span>;
                            })}
                          </div>
                        )}

                        {/* Content preview */}
                        {post.content && (
                          <p className={`text-xs leading-relaxed line-clamp-3 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                            {post.content}
                          </p>
                        )}

                        {/* Media preview */}
                        {(post.media_urls || post.image_url) && (
                          <div className="mt-1.5 rounded-lg overflow-hidden max-h-32">
                            <FacebookMediaGrid urls={post.media_urls && (post.media_urls as string[]).length > 0 ? post.media_urls as string[] : (post.image_url ? [post.image_url] : [])} isDark={isDark} />
                          </div>
                        )}
                      </div>

                      {/* Actions bar */}
                      <div className={`flex items-center gap-1 px-3 py-2 ${isDark ? "bg-white/[0.02] border-t border-white/[0.04]" : "bg-gray-50/50 border-t border-gray-100"}`}>
                        <Button size="sm" variant="ghost" onClick={() => handleToggleAiContent(post)}
                          disabled={postActionLoading === post.id}
                          className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${post.is_ai_content ? (isDark ? "bg-purple-500/15 text-purple-300" : "bg-purple-50 text-purple-600") : (isDark ? "text-gray-500 hover:text-purple-300" : "text-gray-400 hover:text-purple-600")}`}>
                          <Bot className="h-3.5 w-3.5" />
                          AI
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleToggleSensitive(post)}
                          disabled={postActionLoading === post.id}
                          className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${post.is_sensitive ? (isDark ? "bg-red-500/15 text-red-300" : "bg-red-50 text-red-600") : (isDark ? "text-gray-500 hover:text-red-300" : "text-gray-400 hover:text-red-600")}`}>
                          <EyeOff className="h-3.5 w-3.5" />
                          18+
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => { setWarnPostDialog(post); setWarnMessage(""); }}
                          disabled={postActionLoading === post.id}
                          className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${isDark ? "text-gray-500 hover:text-yellow-300" : "text-gray-400 hover:text-yellow-600"}`}>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Cảnh báo
                        </Button>
                        <div className="flex-1" />
                        <Button size="sm" variant="ghost" onClick={() => handleModDeletePost(post)}
                          disabled={postActionLoading === post.id}
                          className={`h-7 px-2 rounded-lg text-[11px] gap-1 ${isDark ? "text-gray-500 hover:text-red-400" : "text-gray-400 hover:text-red-500"}`}>
                          {postActionLoading === post.id ? <FancySpinner className="h-3 w-3" /> : <Trash2 className="h-3.5 w-3.5" />}
                          Xoá
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                  {allPosts.filter(p => !postsTagFilter || (p.tags && (p.tags as string[]).includes(postsTagFilter))).filter(p => !postsSearch.trim() || (p.content || "").toLowerCase().includes(postsSearch.toLowerCase())).length === 0 && (
                    <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                      <FileText className="h-8 w-8 mx-auto mb-2" />
                      <p className={`text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không có bài viết nào</p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Events Section ────────────────────────── */}
          {activeSection === "events" && (
            <motion.div key="events" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-3">
              {/* Back button when managing */}
              {eventManageId && (
                <button onClick={() => setEventManageId(null)} className={`flex items-center gap-1.5 text-xs font-medium mb-2 ${isDark ? "text-pink-400 hover:text-pink-300" : "text-pink-500 hover:text-pink-600"}`}>
                  ← Quay lại danh sách event
                </button>
              )}

              {/* Event 1 Management */}
              {eventManageId === "dang-ky-nhanh-tay" && (
                <div className="space-y-3">
                  <h3 className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-800"}`}>📋 Log đăng ký sớm</h3>
                  {eventLogLoading ? (
                    <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
                  ) : eventLogData.length === 0 ? (
                    <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có tài khoản nào đăng ký trong sự kiện</p>
                  ) : (
                    <div className="space-y-2">
                      <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>{eventLogData.length} tài khoản</p>
                      {eventLogData.map((item: any) => (
                        <div key={item.id} className={`p-3 rounded-xl ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={item.profile?.avatar_url || ""} />
                              <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                                {(item.profile?.full_name || "?")[0]?.toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs font-semibold truncate ${isDark ? "text-gray-200" : "text-gray-800"}`}>{item.profile?.full_name || "Chưa đặt tên"}</p>
                              <p className={`text-[10px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{item.profile?.email}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                {format(new Date(item.created_at), "dd/MM/yyyy HH:mm")}
                              </p>
                              <span className={`inline-flex text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                item.is_used
                                  ? isDark ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-600"
                                  : isDark ? "bg-green-500/20 text-green-400" : "bg-green-100 text-green-600"
                              }`}>
                                {item.is_used ? "Đã dùng" : "Chưa dùng"} • {item.code}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Event 2 Management */}
              {eventManageId === "first-2-weeks" && (
                <div className="space-y-3">
                  <h3 className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-800"}`}>📊 Tiến độ người dùng</h3>
                  {event2Loading ? (
                    <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
                  ) : event2Users.length === 0 ? (
                    <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có người dùng tham gia</p>
                  ) : (
                    <div className="space-y-2">
                      <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>{event2Users.length} người dùng</p>
                      {event2Users.map((u: any) => (
                        <div key={u.id} className={`p-3 rounded-xl ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                          <div className="flex items-center gap-2.5 mb-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={u.profile?.avatar_url || ""} />
                              <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                                {(u.profile?.full_name || "?")[0]?.toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs font-semibold truncate ${isDark ? "text-gray-200" : "text-gray-800"}`}>{u.profile?.full_name || "Chưa đặt tên"}</p>
                              <p className={`text-[10px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{u.profile?.email}</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {u.isComplete && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${isDark ? "bg-green-500/20 text-green-400" : "bg-green-100 text-green-600"}`}>
                                  ✓ Hoàn thành
                                </span>
                              )}
                              {u.voucher && !u.isDisqualified && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDisqualifyUser(u.id)}
                                  disabled={disqualifyingUser === u.id}
                                  className={`h-6 px-2 text-[10px] rounded-lg ${isDark ? "text-red-400 hover:bg-red-500/10" : "text-red-500 hover:bg-red-50"}`}
                                >
                                  {disqualifyingUser === u.id ? <FancySpinner className="h-3 w-3" /> : "Vô hiệu"}
                                </Button>
                              )}
                              {u.isDisqualified && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${isDark ? "bg-red-500/20 text-red-400" : "bg-red-100 text-red-500"}`}>
                                  Đã vô hiệu
                                </span>
                              )}
                            </div>
                          </div>
                          {/* Progress bar */}
                          <div className="mb-2">
                            <div className="flex items-center justify-between mb-1">
                              <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Tổng tiến độ</span>
                              <span className={`text-[10px] font-bold ${isDark ? "text-gray-300" : "text-gray-600"}`}>{u.totalProgress}%</span>
                            </div>
                            <Progress value={u.totalProgress} className={`h-1.5 ${isDark ? "bg-gray-800" : "bg-gray-100"}`} />
                          </div>
                          {/* Stats */}
                          <div className="grid grid-cols-3 gap-2">
                            <div className={`text-center py-1 rounded-lg ${isDark ? "bg-blue-500/5" : "bg-blue-50"}`}>
                              <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Bài đăng</p>
                              <p className={`text-xs font-bold ${isDark ? "text-blue-400" : "text-blue-600"}`}>{u.postDays}/5 ngày</p>
                            </div>
                            <div className={`text-center py-1 rounded-lg ${isDark ? "bg-pink-500/5" : "bg-pink-50"}`}>
                              <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Like</p>
                              <p className={`text-xs font-bold ${isDark ? "text-pink-400" : "text-pink-600"}`}>{u.totalLikes}/10</p>
                            </div>
                            <div className={`text-center py-1 rounded-lg ${isDark ? "bg-green-500/5" : "bg-green-50"}`}>
                              <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Repost</p>
                              <p className={`text-xs font-bold ${isDark ? "text-green-400" : "text-green-600"}`}>{u.totalReposts}/12</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Event List */}
              {!eventManageId && (
                <>
                  {eventsLoading ? (
                    <div className="flex justify-center py-12"><FancySpinner className="h-6 w-6 text-pink-500" /></div>
                  ) : spaceEvents.length === 0 ? (
                    <div className={`text-center py-16 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                      <Calendar className="h-8 w-8 mx-auto mb-2" />
                      <p className={`text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có event nào</p>
                    </div>
                  ) : (
                    spaceEvents.map(event => (
                      <motion.div key={event.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                        className={`p-4 rounded-2xl transition-colors ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Calendar className={`h-4 w-4 shrink-0 ${event.is_active ? "text-green-400" : isDark ? "text-gray-500" : "text-gray-400"}`} />
                              <h4 className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-800"}`}>{event.name}</h4>
                            </div>
                            <p className={`text-xs ml-6 ${isDark ? "text-gray-500" : "text-gray-400"}`}>{event.description}</p>
                            <div className="ml-6 mt-2 flex items-center gap-2">
                              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                event.is_active
                                  ? isDark ? "bg-green-500/20 text-green-400" : "bg-green-100 text-green-700"
                                  : isDark ? "bg-gray-700 text-gray-400" : "bg-gray-100 text-gray-500"
                              }`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${event.is_active ? "bg-green-400 animate-pulse" : isDark ? "bg-gray-500" : "bg-gray-400"}`} />
                                {event.is_active ? "Đang hoạt động" : "Đã tắt"}
                              </span>
                              <button
                                onClick={() => {
                                  setEventManageId(event.id);
                                  if (event.id === "dang-ky-nhanh-tay") fetchEvent1Log();
                                  if (event.id === "first-2-weeks") fetchEvent2Users();
                                }}
                                className={`text-[10px] font-medium px-2 py-0.5 rounded-full transition-colors ${isDark ? "bg-pink-500/10 text-pink-400 hover:bg-pink-500/20" : "bg-pink-50 text-pink-600 hover:bg-pink-100"}`}
                              >
                                Quản lý →
                              </button>
                            </div>
                          </div>
                          <button
                            onClick={() => toggleEvent(event.id)}
                            disabled={togglingEvent === event.id}
                            className={`shrink-0 p-2 rounded-xl transition-all ${
                              togglingEvent === event.id ? "opacity-50" :
                              event.is_active
                                ? isDark ? "bg-green-500/20 text-green-400 hover:bg-green-500/30" : "bg-green-100 text-green-600 hover:bg-green-200"
                                : isDark ? "bg-gray-700 text-gray-400 hover:bg-gray-600" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            }`}
                          >
                            {togglingEvent === event.id ? <FancySpinner className="h-5 w-5" /> : event.is_active ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
                          </button>
                        </div>
                      </motion.div>
                    ))
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Fraud Log Section ──── */}
        <AnimatePresence mode="wait">
          {activeSection === "polaroid" && !polaroidAnalysisPost && (
            <motion.div key="polaroid-list" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-3">
              <h3 className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-800"}`}>📸 Bài viết Polaroid</h3>
              {polaroidPostsLoading ? (
                <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
              ) : polaroidPosts.length === 0 ? (
                <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có bài viết Polaroid nào</p>
              ) : (
                <div className="space-y-2">
                  {polaroidPosts.map((post: any) => (
                    <button
                      key={post.id}
                      onClick={() => {
                        setPolaroidAnalysisPost(post);
                        setPolaroidAnalysisTab("stats");
                        loadPolaroidAnalysis(post.id);
                      }}
                      className={`w-full text-left rounded-xl p-3 transition-all ${isDark ? "bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08]" : "bg-gray-50 border border-gray-200 hover:bg-gray-100"}`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={post.profile?.avatar_url || ""} />
                          <AvatarFallback className={`text-xs ${isDark ? "bg-amber-900/50 text-amber-300" : "bg-amber-100 text-amber-600"}`}>
                            {(post.profile?.full_name || "?")[0]?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                            {post.profile?.full_name || "Người dùng"}
                          </p>
                          <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            {new Date(post.created_at).toLocaleString("vi-VN")} · {post.item_count} ảnh
                          </p>
                          {post.content && (
                            <p className={`text-[11px] mt-0.5 truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>{post.content}</p>
                          )}
                        </div>
                        <ChevronRight className={`h-4 w-4 shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
          {activeSection === "polaroid" && polaroidAnalysisPost && (
            <motion.div key="polaroid-analysis" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-3">
              <button onClick={() => setPolaroidAnalysisPost(null)} className={`flex items-center gap-1.5 text-xs font-medium ${isDark ? "text-pink-400 hover:text-pink-300" : "text-pink-500 hover:text-pink-600"}`}>
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách
              </button>
              <h3 className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-800"}`}>
                📊 Phân tích: {polaroidAnalysisPost.content?.slice(0, 40) || "Bài Polaroid"}
              </h3>
              {/* Stats / Log tab toggle */}
              <div className={`flex rounded-lg p-0.5 ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`}>
                <button onClick={() => setPolaroidAnalysisTab("stats")} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${polaroidAnalysisTab === "stats" ? (isDark ? "bg-white/10 text-white" : "bg-white text-gray-900 shadow-sm") : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                  Thống kê
                </button>
                <button onClick={() => { setPolaroidAnalysisTab("activities"); loadActivityLogs(polaroidAnalysisPost.id); }} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${polaroidAnalysisTab === "activities" ? (isDark ? "bg-white/10 text-white" : "bg-white text-gray-900 shadow-sm") : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                  Activities
                </button>
                <button onClick={() => { setPolaroidAnalysisTab("log"); loadFraudLogs(polaroidAnalysisPost.id); }} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${polaroidAnalysisTab === "log" ? (isDark ? "bg-white/10 text-white" : "bg-white text-gray-900 shadow-sm") : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                  Fraud Log
                </button>
                {buffRevealed && (
                  <button onClick={() => { setPolaroidAnalysisTab("buff"); setBuffItemId(polaroidItemStats[0]?.id || ""); }} className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${polaroidAnalysisTab === "buff" ? (isDark ? "bg-white/10 text-white" : "bg-white text-gray-900 shadow-sm") : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                    Buff Like
                  </button>
                )}
              </div>

              {polaroidAnalysisTab === "stats" && (
                analysisLoading ? (
                  <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
                ) : (
                  <div className="space-y-3">
                    {/* Post-level stats */}
                    {polaroidPostStats && (
                      <div className={`rounded-xl p-3 ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-50 border border-gray-200"}`}>
                        <p className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>Tổng bài viết</p>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="text-center">
                            <Heart className={`h-4 w-4 mx-auto mb-0.5 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
                            <p className={`text-lg font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{polaroidPostStats.likes}</p>
                            <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Likes</p>
                          </div>
                          <div className="text-center">
                            <MessageCircle className={`h-4 w-4 mx-auto mb-0.5 ${isDark ? "text-blue-400" : "text-blue-500"}`} />
                            <p className={`text-lg font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{polaroidPostStats.comments}</p>
                            <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Comments</p>
                          </div>
                          <div className="text-center">
                            <Share2 className={`h-4 w-4 mx-auto mb-0.5 ${isDark ? "text-green-400" : "text-green-500"}`} />
                            <p className={`text-lg font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{polaroidPostStats.reposts}</p>
                            <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Reposts</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Per-image stats */}
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-gray-400" : "text-gray-500"}`}>Từng ảnh</p>
                    {polaroidItemStats.map((item: any, idx: number) => (
                      <div key={item.id} className={`rounded-xl overflow-hidden ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-50 border border-gray-200"}`}>
                        <div className="flex gap-3 p-2.5">
                          <img src={item.image_url} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-medium truncate ${isDark ? "text-gray-200" : "text-gray-700"}`}>
                              Ảnh {idx + 1}{item.caption ? `: ${item.caption}` : ""}
                            </p>
                            <div className="flex items-center gap-3 mt-1.5">
                              <span className={`flex items-center gap-1 text-[11px] ${isDark ? "text-pink-400" : "text-pink-500"}`}>
                                <Heart className="h-3 w-3" /> {item.likes_count}
                              </span>
                              <span className={`flex items-center gap-1 text-[11px] ${isDark ? "text-green-400" : "text-green-500"}`}>
                                <Repeat2 className="h-3 w-3" /> {item.reposts_count}
                              </span>
                              <span className={`flex items-center gap-1 text-[11px] ${isDark ? "text-blue-400" : "text-blue-500"}`}>
                                <Share2 className="h-3 w-3" /> {item.shares_count}
                              </span>
                              <span className={`flex items-center gap-1 text-[11px] ${isDark ? "text-purple-400" : "text-purple-500"}`}>
                                <MessageCircle className="h-3 w-3" /> {item.comments_count}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {polaroidItemStats.length === 0 && (
                      <p className={`text-center py-4 text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không có dữ liệu</p>
                    )}
                  </div>
                )
              )}

              {polaroidAnalysisTab === "activities" && (
                activityLoading ? (
                  <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
                ) : activityLogs.length === 0 ? (
                  <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có hoạt động nào</p>
                ) : (
                  <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
                    {activityLogs.map((log: any, idx: number) => {
                      const actionLabel = log.action === "like" ? "❤️ Like" : log.action === "repost" ? "🔄 Repost" : log.action === "share" ? "📤 Share" : "💬 Comment";
                      const actionColor = log.action === "like" ? (isDark ? "text-pink-400" : "text-pink-500") : log.action === "repost" ? (isDark ? "text-green-400" : "text-green-500") : log.action === "share" ? (isDark ? "text-blue-400" : "text-blue-500") : (isDark ? "text-purple-400" : "text-purple-500");
                      return (
                        <div key={`${log.action}-${log.id}-${idx}`} className={`rounded-lg p-2.5 ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-gray-50 border border-gray-100"}`}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-[11px] font-bold ${actionColor}`}>{actionLabel}</span>
                              <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                Ảnh {(log.item?.display_order ?? 0) + 1}{log.item?.caption ? ` - ${log.item.caption.slice(0, 20)}` : ""}
                              </span>
                            </div>
                            <span className={`text-[10px] ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                              {new Date(log.created_at).toLocaleString("vi-VN")}
                            </span>
                          </div>
                          <div className={`flex items-center gap-1.5 text-[11px] ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                            <span className="font-medium">{log.profile?.full_name || "Unknown"}</span>
                            {log.ip_address && <span className={`${isDark ? "text-gray-600" : "text-gray-400"}`}>• IP: {log.ip_address}</span>}
                            {log.device_id && <span className={`${isDark ? "text-gray-600" : "text-gray-400"}`}>• {log.device_id}</span>}
                          </div>
                          {log.action === "comment" && log.content && (
                            <p className={`mt-1 text-[11px] italic ${isDark ? "text-gray-400" : "text-gray-500"}`}>"{log.content.slice(0, 100)}"</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {polaroidAnalysisTab === "log" && (
                fraudLoading ? (
                  <div className="flex justify-center py-8"><FancySpinner className="h-5 w-5 text-pink-500" /></div>
                ) : fraudLogs.length === 0 ? (
                  <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có log spam nào cho bài viết này</p>
                ) : (
                  <div className="space-y-2">
                    {fraudLogs.map((log: any) => (
                      <div key={log.id} className={`rounded-xl p-3 space-y-1.5 ${isDark ? "bg-red-900/10 border border-red-800/30" : "bg-red-50 border border-red-200"}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex flex-col">
                            <span className={`text-xs font-bold uppercase ${isDark ? "text-red-400" : "text-red-600"}`}>{log.log_type}</span>
                            {log.item_id && log._itemMap?.[log.item_id] && (
                              <span className={`text-[10px] mt-0.5 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                Ảnh {(log._itemMap[log.item_id].display_order ?? 0) + 1}
                                {log._itemMap[log.item_id].caption ? ` - ${log._itemMap[log.item_id].caption}` : ""}
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            {new Date(log.created_at).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className={`text-xs space-y-0.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                          <p><span className="font-medium">IP:</span> {log.ip_address || "N/A"}</p>
                          <p><span className="font-medium">Device:</span> {log.device_id || "N/A"}</p>
                          <p><span className="font-medium">Trigger:</span> {log.details?.trigger || "N/A"}</p>
                          <p><span className="font-medium">Số tài khoản:</span> {log.user_ids?.length || 0}</p>
                          {log.user_ids?.length > 0 && (
                            <div className="mt-1">
                              <span className="font-medium">Tài khoản:</span>
                              <ul className="ml-3 list-disc">
                                {log.user_ids.map((uid: string) => (
                                  <li key={uid} className="text-[11px]">
                                    {log._profileMap?.[uid]?.name || uid}
                                    {log._profileMap?.[uid]?.email && (
                                      <span className="ml-1 opacity-60">({log._profileMap[uid].email})</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {polaroidAnalysisTab === "buff" && buffRevealed && (
                <div className="space-y-3">
                  <div className={`rounded-xl p-3 space-y-2 ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-50 border border-gray-200"}`}>
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-gray-400" : "text-gray-500"}`}>Chọn ảnh để buff</p>
                    <select
                      value={buffItemId}
                      onChange={(e) => setBuffItemId(e.target.value)}
                      className={`w-full rounded-lg px-2 py-1.5 text-xs ${isDark ? "bg-gray-800 border border-gray-700 text-gray-100" : "bg-white border border-gray-200 text-gray-900"}`}
                    >
                      <option value="">— Chọn ảnh —</option>
                      {polaroidItemStats.map((item: any, idx: number) => (
                        <option key={item.id} value={item.id}>
                          Ảnh {idx + 1}{item.caption ? `: ${item.caption.slice(0, 30)}` : ""} ({item.likes_count} likes)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={`rounded-xl p-3 space-y-2 ${isDark ? "bg-white/[0.04] border border-white/[0.06]" : "bg-gray-50 border border-gray-200"}`}>
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-gray-400" : "text-gray-500"}`}>Danh sách tên (mỗi tên 1 dòng)</p>
                    <Textarea
                      value={buffNames}
                      onChange={(e) => setBuffNames(e.target.value)}
                      placeholder={"Nguyễn Văn A\nTrần Thị B\nLê Văn C"}
                      className={`min-h-[160px] text-xs ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}
                    />
                    <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                      {buffNames.split("\n").map(s => s.trim()).filter(Boolean).length} tên • Mỗi tên = 1 lượt like ảo
                    </p>
                  </div>
                  <Button
                    disabled={!buffItemId || buffSubmitting || buffNames.split("\n").map(s => s.trim()).filter(Boolean).length === 0}
                    onClick={async () => {
                      const names = buffNames.split("\n").map(s => s.trim()).filter(Boolean);
                      if (!buffItemId || names.length === 0) return;
                      setBuffSubmitting(true);
                      try {
                        const rows = names.map(n => ({ item_id: buffItemId, fake_name: n, user_id: null as any }));
                        const { error } = await (supabase.from("polaroid_item_likes") as any).insert(rows);
                        if (error) throw error;
                        toast({ title: "Đã buff", description: `Đã thêm ${names.length} like ảo` });
                        setBuffNames("");
                        if (polaroidAnalysisPost) loadPolaroidAnalysis(polaroidAnalysisPost.id);
                      } catch (e: any) {
                        toast({ title: "Lỗi", description: e?.message || "Không thể buff like", variant: "destructive" });
                      } finally {
                        setBuffSubmitting(false);
                      }
                    }}
                    className="w-full text-xs rounded-xl bg-pink-500 hover:bg-pink-600 text-white"
                  >
                    {buffSubmitting ? <FancySpinner className="h-3.5 w-3.5 mr-1" /> : <Heart className="h-3.5 w-3.5 mr-1" />}
                    Buff Like
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Warn Post Author Dialog ───────────────── */}
      <Dialog open={!!warnPostDialog} onOpenChange={(open) => { if (!open) { setWarnPostDialog(null); setWarnMessage(""); } }}>
        <DialogContent className={`max-w-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-gray-200"}`}>
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <AlertTriangle className={`h-4 w-4 ${isDark ? "text-yellow-400" : "text-yellow-500"}`} />
              Cảnh báo người đăng
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Gửi cảnh báo đến <span className="font-semibold">{warnPostDialog?.profiles?.full_name || "người dùng"}</span> về bài viết này.
            </p>
            <Textarea value={warnMessage} onChange={(e) => setWarnMessage(e.target.value)} placeholder="Nhập nội dung cảnh báo..."
              className={`min-h-[80px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`} />
            <Button onClick={handleWarnPostAuthor} disabled={!warnMessage.trim() || postActionLoading === warnPostDialog?.id}
              className="w-full text-xs rounded-xl">
              {postActionLoading === warnPostDialog?.id ? <FancySpinner className="h-3.5 w-3.5 mr-1" /> : null}
              Gửi cảnh báo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Detail Dialog (Reports per Post, tabbed) ─────────── */}
      <Dialog open={!!detailGroup} onOpenChange={(open) => { if (!open) setDetailGroup(null); }}>
        <DialogContent className={`max-w-lg ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}>
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Flag className={`h-4 w-4 ${isDark ? "text-red-400" : "text-red-500"}`} />
              Chi tiết báo cáo ({detailGroup?.reports.length || 0})
            </DialogTitle>
          </DialogHeader>

          {detailGroup && (
            <ScrollArea className="max-h-[70vh]">
            <div className="space-y-3 pr-2">
              {/* Full post content */}
              <div className={`rounded-xl p-3.5 ${isDark ? "bg-white/[0.03] border border-white/[0.05]" : "bg-gray-50 border border-gray-100"}`}>
                {/* Author header */}
                <div className="flex items-center gap-2.5 mb-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={detailGroup.post?.profiles?.avatar_url || ""} />
                    <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                      {(detailGroup.post?.profiles?.full_name || "?")[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                      {detailGroup.post?.profiles?.full_name || "Người dùng"}
                    </p>
                    <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Tác giả bài viết</p>
                  </div>
                </div>

                {/* Text content */}
                {detailGroup.post?.content && (
                  <p className={`text-sm leading-relaxed whitespace-pre-wrap mb-3 ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                    {detailGroup.post.content}
                  </p>
                )}

                {/* Tagged users */}
                {detailGroup.post?.tagged_users && detailGroup.post.tagged_users.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {detailGroup.post.tagged_users.map(t => (
                      <span key={t.id} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${isDark ? "bg-blue-500/10 text-blue-300 border border-blue-500/20" : "bg-blue-50 text-blue-600 border border-blue-200"}`}>
                        @{t.full_name || "Người dùng"}
                      </span>
                    ))}
                  </div>
                )}

                {/* Media grid */}
                {(() => {
                  const mediaList = detailGroup.post?.media_urls?.length
                    ? detailGroup.post.media_urls
                    : detailGroup.post?.image_url
                      ? [detailGroup.post.image_url]
                      : [];
                  if (mediaList.length === 0) return null;
                  return (
                    <div className={`grid gap-1.5 ${mediaList.length === 1 ? "grid-cols-1" : mediaList.length === 2 ? "grid-cols-2" : "grid-cols-2"}`}>
                      {mediaList.map((url, idx) => {
                        const isVideo = /\.(mp4|mov|webm|avi)/i.test(url) || url.includes("video");
                        return (
                          <div key={idx} className={`relative rounded-lg overflow-hidden ${isDark ? "bg-black/30" : "bg-gray-100"} ${mediaList.length === 1 ? "max-h-[300px]" : mediaList.length === 3 && idx === 0 ? "row-span-2" : ""}`}>
                            {isVideo ? (
                              <video src={url} controls className="w-full h-full object-cover max-h-[300px]" preload="metadata" />
                            ) : (
                              <img src={url} alt="" className="w-full h-full object-cover max-h-[300px]" loading="lazy" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* No content fallback */}
                {!detailGroup.post?.content && !detailGroup.post?.media_urls?.length && !detailGroup.post?.image_url && (
                  <p className={`text-xs italic ${isDark ? "text-gray-500" : "text-gray-400"}`}>[Bài viết không có nội dung]</p>
                )}
              </div>

              {/* Reporter tabs */}
              <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
                {detailGroup.reports.map((r, idx) => {
                  const sc = statusConfig[r.status as keyof typeof statusConfig] || statusConfig.pending;
                  return (
                    <button key={r.id} onClick={() => setDetailTab(idx)}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                        detailTab === idx
                          ? isDark ? "bg-white/10 text-white" : "bg-pink-50 text-pink-700 ring-1 ring-pink-200"
                          : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                      }`}>
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={r.reporter?.avatar_url || ""} />
                        <AvatarFallback className={`text-[8px] ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-100 text-pink-500"}`}>
                          {(r.reporter?.full_name || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {r.reporter?.full_name?.split(" ").pop() || "Ẩn danh"}
                      <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
                    </button>
                  );
                })}
              </div>

              {/* Selected report detail */}
              {detailGroup.reports[detailTab] && (() => {
                const r = detailGroup.reports[detailTab];
                const sc = statusConfig[r.status as keyof typeof statusConfig] || statusConfig.pending;
                return (
                  <div className={`rounded-xl p-3 space-y-2.5 ${isDark ? "bg-white/[0.02] border border-white/[0.05]" : "bg-gray-50/50 border border-gray-100"}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={r.reporter?.avatar_url || ""} />
                          <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                            {(r.reporter?.full_name || "?")[0]?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>{r.reporter?.full_name || "Người dùng"}</p>
                          <p className={`text-[10px] ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                            {formatDistanceToNow(new Date(r.created_at), { addSuffix: true, locale: vi })}
                          </p>
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.bg}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
                        {sc.label}
                      </span>
                    </div>

                    {/* Reason */}
                    <div className={`flex items-start gap-2 px-2 py-1.5 rounded-lg ${isDark ? "bg-amber-500/5" : "bg-amber-50/70"}`}>
                      <AlertTriangle className={`h-3 w-3 mt-0.5 shrink-0 ${isDark ? "text-amber-400" : "text-amber-500"}`} />
                      <div>
                        <p className={`text-xs font-medium ${isDark ? "text-amber-200/80" : "text-amber-700"}`}>{r.reason}</p>
                        {r.details && <p className={`text-[11px] mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>{r.details}</p>}
                      </div>
                    </div>

                  </div>
                );
              })()}

              {/* Action button: Xử lý */}
              {detailGroup.hasPending && (
                <Button size="sm" onClick={() => openActionDialog(detailGroup)}
                  className={`w-full h-9 text-xs font-medium gap-1.5 rounded-xl ${isDark ? "bg-pink-500/15 text-pink-300 hover:bg-pink-500/25 border border-pink-500/20" : "bg-pink-50 text-pink-600 hover:bg-pink-100 border border-pink-200"}`}
                  variant="ghost">
                  <Gavel className="h-3.5 w-3.5" /> Xử lý
                </Button>
              )}
            </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Action Dialog (Tabbed: Dismiss / Delete) ─────── */}
      <Dialog open={actionDialogOpen} onOpenChange={(open) => { if (!open) { setActionDialogOpen(false); setActionDialogGroup(null); } }}>
        <DialogContent className={`max-w-md ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}>
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Gavel className={`h-4 w-4 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              Xử lý báo cáo
            </DialogTitle>
          </DialogHeader>

          {actionDialogGroup && (
            <Tabs value={actionTab} onValueChange={(v) => setActionTab(v as "dismiss" | "advanced")} className="w-full">
              <TabsList className={`w-full grid grid-cols-2 rounded-xl h-9 ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`}>
                <TabsTrigger value="dismiss" className={`text-[11px] font-medium gap-1.5 rounded-lg data-[state=active]:shadow-sm ${isDark ? "data-[state=active]:bg-white/10 data-[state=active]:text-white" : ""}`}>
                  <Eye className="h-3 w-3" /> Bỏ qua báo cáo
                </TabsTrigger>
                <TabsTrigger value="advanced" className={`text-[11px] font-medium gap-1.5 rounded-lg data-[state=active]:shadow-sm ${isDark ? "data-[state=active]:bg-white/10 data-[state=active]:text-white" : ""}`}>
                  <ShieldAlert className="h-3 w-3" /> Xử lý nâng cao
                </TabsTrigger>
              </TabsList>

              {/* ── Tab: Dismiss individual report ─── */}
              <TabsContent value="dismiss" className="space-y-3 mt-3">
                <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  Chọn báo cáo cần bỏ qua. Người báo cáo sẽ nhận thông báo kèm lý do.
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {actionDialogGroup.reports.filter(r => r.status === "pending").map(r => (
                    <button key={r.id} onClick={() => setDismissingReport(r)}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                        dismissingReport?.id === r.id
                          ? isDark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-pink-50 text-pink-700 ring-1 ring-pink-200"
                          : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                      }`}>
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={r.reporter?.avatar_url || ""} />
                        <AvatarFallback className={`text-[8px] ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-100 text-pink-500"}`}>
                          {(r.reporter?.full_name || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {r.reporter?.full_name?.split(" ").pop() || "Ẩn danh"}
                    </button>
                  ))}
                </div>
                {dismissingReport && (
                  <div className={`rounded-lg p-2.5 ${isDark ? "bg-amber-500/5 border border-amber-500/10" : "bg-amber-50/70 border border-amber-100"}`}>
                    <p className={`text-[11px] font-medium ${isDark ? "text-amber-300" : "text-amber-700"}`}>Lý do: {dismissingReport.reason}</p>
                    {dismissingReport.details && <p className={`text-[10px] mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>{dismissingReport.details}</p>}
                  </div>
                )}
                <Textarea value={dismissReason} onChange={(e) => setDismissReason(e.target.value)} placeholder="Nhập lý do bỏ qua..."
                  className={`min-h-[70px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`} />
                <Button onClick={handleConfirmDismiss} disabled={!dismissingReport || !dismissReason.trim()} className="w-full text-xs rounded-xl">
                  Xác nhận bỏ qua
                </Button>
              </TabsContent>

              {/* ── Tab: Advanced actions ─── */}
              <TabsContent value="advanced" className="space-y-3 mt-3">
                <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  Chọn các hành động cần thực hiện. Có thể chọn nhiều hành động cùng lúc.
                </p>

                {/* Action checkboxes */}
                <div className="space-y-2">
                  {([
                    { key: "deletePost" as const, icon: Trash2, label: "Xoá bài viết", desc: "Xoá vĩnh viễn bài viết này", color: isDark ? "text-red-400" : "text-red-500" },
                    { key: "warnUser" as const, icon: AlertTriangle, label: "Cảnh báo người dùng", desc: "Gửi cảnh báo đến tác giả bài viết", color: isDark ? "text-amber-400" : "text-amber-500" },
                    { key: "banUser" as const, icon: Ban, label: "Cấm tài khoản", desc: "Cấm tác giả khỏi MiraiSpace", color: isDark ? "text-red-400" : "text-red-600" },
                  ] as const).map(action => (
                    <label key={action.key}
                      className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${
                        advancedActions[action.key]
                          ? isDark ? "bg-white/[0.06] border border-white/10" : "bg-pink-50/80 border border-pink-200"
                          : isDark ? "bg-white/[0.02] border border-white/[0.04] hover:bg-white/[0.04]" : "bg-gray-50/50 border border-gray-100 hover:bg-gray-50"
                      }`}>
                      <Checkbox
                        checked={advancedActions[action.key]}
                        onCheckedChange={(checked) => setAdvancedActions(prev => ({ ...prev, [action.key]: !!checked }))}
                        className={isDark ? "border-gray-600 data-[state=checked]:bg-pink-500 data-[state=checked]:border-pink-500" : ""}
                      />
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${isDark ? "bg-white/5" : "bg-white"}`}>
                        <action.icon className={`h-4 w-4 ${action.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>{action.label}</p>
                        <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>{action.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>

                {/* Ban duration picker */}
                {advancedActions.banUser && (
                  <div className="space-y-2">
                    <p className={`text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"}`}>Thời gian cấm:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        { label: "1 ngày", value: 1 },
                        { label: "3 ngày", value: 3 },
                        { label: "7 ngày", value: 7 },
                        { label: "14 ngày", value: 14 },
                        { label: "30 ngày", value: 30 },
                        { label: "Vĩnh viễn", value: null },
                      ] as { label: string; value: number | null }[]).map(opt => (
                        <button key={opt.label} onClick={() => setBanDuration(opt.value)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                            banDuration === opt.value
                              ? isDark
                                ? opt.value === null ? "bg-red-500/20 text-red-300 ring-1 ring-red-500/30" : "bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/30"
                                : opt.value === null ? "bg-red-50 text-red-600 ring-1 ring-red-200" : "bg-pink-50 text-pink-600 ring-1 ring-pink-200"
                              : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5 border border-white/[0.06]" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50 border border-gray-200"
                          }`}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {banDuration === null && (
                      <div className={`flex items-start gap-2 px-3 py-2 rounded-lg ${isDark ? "bg-red-500/10 border border-red-500/15" : "bg-red-50 border border-red-200"}`}>
                        <Ban className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${isDark ? "text-red-400" : "text-red-500"}`} />
                        <p className={`text-[11px] ${isDark ? "text-red-300" : "text-red-600"}`}>
                          Người dùng sẽ bị cấm vĩnh viễn khỏi MiraiSpace.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <Textarea value={advancedReason} onChange={(e) => setAdvancedReason(e.target.value)} placeholder="Nhập lý do xử lý..."
                  className={`min-h-[70px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`} />
                <Button
                  variant={advancedActions.deletePost || advancedActions.banUser ? "destructive" : "default"}
                  onClick={handleConfirmAdvanced}
                  disabled={!advancedReason.trim() || (!advancedActions.deletePost && !advancedActions.warnUser && !advancedActions.banUser)}
                  className="w-full text-xs rounded-xl">
                  Xác nhận xử lý
                </Button>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* ── User Action Dialog ──────────────────────── */}
      <Dialog open={!!userActionDialog && !!userActionType} onOpenChange={(open) => { if (!open) { setUserActionDialog(null); setUserActionType(null); } }}>
        <DialogContent className={`max-w-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-gray-200"}`}>
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              {userActionType === "warn" && <><AlertTriangle className={`h-4 w-4 ${isDark ? "text-yellow-400" : "text-yellow-500"}`} /> Cảnh báo người dùng</>}
              {userActionType === "post_ban" && <><PenOff className={`h-4 w-4 ${isDark ? "text-orange-400" : "text-orange-500"}`} /> Cấm đăng bài</>}
              {userActionType === "ban" && <><Ban className={`h-4 w-4 ${isDark ? "text-red-400" : "text-red-500"}`} /> Cấm tài khoản</>}
            </DialogTitle>
          </DialogHeader>
          {userActionDialog && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={userActionDialog.avatar_url || ""} />
                  <AvatarFallback className={`text-[10px] font-semibold ${isDark ? "bg-pink-500/20 text-pink-300" : "bg-pink-50 text-pink-500"}`}>
                    {(userActionDialog.full_name || "?")[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className={`text-xs font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>{userActionDialog.full_name || userActionDialog.email}</p>
                  <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>{userActionDialog.email}</p>
                </div>
              </div>

              {/* Duration picker for post_ban and ban */}
              {(userActionType === "post_ban" || userActionType === "ban") && (
                <div className="space-y-2">
                  <p className={`text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"}`}>Thời gian:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { label: "1 ngày", value: 1 },
                      { label: "3 ngày", value: 3 },
                      { label: "7 ngày", value: 7 },
                      { label: "14 ngày", value: 14 },
                      { label: "30 ngày", value: 30 },
                      { label: "Vĩnh viễn", value: null },
                    ] as { label: string; value: number | null }[]).map(opt => (
                      <button key={opt.label} onClick={() => setUserBanDuration(opt.value)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                          userBanDuration === opt.value
                            ? isDark
                              ? opt.value === null ? "bg-red-500/20 text-red-300 ring-1 ring-red-500/30" : "bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/30"
                              : opt.value === null ? "bg-red-50 text-red-600 ring-1 ring-red-200" : "bg-pink-50 text-pink-600 ring-1 ring-pink-200"
                            : isDark ? "text-gray-500 hover:text-gray-300 hover:bg-white/5 border border-white/[0.06]" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50 border border-gray-200"
                        }`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {userBanDuration === null && (
                    <div className={`flex items-start gap-2 px-3 py-2 rounded-lg ${isDark ? "bg-red-500/10 border border-red-500/15" : "bg-red-50 border border-red-200"}`}>
                      <Ban className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${isDark ? "text-red-400" : "text-red-500"}`} />
                      <p className={`text-[11px] ${isDark ? "text-red-300" : "text-red-600"}`}>
                        {userActionType === "ban" ? "Người dùng sẽ bị cấm vĩnh viễn khỏi MiraiSpace." : "Người dùng sẽ bị cấm đăng bài vĩnh viễn."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <Textarea value={userActionReason} onChange={(e) => setUserActionReason(e.target.value)}
                placeholder={userActionType === "warn" ? "Nhập nội dung cảnh báo..." : "Nhập lý do..."}
                className={`min-h-[80px] rounded-xl text-sm ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`} />
              <Button
                variant={userActionType === "ban" ? "destructive" : "default"}
                onClick={() => {
                  if (userActionType === "warn") handleUserWarn();
                  else if (userActionType === "post_ban") handleUserPostBan();
                  else if (userActionType === "ban") handleUserBan();
                }}
                disabled={userActionLoading || !userActionReason.trim()}
                className="w-full text-xs rounded-xl">
                {userActionLoading ? <FancySpinner className="h-3.5 w-3.5 mr-1" /> : null}
                {userActionType === "warn" ? "Gửi cảnh báo" : userActionType === "post_ban" ? "Xác nhận cấm đăng bài" : "Xác nhận cấm tài khoản"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SpaceModDashboard;
