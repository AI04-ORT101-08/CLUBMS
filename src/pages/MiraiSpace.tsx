import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Heart, MessageCircle, Send, Image as ImageIcon, X, Trash2, Sun, Moon, LogIn, Reply, Search, MessageSquare, Bell, User, LogOut, UserPlus, UserCheck, Clock, Home, ArrowRightLeft, Settings, Camera, Pencil, Check, Video, Film, Flag, BarChart3, MoreHorizontal, Repeat2, Share2, Link2, Copy, Ticket, ShoppingCart, EyeOff, Eye, Calendar, Music, BookOpen, Bot, Stamp, Pin, PinOff } from "lucide-react";
import { Languages, Gamepad2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import hoyoverseLogo from "@/assets/hoyoverse-logo.png";
import SpaceModDashboard from "@/components/SpaceModDashboard";
import SpaceEventTab from "@/components/SpaceEventTab";
import SpaceHoyoverseTab from "@/components/SpaceHoyoverseTab";
import SpaceF1Tab from "@/components/SpaceF1Tab";
import SpaceMangaTab from "@/components/SpaceMangaTab";
import SpaceWutheringWavesTab from "@/components/SpaceWutheringWavesTab";
import f1Logo from "@/assets/f1-logo.png";
import wuwaLogo from "@/assets/wuthering-waves-logo.png";
import umaLogo from "@/assets/uma-musume-logo.png";
import { processMediaFile, getMediaType } from "@/lib/mediaCompression";
import AvatarWithFrame from "@/components/AvatarWithFrame";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FriendSearchDialog from "@/components/FriendSearchDialog";
import CreatePostDialog from "@/components/CreatePostDialog";
import SpaceChatDialog, { ChatFriend } from "@/components/SpaceChatDialog";
import FacebookMediaGrid from "@/components/FacebookMediaGrid";
import PolaroidPostDisplay from "@/components/PolaroidPostDisplay";
import LinkPreviewCard from "@/components/LinkPreviewCard";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SuggestTagDialog from "@/components/SuggestTagDialog";
import MusicPlayer from "@/components/MusicPlayer";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDistanceToNow } from "date-fns";
import { vi, enUS, ja } from "date-fns/locale";
import { getTagByValue } from "@/lib/postTags";
import { usePostTags } from "@/hooks/usePostTags";
import { t } from "@/lib/i18n";

import { FancySpinner } from "@/components/FancySpinner";
interface Post {
  id: string;
  user_id: string;
  content: string | null;
  image_url: string | null;
  media_urls: string[] | null;
  tags?: string[] | null;
  is_ai_content?: boolean;
  is_sensitive?: boolean;
  is_polaroid?: boolean;
  is_pinned?: boolean;
  pinned_at?: string | null;
  created_at: string;
  profiles?: {
    full_name: string | null;
    avatar_url: string | null;
    email: string;
    avatar_frame?: string | null;
  } | null;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_member: boolean;
  is_moderator: boolean;
  tagged_users?: { id: string; full_name: string | null }[];
  // Repost fields
  repost_of?: Post | null;
  repost_caption?: string | null;
  repost_user_id?: string | null;
  reposts_count?: number;
  is_repost?: boolean;
  repost_polaroid_item_id?: string | null;
}

interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id: string | null;
  is_deleted: boolean;
  is_edited: boolean;
  profiles?: { full_name: string | null; avatar_url: string | null } | null;
  likes_count: number;
  is_liked: boolean;
  is_member: boolean;
  replies?: Comment[];
}

const MiraiSpace = () => {
  const { user, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const { language: systemLang, setLanguage } = useLanguage();
  const T = (key: string) => t(key, systemLang);
  const dateLocale = systemLang === "en" ? enUS : systemLang === "ja" ? ja : vi;
  const { tags: POST_TAGS } = usePostTags();
  const [posts, setPosts] = useState<Post[]>([]);
  const [expandedPosts, setExpandedPosts] = useState<Set<string>>(new Set());
  const [translatedPosts, setTranslatedPosts] = useState<Record<string, string>>({});
  const [translatingPosts, setTranslatingPosts] = useState<Set<string>>(new Set());
  const [showTranslation, setShowTranslation] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const POSTS_PER_PAGE = 5;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [newContent, setNewContent] = useState("");
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<{ url: string; type: "image" | "video" }[]>([]);
  const [posting, setPosting] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState<number | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentLoading, setCommentLoading] = useState<Record<string, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<{ commentId: string; name: string } | null>(null);
  const [editingComment, setEditingComment] = useState<{ id: string; content: string } | null>(null);
  const [reportingCommentId, setReportingCommentId] = useState<string | null>(null);
  const [commentReportReason, setCommentReportReason] = useState("");
  const [userProfile, setUserProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [friendSearchOpen, setFriendSearchOpen] = useState(false);
  const [openChats, setOpenChats] = useState<{ friend: ChatFriend; minimized: boolean }[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [msgDropdownOpen, setMsgDropdownOpen] = useState(false);
  const [msgFriends, setMsgFriends] = useState<ChatFriend[]>([]);
  const [msgFriendsLoading, setMsgFriendsLoading] = useState(false);
  const [msgFriendsEnrichedCount, setMsgFriendsEnrichedCount] = useState(0);
  const [msgFriendsEnriching, setMsgFriendsEnriching] = useState(false);
  const [msgVisibleCount, setMsgVisibleCount] = useState(10);
  const [isClubMember, setIsClubMember] = useState(false);
  const [isCurrentUserMod, setIsCurrentUserMod] = useState(false);
  const [modUserIds, setModUserIds] = useState<Set<string>>(new Set());
  const [superadminIds, setSuperadminIds] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showProfile, setShowProfile] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [profilePosts, setProfilePosts] = useState<Post[]>([]);
  const [viewProfileUser, setViewProfileUser] = useState<{
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    email: string;
    is_member: boolean;
  } | null>(null);
  const [viewProfileFriendship, setViewProfileFriendship] = useState<{ status: string; direction: string } | null>(
    null,
  );
  const [spaceTheme, setSpaceTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("space-theme") as "light" | "dark") || "light";
  });
  const [showSettings, setShowSettings] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  type LikerInfo = { id: string; full_name: string; avatar_url: string | null };
  const [postLikers, setPostLikers] = useState<Record<string, LikerInfo[]>>({});
  const [likersDialogPostId, setLikersDialogPostId] = useState<string | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());
  const [suggestedFriends, setSuggestedFriends] = useState<
    { id: string; full_name: string | null; avatar_url: string | null; mutualNames: string[]; sending?: boolean }[]
  >([]);
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [activeView, setActiveView] = useState<"feed" | "dashboard" | "hoyoverse" | "f1" | "manga" | "wuwa" | "event">("feed");
  const [mobileTab, setMobileTab] = useState<
    "home" | "search" | "friends" | "notifications" | "menu" | "event" | "hoyoverse" | "f1" | "manga" | "wuwa"
  >("home");
  const [isEventActive, setIsEventActive] = useState(false);
  const [friendsList, setFriendsList] = useState<
    {
      id: string;
      full_name: string | null;
      avatar_url: string | null;
      email: string;
      is_member: boolean;
      friendship_id: string;
    }[]
  >([]);
  const [friendRequests, setFriendRequests] = useState<
    {
      id: string;
      full_name: string | null;
      avatar_url: string | null;
      email: string;
      is_member: boolean;
      friendship_id: string;
      requester_id: string;
    }[]
  >([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsSubTab, setFriendsSubTab] = useState<"list" | "requests">("list");
  const [friendActionLoading, setFriendActionLoading] = useState<string | null>(null);
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [repostDialogOpen, setRepostDialogOpen] = useState(false);
  const [repostingPost, setRepostingPost] = useState<Post | null>(null);
  const [repostCaption, setRepostCaption] = useState("");
  const [submittingRepost, setSubmittingRepost] = useState(false);
  const [repostPolaroidItemId, setRepostPolaroidItemId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editTags, setEditTags] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [banInfo, setBanInfo] = useState<{ banned: boolean; bannedUntil: string | null } | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [revealedSensitive, setRevealedSensitive] = useState<Set<string>>(new Set());
  const [showSuggestTag, setShowSuggestTag] = useState(false);
  const [musicPlayerVisible, setMusicPlayerVisible] = useState(() => {
    return localStorage.getItem("music_player_visible") === "true";
  });
  const [userVouchers, setUserVouchers] = useState<any[]>([]);
  
  // Page visibility and reload logic
  const [lastActiveTime, setLastActiveTime] = useState(Date.now());
  const [isPageVisible, setIsPageVisible] = useState(true);

  // Handle page visibility changes - soft refresh instead of full reload
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsPageVisible(false);
        setLastActiveTime(Date.now());
      } else {
        setIsPageVisible(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Persist music player visibility
  useEffect(() => {
    localStorage.setItem("music_player_visible", String(musicPlayerVisible));
  }, [musicPlayerVisible]);
  const handleReportPost = async () => {
    if (!reportingPostId || !reportReason || !user) return;
    setSubmittingReport(true);
    const { error } = await supabase.from("space_reports" as any).insert({
      post_id: reportingPostId,
      reporter_id: user.id,
      reason: reportReason,
      details: reportDetails || null,
    });
    setSubmittingReport(false);
    if (error) {
      toast({ title: "Lỗi khi gửi báo cáo", variant: "destructive" });
    } else {
      toast({ title: "Đã gửi báo cáo thành công" });
    }
    setReportingPostId(null);
    setReportReason("");
    setReportDetails("");
  };

  const fetchPostLikers = useCallback(
    async (postId: string) => {
      if (postLikers[postId]) return;
      const target = posts.find((p) => p.id === postId);
      const idCol = target?.is_repost ? "repost_id" : "post_id";
      const { data } = await (supabase.from("space_likes") as any)
        .select("user_id")
        .eq(idCol, postId)
        .order("created_at", { ascending: false });
      if (!data || data.length === 0) {
        setPostLikers((prev) => ({ ...prev, [postId]: [] }));
        return;
      }
      const userIds = (data as any[]).map((d: any) => d.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);
      const list: LikerInfo[] = userIds.map((uid) => {
        const p = profiles?.find((pr) => pr.id === uid);
        return { id: uid, full_name: p?.full_name || "Người dùng", avatar_url: p?.avatar_url ?? null };
      });
      setPostLikers((prev) => ({ ...prev, [postId]: list }));
    },
    [postLikers, posts],
  );

  const getLikersText = (postId: string): string | null => {
    const list = postLikers[postId];
    if (!list || list.length === 0) return null;
    const names = list.map((l) => l.full_name);
    if (names.length <= 2) return names.join(" và ");
    return `${names[0]}, ${names[1]} và ${names.length - 2} người khác`;
  };

  const toggleExpandedReplies = (commentId: string) => {
    setExpandedReplies((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const MAX_VISIBLE_REPLIES = 2;

  const renderComment = (c: Comment, depth: number): React.ReactNode => {
    const avatarSize = depth === 0 ? "h-7 w-7" : "h-6 w-6";
    const fontSize = depth === 0 ? "text-xs" : "text-[11px]";
    const contentSize = depth === 0 ? "text-sm" : "text-xs";
    const bgClass =
      depth === 0 ? (isDark ? "bg-muted" : "bg-pink-50/80") : isDark ? "bg-muted" : "bg-pink-50/50";
    const replies = c.replies || [];
    const isExpanded = expandedReplies.has(c.id);
    const visibleReplies = isExpanded ? replies : replies.slice(0, MAX_VISIBLE_REPLIES);
    const hiddenCount = replies.length - MAX_VISIBLE_REPLIES;
    const isOwner = user?.id === c.user_id;
    const isEditing = editingComment?.id === c.id;

    // Deleted comment placeholder
    if (c.is_deleted) {
      return (
        <div key={c.id}>
          <div className="flex gap-2">
            <div className={`${avatarSize} shrink-0 rounded-full ${isDark ? "bg-muted" : "bg-muted"}`} />
            <div className="flex-1 min-w-0">
              <div className={`rounded-lg px-3 py-1.5 ${isDark ? "bg-muted" : "bg-muted"}`}>
                <p className={`${contentSize} italic ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                  Phản hồi này đã bị xóa.
                </p>
              </div>
              {replies.length > 0 && (
                <div
                  className={`mt-1.5 space-y-1.5 ${depth < 4 ? "pl-2 border-l-2" : "pl-1 border-l"} ${isDark ? "border-border" : "border-border"}`}
                >
                  {visibleReplies.map((r) => renderComment(r, depth + 1))}
                  {hiddenCount > 0 && !isExpanded && (
                    <button
                      onClick={() => toggleExpandedReplies(c.id)}
                      className={`text-xs font-medium pl-2 ${isDark ? "text-primary-light hover:text-primary-light" : "text-primary-light hover:text-primary-light"}`}
                    >
                      Xem thêm {hiddenCount} trả lời...
                    </button>
                  )}
                  {isExpanded && hiddenCount > 0 && (
                    <button
                      onClick={() => toggleExpandedReplies(c.id)}
                      className={`text-xs font-medium pl-2 ${isDark ? "text-primary-light hover:text-primary-light" : "text-primary-light hover:text-primary-light"}`}
                    >
                      Thu gọn
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div key={c.id}>
        <div className="flex gap-2">
          <Avatar className={`${avatarSize} shrink-0`}>
            <AvatarImage src={c.profiles?.avatar_url || ""} />
            <AvatarFallback
              className={`text-xs ${isDark ? "bg-muted text-muted-foreground" : "bg-pink-50 text-primary-light"}`}
            >
              {(c.profiles?.full_name || "?")[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className={`rounded-lg px-3 py-1.5 ${bgClass} group relative`}>
              <div className="flex items-center justify-between">
                <p className={`${fontSize} font-semibold flex items-center gap-1 ${isDark ? "" : "text-foreground"}`}>
                  {c.profiles?.full_name || "Người dùng"}
                  {c.is_member && (
                    <span
                      className={`inline-flex px-1 py-0.5 rounded text-[8px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                    >
                      MiraiJC
                    </span>
                  )}
                  {c.is_edited && (
                    <span className={`text-[11px] font-normal ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      (đã chỉnh sửa)
                    </span>
                  )}
                </p>
                {/* Action menu */}
                {user && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className={`opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded ${isDark ? "hover:bg-muted" : "hover:bg-muted"}`}
                      >
                        <MoreHorizontal className={`h-3.5 w-3.5 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className={`min-w-[140px] ${isDark ? "bg-card border-border" : ""}`}
                    >
                      {isOwner && (
                        <DropdownMenuItem
                          onClick={() => setEditingComment({ id: c.id, content: c.content })}
                          className={`text-xs ${isDark ? "text-muted-foreground focus:bg-muted" : ""}`}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-2" /> Chỉnh sửa
                        </DropdownMenuItem>
                      )}
                      {(isOwner || isAdmin || isCurrentUserMod) && (
                        <DropdownMenuItem
                          onClick={() => handleDeleteComment(c.id, c.post_id)}
                          className={`text-xs text-red-500 focus:text-red-500 ${isDark ? "focus:bg-muted" : ""}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-2" /> Xóa
                        </DropdownMenuItem>
                      )}
                      {!isOwner && (
                        <DropdownMenuItem
                          onClick={() => {
                            setReportingCommentId(c.id);
                            setCommentReportReason("");
                          }}
                          className={`text-xs ${isDark ? "text-muted-foreground focus:bg-muted" : ""}`}
                        >
                          <Flag className="h-3.5 w-3.5 mr-2" /> Báo cáo
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              {isEditing ? (
                <div className="mt-1 space-y-1.5">
                  <Textarea
                    value={editingComment.content}
                    onChange={(e) => setEditingComment({ ...editingComment, content: e.target.value })}
                    className={`text-xs min-h-[40px] resize-none ${isDark ? "bg-muted border-border text-foreground" : "bg-card border-border text-foreground"}`}
                    rows={2}
                  />
                  <div className="flex gap-1.5 justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingComment(null)}
                      className="h-6 text-xs px-2"
                    >
                      Hủy
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleEditComment(c.id, editingComment.content, c.post_id)}
                      disabled={!editingComment.content.trim()}
                      className={`h-6 text-xs px-2 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
                    >
                      Lưu
                    </Button>
                  </div>
                </div>
              ) : (
                <p className={`${contentSize} ${isDark ? "" : "text-foreground"}`}>{c.content}</p>
              )}
            </div>
            <div className="flex items-center gap-3 mt-0.5 px-1">
              <button
                onClick={() => handleCommentLike(c.id, c.is_liked, commentPostId)}
                className={`text-xs font-medium ${c.is_liked ? "text-primary-light" : isDark ? "text-muted-foreground hover:text-primary-light" : "text-muted-foreground hover:text-primary-light"}`}
              >
                Thích{c.likes_count > 0 ? ` (${c.likes_count})` : ""}
              </button>
              <button
                onClick={() => setReplyingTo({ commentId: c.id, name: c.profiles?.full_name || "Người dùng" })}
                className={`text-xs font-medium ${isDark ? "text-muted-foreground hover:text-muted-foreground" : "text-muted-foreground hover:text-muted-foreground"}`}
              >
                Trả lời
              </button>
              <span className={`text-[11px] ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                {formatDistanceToNow(new Date(c.created_at), { addSuffix: true, locale: dateLocale })}
              </span>
            </div>

            {replies.length > 0 && (
              <div
                className={`mt-1.5 space-y-1.5 ${depth < 4 ? "pl-2 border-l-2" : "pl-1 border-l"} ${isDark ? "border-border" : "border-border"}`}
              >
                {visibleReplies.map((r) => renderComment(r, depth + 1))}
                {hiddenCount > 0 && !isExpanded && (
                  <button
                    onClick={() => toggleExpandedReplies(c.id)}
                    className={`text-xs font-medium pl-2 ${isDark ? "text-primary-light hover:text-primary-light" : "text-primary-light hover:text-primary-light"}`}
                  >
                    Xem thêm {hiddenCount} trả lời...
                  </button>
                )}
                {isExpanded && hiddenCount > 0 && (
                  <button
                    onClick={() => toggleExpandedReplies(c.id)}
                    className={`text-xs font-medium pl-2 ${isDark ? "text-primary-light hover:text-primary-light" : "text-primary-light hover:text-primary-light"}`}
                  >
                    Thu gọn
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const toggleSpaceTheme = () => {
    setSpaceTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("space-theme", next);
      return next;
    });
  };

  const isDark = spaceTheme === "dark";

  // Check if current user is a club member (non-external role)
  // Also assign external role + voucher for new users (e.g. Google OAuth) who have no role yet
  useEffect(() => {
    if (!user) {
      setIsClubMember(false);
      setIsCurrentUserMod(false);
      return;
    }

    const checkAndAssignRole = async () => {
      // Check for any role
      const { data: allRoles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);

      if (!allRoles || allRoles.length === 0) {
        // New user with no role - assign external role
        await supabase.from("user_roles").insert({ user_id: user.id, role: "external" as any });
        setIsClubMember(false);

        // Grant voucher for early registration event
        try {
          const { data: eventSettings } = await supabase
            .from("system_settings")
            .select("value")
            .eq("key", "space_events")
            .single();
          if (eventSettings) {
            const events = (eventSettings.value as any)?.events || [];
            const earlyEvent = events.find((e: any) => e.id === "dang-ky-nhanh-tay" && e.is_active);
            if (earlyEvent) {
              // Check if user already has a voucher for this event
              const { data: existingVoucher } = await supabase
                .from("space_vouchers" as any)
                .select("id")
                .eq("user_id", user.id)
                .eq("event_id", "dang-ky-nhanh-tay")
                .maybeSingle();
              if (!existingVoucher) {
                const voucherCode = `EARLY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
                await supabase.from("space_vouchers" as any).insert({
                  user_id: user.id,
                  code: voucherCode,
                  discount_amount: 10000,
                  event_id: "dang-ky-nhanh-tay",
                });
                toast({
                  title: T("voucher.received"),
                  description: T("voucher.receivedDesc"),
                });
              }
            }
          }
        } catch {
          /* silently fail */
        }
      } else {
        // Check if has non-external role (club member)
        const hasClubRole = allRoles.some((r) => (r.role as string) !== "external");
        setIsClubMember(hasClubRole);
      }
    };

    checkAndAssignRole();

    // Check if current user is moderator or superadmin
    supabase
      .from("space_moderators")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setIsCurrentUserMod(true);
        else {
          supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .eq("role", "superadmin" as any)
            .maybeSingle()
            .then(({ data: sa }) => setIsCurrentUserMod(!!sa));
        }
      });
  }, [user]);

  // Check if current user is banned
  useEffect(() => {
    if (!user) {
      setBanInfo(null);
      return;
    }
    const checkBan = async () => {
      const { data } = await supabase
        .from("space_banned_users" as any)
        .select("banned_until")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const bannedUntil = (data as any).banned_until;
        if (bannedUntil && new Date(bannedUntil) < new Date()) {
          await supabase
            .from("space_banned_users" as any)
            .delete()
            .eq("user_id", user.id);
          setBanInfo(null);
        } else {
          setBanInfo({ banned: true, bannedUntil: bannedUntil || null });
        }
      } else {
        setBanInfo(null);
      }
    };
    checkBan();
  }, [user]);

  // Fetch moderators and superadmins list for badge display
  useEffect(() => {
    const fetchMods = async () => {
      const [modsRes, superRes] = await Promise.all([
        supabase.from("space_moderators").select("user_id"),
        supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "superadmin" as any),
      ]);
      setModUserIds(new Set((modsRes.data || []).map((m: any) => m.user_id)));
      setSuperadminIds(new Set((superRes.data || []).map((s: any) => s.user_id)));
    };
    fetchMods();
  }, []);

  // Fetch friends list and friend requests
  const fetchFriendsData = useCallback(async () => {
    if (!user) return;
    setFriendsLoading(true);
    try {
      // Fetch accepted friendships
      const { data: friendships } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      if (!friendships) {
        setFriendsLoading(false);
        return;
      }

      const accepted = friendships.filter((f) => f.status === "accepted");
      const pending = friendships.filter((f) => f.status === "pending" && f.addressee_id === user.id);

      const friendIds = accepted.map((f) => (f.requester_id === user.id ? f.addressee_id : f.requester_id));
      const requestIds = pending.map((f) => f.requester_id);
      const allIds = [...new Set([...friendIds, ...requestIds])];

      if (allIds.length > 0) {
        const [profilesRes, rolesRes] = await Promise.all([
          supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", allIds),
          supabase
            .from("user_roles")
            .select("user_id, role")
            .in("user_id", allIds)
            .neq("role", "external" as any),
        ]);
        const profiles = profilesRes.data || [];
        const memberIds = new Set((rolesRes.data || []).map((r) => r.user_id));

        setFriendsList(
          accepted.map((f) => {
            const fId = f.requester_id === user.id ? f.addressee_id : f.requester_id;
            const p = profiles.find((pr) => pr.id === fId);
            return {
              id: fId,
              full_name: p?.full_name || null,
              avatar_url: p?.avatar_url || null,
              email: p?.email || "",
              is_member: memberIds.has(fId),
              friendship_id: f.id,
            };
          }),
        );

        setFriendRequests(
          pending.map((f) => {
            const p = profiles.find((pr) => pr.id === f.requester_id);
            return {
              id: f.requester_id,
              full_name: p?.full_name || null,
              avatar_url: p?.avatar_url || null,
              email: p?.email || "",
              is_member: memberIds.has(f.requester_id),
              friendship_id: f.id,
              requester_id: f.requester_id,
            };
          }),
        );
      } else {
        setFriendsList([]);
        setFriendRequests([]);
      }
    } catch (err) {
      console.error(err);
    }
    setFriendsLoading(false);
  }, [user]);

  useEffect(() => {
    fetchFriendsData();
  }, [fetchFriendsData]);

  const handleAcceptRequest = async (friendshipId: string, requesterId: string) => {
    setFriendActionLoading(requesterId);
    try {
      const { error } = await supabase.from("friendships").update({ status: "accepted" }).eq("id", friendshipId);
      if (error) throw error;
      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user!.id).single();
      await supabase.from("space_notifications").insert({
        title: T("notifContent.friendAcceptedTitle"),
        content: `${profile?.full_name || T("notifContent.someone")} ${T("notifContent.friendAccepted")}`,
        user_id: requesterId,
        actor_id: user!.id,
        type: "friend_accepted",
      });
      toast({ title: T("friends.accepted") });
      fetchFriendsData();
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setFriendActionLoading(null);
  };

  const handleDeclineRequest = async (friendshipId: string, requesterId: string) => {
    setFriendActionLoading(requesterId);
    try {
      const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
      if (error) throw error;
      toast({ title: T("friends.declined") });
      fetchFriendsData();
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setFriendActionLoading(null);
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    setFriendActionLoading(friendshipId);
    try {
      const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
      if (error) throw error;
      toast({ title: T("friends.removed") });
      fetchFriendsData();
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setFriendActionLoading(null);
  };

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("space_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) {
      setNotifications(data);
      setUnreadCount(data.filter((n: any) => !n.is_read).length);
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Realtime subscription for notifications
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`space-notif-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "space_notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotif = payload.new as any;
          setNotifications((prev) => [newNotif, ...prev].slice(0, 20));
          setUnreadCount((prev) => prev + 1);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Fetch unread messages count + realtime
  useEffect(() => {
    if (!user) return;
    const fetchUnread = async () => {
      const { count } = await supabase
        .from("space_messages")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", user.id)
        .eq("is_read", false);
      setUnreadMessages(count || 0);
    };
    fetchUnread();

    const channel = supabase
      .channel(`space-msg-unread-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "space_messages",
          filter: `receiver_id=eq.${user.id}`,
        },
        () => {
          setUnreadMessages((prev) => prev + 1);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "space_messages",
          filter: `receiver_id=eq.${user.id}`,
        },
        (payload) => {
          if ((payload.new as any).is_read) {
            setUnreadMessages((prev) => Math.max(0, prev - 1));
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Enrich a slice of friends with last message + unread count
  const enrichFriendsSlice = useCallback(
    async (friends: ChatFriend[], from: number, to: number): Promise<ChatFriend[]> => {
      if (!user) return friends;
      const slice = friends.slice(from, to);
      const enrichedSlice = await Promise.all(
        slice.map(async (p) => {
          const { data: lastMsg } = await supabase
            .from("space_messages")
            .select("content, created_at")
            .or(`and(sender_id.eq.${user.id},receiver_id.eq.${p.id}),and(sender_id.eq.${p.id},receiver_id.eq.${user.id})`)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          const { count: unread } = await supabase
            .from("space_messages")
            .select("id", { count: "exact", head: true })
            .eq("sender_id", p.id)
            .eq("receiver_id", user.id)
            .eq("is_read", false);

          return {
            ...p,
            last_message: lastMsg?.content,
            last_message_at: lastMsg?.created_at,
            unread_count: unread || 0,
          };
        }),
      );
      const next = [...friends];
      for (let i = 0; i < enrichedSlice.length; i++) {
        next[from + i] = enrichedSlice[i];
      }
      return next;
    },
    [user],
  );

  // Fetch friends for message dropdown (loads list, enriches first 10)
  const fetchMsgFriends = useCallback(async () => {
    if (!user) return;
    setMsgFriendsLoading(true);
    setMsgFriendsEnrichedCount(0);
    setMsgVisibleCount(10);

    const { data: friendships } = await supabase
      .from("friendships")
      .select("id, requester_id, addressee_id")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .eq("status", "accepted");

    if (!friendships || friendships.length === 0) {
      setMsgFriends([]);
      setMsgFriendsLoading(false);
      return;
    }

    const friendIds = friendships.map((f) =>
      f.requester_id === user.id ? f.addressee_id : f.requester_id,
    );

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, email")
      .in("id", friendIds);

    if (!profiles || profiles.length === 0) {
      setMsgFriends([]);
      setMsgFriendsLoading(false);
      return;
    }

    // 1 query: lấy timestamp tin nhắn cuối cùng của user với mỗi bạn
    const { data: msgs } = await supabase
      .from("space_messages")
      .select("sender_id, receiver_id, created_at")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    const lastAtByFriend = new Map<string, string>();
    if (msgs) {
      for (const m of msgs) {
        const otherId = m.sender_id === user.id ? m.receiver_id : m.sender_id;
        if (!lastAtByFriend.has(otherId)) {
          lastAtByFriend.set(otherId, m.created_at);
        }
      }
    }

    // Gắn last_message_at để sort, content + unread sẽ enrich sau
    const base: ChatFriend[] = profiles.map((p) => ({
      ...p,
      last_message_at: lastAtByFriend.get(p.id),
    }));

    // Sort toàn bộ: có tin nhắn → mới nhất lên đầu; không có → cuối
    base.sort((a, b) => {
      if (!a.last_message_at && !b.last_message_at) return 0;
      if (!a.last_message_at) return 1;
      if (!b.last_message_at) return -1;
      return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
    });

    // Enrich 10 người đầu (lấy content + unread)
    const firstPage = await enrichFriendsSlice(base, 0, Math.min(10, base.length));
    setMsgFriends(firstPage);
    setMsgFriendsEnrichedCount(Math.min(10, firstPage.length));
    setMsgFriendsLoading(false);
  }, [user, enrichFriendsSlice]);

  // Load next page of enriched friends
  const loadMoreMsgFriends = useCallback(async () => {
    if (msgFriendsEnriching) return;
    if (msgFriendsEnrichedCount >= msgFriends.length) return;
    setMsgFriendsEnriching(true);
    const from = msgFriendsEnrichedCount;
    const to = Math.min(from + 10, msgFriends.length);
    const updated = await enrichFriendsSlice(msgFriends, from, to);
    setMsgFriends(updated);
    setMsgFriendsEnrichedCount(to);
    setMsgVisibleCount((c) => Math.min(Math.max(c, to), updated.length));
    setMsgFriendsEnriching(false);
  }, [msgFriends, msgFriendsEnrichedCount, msgFriendsEnriching, enrichFriendsSlice]);

  const openChatFromDropdown = (friend: ChatFriend) => {
    setMsgDropdownOpen(false);
    setUnreadMessages(0);
    setOpenChats((prev) => {
      const existing = prev.find((c) => c.friend.id === friend.id);
      if (existing) {
        return prev.map((c) => ({ ...c, minimized: c.friend.id !== friend.id }));
      }
      const updated = prev.map((c) => ({ ...c, minimized: true }));
      return [...updated, { friend, minimized: false }];
    });
  };

  const markNotificationRead = async (id: string) => {
    await supabase.from("space_notifications").update({ is_read: true }).eq("id", id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const markAllRead = async () => {
    if (!user) return;
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await supabase.from("space_notifications").update({ is_read: true }).in("id", unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleShowProfile = (targetUserId?: string) => {
    const profileUserId = targetUserId || user?.id;
    if (!profileUserId) return;
    navigate(`/space/profile/${profileUserId}`);
  };

  // Popup version - only for friend request notifications
  const handleShowProfilePopup = async (targetUserId: string) => {
    const profileUserId = targetUserId;

    // Fetch profile info
    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, avatar_url, email")
      .eq("id", profileUserId)
      .single();
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", profileUserId)
      .neq("role", "external" as any);

    setViewProfileUser({
      id: profileUserId,
      full_name: profileData?.full_name || null,
      avatar_url: profileData?.avatar_url || null,
      email: profileData?.email || "",
      is_member: (roleData && roleData.length > 0) || false,
    });

    // Fetch friendship status
    if (user && profileUserId !== user.id) {
      const { data: friendData } = await supabase
        .from("friendships")
        .select("*")
        .or(
          `and(requester_id.eq.${user.id},addressee_id.eq.${profileUserId}),and(requester_id.eq.${profileUserId},addressee_id.eq.${user.id})`,
        )
        .maybeSingle();
      if (friendData) {
        setViewProfileFriendship({
          status: friendData.status,
          direction: friendData.requester_id === user.id ? "sent" : "received",
        });
      } else {
        setViewProfileFriendship(null);
      }
    } else {
      setViewProfileFriendship(null);
    }

    setProfilePosts([]);
    setShowProfile(true);
  };

  const handleProfileFriendAction = async () => {
    if (!user || !viewProfileUser || viewProfileUser.id === user.id) return;
    if (!viewProfileFriendship) {
      // Send request
      await supabase.from("friendships").insert({ requester_id: user.id, addressee_id: viewProfileUser.id });
      setViewProfileFriendship({ status: "pending", direction: "sent" });
      toast({ title: T("friends.requestSentShort") });
    } else if (viewProfileFriendship.status === "pending" && viewProfileFriendship.direction === "received") {
      // Accept
      await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .or(`and(requester_id.eq.${viewProfileUser.id},addressee_id.eq.${user.id})`);
      setViewProfileFriendship({ status: "accepted", direction: "received" });
      toast({ title: T("friends.accepted") });
    } else if (viewProfileFriendship.status === "accepted") {
      // Unfriend
      await supabase
        .from("friendships")
        .delete()
        .or(
          `and(requester_id.eq.${user.id},addressee_id.eq.${viewProfileUser.id}),and(requester_id.eq.${viewProfileUser.id},addressee_id.eq.${user.id})`,
        );
      setViewProfileFriendship(null);
      toast({ title: T("friends.removed") });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/space/auth");
  };

  const handleSaveName = async () => {
    if (!user || !newName.trim()) return;
    setSavingName(true);
    try {
      const { error } = await supabase.from("profiles").update({ full_name: newName.trim() }).eq("id", user.id);
      if (error) throw error;
      setUserProfile((prev) => (prev ? { ...prev, full_name: newName.trim() } : prev));
      if (viewProfileUser && viewProfileUser.id === user.id) {
        setViewProfileUser((prev) => (prev ? { ...prev, full_name: newName.trim() } : prev));
      }
      setEditingName(false);
      toast({ title: "Đã cập nhật tên" });
    } catch {
      toast({ title: "Lỗi", description: "Không thể cập nhật tên", variant: "destructive" });
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File quá lớn", description: "Vui lòng chọn ảnh nhỏ hơn 2MB", variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ title: "File không hợp lệ", description: "Vui lòng chọn file ảnh", variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (updateError) throw updateError;
      setUserProfile((prev) => (prev ? { ...prev, avatar_url: publicUrl } : prev));
      if (viewProfileUser && viewProfileUser.id === user.id) {
        setViewProfileUser((prev) => (prev ? { ...prev, avatar_url: publicUrl } : prev));
      }
      toast({ title: "Đã cập nhật ảnh đại diện" });
    } catch {
      toast({ title: "Lỗi", description: "Không thể tải lên ảnh", variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const enrichPostsBatch = useCallback(
    async (postsData: any[]): Promise<Post[]> => {
      if (postsData.length === 0) return [];

      const postIds = postsData.map((p) => p.id);
      const userIds = [...new Set(postsData.map((p) => p.user_id))];

      // Batch all queries in parallel
      const [profilesRes, likesRes, commentsRes, userLikesRes, rolesRes, tagsRes, repostsCountRes] = await Promise.all([
        supabase.from("profiles").select("id, full_name, avatar_url, email, avatar_frame").in("id", userIds),
        supabase.from("space_likes").select("post_id").in("post_id", postIds),
        supabase.from("space_comments").select("post_id").in("post_id", postIds),
        user?.id
          ? supabase.from("space_likes").select("post_id").in("post_id", postIds).eq("user_id", user.id)
          : Promise.resolve({ data: [] }),
        supabase
          .from("user_roles")
          .select("user_id, role")
          .in("user_id", userIds)
          .neq("role", "external" as any),
        supabase.from("space_post_tags").select("post_id, tagged_user_id").in("post_id", postIds),
        supabase
          .from("space_reposts" as any)
          .select("original_post_id")
          .in("original_post_id", postIds),
      ]);

      // Build lookup maps
      const profileMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));

      const likesCountMap = new Map<string, number>();
      (likesRes.data || []).forEach((l: any) => likesCountMap.set(l.post_id, (likesCountMap.get(l.post_id) || 0) + 1));

      const commentsCountMap = new Map<string, number>();
      (commentsRes.data || []).forEach((c: any) =>
        commentsCountMap.set(c.post_id, (commentsCountMap.get(c.post_id) || 0) + 1),
      );

      const userLikedSet = new Set((userLikesRes.data || []).map((l: any) => l.post_id));
      const memberSet = new Set((rolesRes.data || []).map((r: any) => r.user_id));

      const repostsCountMap = new Map<string, number>();
      (repostsCountRes.data || []).forEach((r: any) =>
        repostsCountMap.set(r.original_post_id, (repostsCountMap.get(r.original_post_id) || 0) + 1),
      );

      // Fetch tagged user profiles
      const allTaggedIds = [...new Set((tagsRes.data || []).map((t: any) => t.tagged_user_id))];
      let taggedProfileMap = new Map<string, { id: string; full_name: string | null }>();
      if (allTaggedIds.length > 0) {
        const { data: taggedProfiles } = await supabase.from("profiles").select("id, full_name").in("id", allTaggedIds);
        taggedProfileMap = new Map((taggedProfiles || []).map((p) => [p.id, p]));
      }

      const tagsByPost = new Map<string, { id: string; full_name: string | null }[]>();
      (tagsRes.data || []).forEach((t: any) => {
        if (!tagsByPost.has(t.post_id)) tagsByPost.set(t.post_id, []);
        const profile = taggedProfileMap.get(t.tagged_user_id);
        if (profile) tagsByPost.get(t.post_id)!.push(profile);
      });

      return postsData.map((post) => ({
        ...post,
        profiles: profileMap.get(post.user_id) || null,
        likes_count: likesCountMap.get(post.id) || 0,
        comments_count: commentsCountMap.get(post.id) || 0,
        is_liked: userLikedSet.has(post.id),
        is_member: memberSet.has(post.user_id),
        is_moderator: modUserIds.has(post.user_id) || superadminIds.has(post.user_id),
        tagged_users: tagsByPost.get(post.id) || [],
        reposts_count: repostsCountMap.get(post.id) || 0,
      }));
    },
    [user?.id, modUserIds, superadminIds],
  );

  const fetchPosts = useCallback(
    async (page = 0, append = false) => {
      if (!append) setLoading(true);
      else setLoadingMore(true);

      const from = page * POSTS_PER_PAGE;
      const to = from + POSTS_PER_PAGE - 1;

      const { data: postsData, error } = await supabase
        .from("space_posts")
        .select("*")
        .eq("is_pinned", false)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        console.error("Error fetching posts:", error);
        if (!append) setLoading(false);
        else setLoadingMore(false);
        return;
      }

      // Also fetch reposts for this page range
      const { data: repostsData } = await supabase
        .from("space_reposts" as any)
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, to);

      const enrichedPosts = await enrichPostsBatch(postsData || []);

      // On page 0, also fetch all pinned posts and prepend
      let pinnedEnriched: Post[] = [];
      if (page === 0) {
        const { data: pinnedData } = await supabase
          .from("space_posts")
          .select("*")
          .eq("is_pinned", true)
          .order("pinned_at", { ascending: false });
        pinnedEnriched = await enrichPostsBatch(pinnedData || []);
      }

      // Build repost feed items (batch)
      let repostItems: Post[] = [];
      if (repostsData && repostsData.length > 0) {
        const originalPostIds = [...new Set((repostsData as any[]).map((r: any) => r.original_post_id))];
        const reposterIds = [...new Set((repostsData as any[]).map((r: any) => r.user_id))];

        // Fetch missing original posts
        const existingIds = new Set(enrichedPosts.map((p) => p.id));
        const missingIds = originalPostIds.filter((id) => !existingIds.has(id));

        let missingPosts: Post[] = [];
        if (missingIds.length > 0) {
          const { data: missingData } = await supabase.from("space_posts").select("*").in("id", missingIds);
          missingPosts = await enrichPostsBatch(missingData || []);
        }

        const allOriginals = [...enrichedPosts, ...missingPosts];
        const originalMap = new Map(allOriginals.map((p) => [p.id, p]));

        // Fetch reposter profiles
        const [repProfilesRes, repRolesRes] = await Promise.all([
          supabase.from("profiles").select("id, full_name, avatar_url, email").in("id", reposterIds),
          supabase
            .from("user_roles")
            .select("user_id, role")
            .in("user_id", reposterIds)
            .neq("role", "external" as any),
        ]);
        const repProfileMap = new Map((repProfilesRes.data || []).map((p) => [p.id, p]));
        const repMemberSet = new Set((repRolesRes.data || []).map((r: any) => r.user_id));

        // Fetch likes/comments for each repost (keyed by repost_id)
        const repostIds = (repostsData as any[]).map((r: any) => r.id);
        const [repLikesRes, repCommentsRes, repUserLikesRes] = await Promise.all([
          supabase.from("space_likes").select("repost_id").in("repost_id", repostIds),
          supabase.from("space_comments").select("repost_id").in("repost_id", repostIds),
          user
            ? supabase
                .from("space_likes")
                .select("repost_id")
                .in("repost_id", repostIds)
                .eq("user_id", user.id)
            : Promise.resolve({ data: [] as any[] }),
        ]);
        const repLikesMap = new Map<string, number>();
        ((repLikesRes as any).data || []).forEach((l: any) =>
          repLikesMap.set(l.repost_id, (repLikesMap.get(l.repost_id) || 0) + 1),
        );
        const repCommentsMap = new Map<string, number>();
        ((repCommentsRes as any).data || []).forEach((c: any) =>
          repCommentsMap.set(c.repost_id, (repCommentsMap.get(c.repost_id) || 0) + 1),
        );
        const repUserLikedSet = new Set(
          (((repUserLikesRes as any).data) || []).map((l: any) => l.repost_id),
        );

        repostItems = (repostsData as any[])
          .map((repost: any) => {
            const originalPost = originalMap.get(repost.original_post_id);
            if (!originalPost) return null;
            return {
              id: repost.id,
              user_id: repost.user_id,
              content: null,
              image_url: null,
              media_urls: null,
              created_at: repost.created_at,
              profiles: repProfileMap.get(repost.user_id) || null,
              likes_count: repLikesMap.get(repost.id) || 0,
              comments_count: repCommentsMap.get(repost.id) || 0,
              is_liked: repUserLikedSet.has(repost.id),
              is_member: repMemberSet.has(repost.user_id),
              is_moderator: modUserIds.has(repost.user_id) || superadminIds.has(repost.user_id),
              tagged_users: [],
              repost_of: originalPost,
              repost_caption: repost.caption,
              repost_user_id: repost.user_id,
              reposts_count: 0,
              is_repost: true,
              repost_polaroid_item_id: repost.polaroid_item_id || null,
            } as Post;
          })
          .filter(Boolean) as Post[];
      }

      const merged = [...enrichedPosts, ...repostItems].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      const allNewPosts = page === 0 ? [...pinnedEnriched, ...merged] : merged;

      const receivedCount = (postsData?.length || 0) + (repostsData?.length || 0);
      setHasMore(receivedCount >= POSTS_PER_PAGE);

      if (append) {
        setPosts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const unique = allNewPosts.filter((p) => !existingIds.has(p.id));
          return [...prev, ...unique];
        });
      } else {
        setPosts(allNewPosts);
      }

      setCurrentPage(page);
      setLoading(false);
      setLoadingMore(false);
    },
    [user?.id, enrichPostsBatch, modUserIds, superadminIds],
  );

  useEffect(() => {
    if (user) {
      supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data) setUserProfile(data);
        });
    } else {
      setUserProfile(null);
    }
  }, [user]);

  // Fetch user vouchers
  useEffect(() => {
    if (!user) {
      setUserVouchers([]);
      return;
    }
    supabase
      .from("space_vouchers" as any)
      .select("*")
      .eq("user_id", user.id)
      .eq("is_used", false)
      .then(({ data }) => {
        setUserVouchers(data || []);
      });
  }, [user]);

  // Auto-fetch friends for right sidebar on desktop
  useEffect(() => {
    if (user) fetchMsgFriends();
  }, [user, fetchMsgFriends]);

  // Fetch suggested friends (non-friends who share mutual friends)
  const fetchSuggestedFriends = useCallback(async () => {
    if (!user) return;
    const { data: myFriendships } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .eq("status", "accepted");

    const myFriendIds = (myFriendships || []).map((f) =>
      f.requester_id === user.id ? f.addressee_id : f.requester_id,
    );

    const { data: pendingReqs } = await supabase
      .from("friendships")
      .select("addressee_id")
      .eq("requester_id", user.id)
      .eq("status", "pending");
    const pendingSentIds = new Set((pendingReqs || []).map((r) => r.addressee_id));

    if (myFriendIds.length === 0) {
      const { data: randomProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .neq("id", user.id)
        .limit(5);
      setSuggestedFriends(
        (randomProfiles || [])
          .filter((p) => !pendingSentIds.has(p.id))
          .slice(0, 5)
          .map((p) => ({ ...p, mutualNames: [] })),
      );
      return;
    }

    const { data: fofFriendships } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(myFriendIds.map((id) => `requester_id.eq.${id},addressee_id.eq.${id}`).join(","));

    const mutualMap = new Map<string, Set<string>>();
    const excludeIds = new Set([user.id, ...myFriendIds]);

    (fofFriendships || []).forEach((f) => {
      const friendId = myFriendIds.includes(f.requester_id) ? f.requester_id : f.addressee_id;
      const candidateId = f.requester_id === friendId ? f.addressee_id : f.requester_id;
      if (excludeIds.has(candidateId) || pendingSentIds.has(candidateId)) return;
      if (!mutualMap.has(candidateId)) mutualMap.set(candidateId, new Set());
      mutualMap.get(candidateId)!.add(friendId);
    });

    const sorted = Array.from(mutualMap.entries())
      .sort((a, b) => b[1].size - a[1].size)
      .slice(0, 5);

    if (sorted.length === 0) {
      // Fallback: show random non-friend profiles
      const { data: randomProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .neq("id", user.id)
        .not("id", "in", `(${[...excludeIds, ...Array.from(pendingSentIds)].join(",")})`)
        .limit(5);
      setSuggestedFriends((randomProfiles || []).slice(0, 5).map((p) => ({ ...p, mutualNames: [] })));
      return;
    }

    const candidateIds = sorted.map(([id]) => id);
    const allMutualIds = new Set<string>();
    sorted.forEach(([, mSet]) => mSet.forEach((id) => allMutualIds.add(id)));

    const allIds = [...candidateIds, ...Array.from(allMutualIds)];
    const { data: allProfiles } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", allIds);

    const profileMap = new Map((allProfiles || []).map((p) => [p.id, p]));

    const suggestions = sorted.map(([candidateId, mutualSet]) => {
      const profile = profileMap.get(candidateId);
      const mutualNames = Array.from(mutualSet).map((mid) => profileMap.get(mid)?.full_name || "Người dùng");
      return {
        id: candidateId,
        full_name: profile?.full_name || null,
        avatar_url: profile?.avatar_url || null,
        mutualNames,
      };
    });

    setSuggestedFriends(suggestions);
  }, [user]);

  useEffect(() => {
    fetchSuggestedFriends();
  }, [fetchSuggestedFriends]);

  const sendFriendRequest = async (targetId: string) => {
    if (!user) return;
    setSuggestedFriends((prev) => prev.map((f) => (f.id === targetId ? { ...f, sending: true } : f)));
    const { error } = await supabase.from("friendships").insert({ requester_id: user.id, addressee_id: targetId });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      setSuggestedFriends((prev) => prev.map((f) => (f.id === targetId ? { ...f, sending: false } : f)));
    } else {
      const senderName = userProfile?.full_name || user.email?.split("@")[0] || "Ai đó";
      await supabase.from("space_notifications").insert({
        user_id: targetId,
        actor_id: user.id,
        type: "friend_request",
        title: "Lời mời kết bạn",
        content: `${senderName} đã gửi lời mời kết bạn`,
      });
      setSuggestedFriends((prev) => prev.filter((f) => f.id !== targetId));
      toast({ title: "Đã gửi lời mời kết bạn" });
    }
  };

  // Check if event is active
  useEffect(() => {
    const checkEvent = async () => {
      const { data: settings } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "space_events")
        .single();
      if (!settings) { setIsEventActive(false); return; }
      const val = settings.value as unknown as { events: { id: string; is_active: boolean; expires_at?: string }[] };
      const f2w = val.events?.find((e) => e.id === "first-2-weeks");
      if (f2w && f2w.is_active && (!f2w.expires_at || new Date(f2w.expires_at) > new Date())) {
        setIsEventActive(true);
      } else {
        setIsEventActive(false);
      }
    };
    checkEvent();
  }, []);

  // Track if we need a refresh when tab becomes visible again
  const pendingRefreshRef = useRef(false);
  const realtimeChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    fetchPosts(0, false);

    const channel = supabase
      .channel("space-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "space_posts" }, () => {
        if (document.hidden) {
          pendingRefreshRef.current = true;
        } else {
          fetchPosts(0, false);
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "space_posts" }, () => {
        if (document.hidden) {
          pendingRefreshRef.current = true;
        } else {
          fetchPosts(0, false);
        }
      })
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPosts]);

  // Soft refresh posts when tab becomes visible again (if there were changes)
  useEffect(() => {
    if (isPageVisible && pendingRefreshRef.current) {
      pendingRefreshRef.current = false;
      fetchPosts(0, false);
    }
  }, [isPageVisible, fetchPosts]);

  // Handle ?post=<id> deep-link: scroll to post (and load it if missing)
  const sharedPostHandledRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("post");
    if (!targetId) return;
    if (sharedPostHandledRef.current === targetId) return;

    const scrollToTarget = () => {
      const el = document.getElementById(`post-${targetId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("ring-2", "ring-pink-500");
        setTimeout(() => el.classList.remove("ring-2", "ring-pink-500"), 2500);
      }
    };

    const exists = posts.some((p) => p.id === targetId);
    if (exists) {
      sharedPostHandledRef.current = targetId;
      setTimeout(scrollToTarget, 100);
      return;
    }

    // Fetch and prepend the missing post
    sharedPostHandledRef.current = targetId;
    (async () => {
      const { data } = await supabase
        .from("space_posts")
        .select("*")
        .eq("id", targetId)
        .maybeSingle();
      if (!data) {
        toast({ title: "Không tìm thấy bài viết", variant: "destructive" });
        return;
      }
      const enriched = await enrichPostsBatch([data]);
      setPosts((prev) => {
        if (prev.some((p) => p.id === targetId)) return prev;
        return [...enriched, ...prev];
      });
      setTimeout(scrollToTarget, 200);
    })();
  }, [loading, posts, enrichPostsBatch, toast]);

  // Infinite scroll observer
  useEffect(() => {
    if (!loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          fetchPosts(currentPage + 1, true);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, currentPage, fetchPosts]);

  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const maxTotal = 10;
    const remaining = maxTotal - mediaFiles.length;
    const toAdd = files.slice(0, remaining);

    const newPreviews = toAdd.map((f) => ({
      url: URL.createObjectURL(f),
      type: getMediaType(f) as "image" | "video",
    }));

    setMediaFiles((prev) => [...prev, ...toAdd]);
    setMediaPreviews((prev) => [...prev, ...newPreviews]);
    e.target.value = "";
  };

  const removeMedia = (index: number) => {
    URL.revokeObjectURL(mediaPreviews[index].url);
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePost = async () => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập để đăng bài", variant: "destructive" });
      return;
    }
    if (!newContent.trim() && mediaFiles.length === 0) return;

    setPosting(true);
    const uploadedUrls: string[] = [];

    try {
      // Process and upload each media file
      for (let i = 0; i < mediaFiles.length; i++) {
        const file = mediaFiles[i];
        setCompressionProgress(null);

        const result = await processMediaFile(file, (p) => {
          setCompressionProgress(Math.round(p * 100));
        });

        const ext = result.file.name.split(".").pop() || "bin";
        const path = `${user.id}/${Date.now()}_${i}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("space-images").upload(path, result.file);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("space-images").getPublicUrl(path);
        uploadedUrls.push(urlData.publicUrl);
      }

      // For backward compatibility: first image goes to image_url, all go to media_urls
      const firstImageUrl = uploadedUrls.length > 0 ? uploadedUrls[0] : null;

      const { error } = await supabase.from("space_posts").insert({
        user_id: user.id,
        content: newContent.trim() || null,
        image_url: firstImageUrl,
        media_urls: uploadedUrls.length > 0 ? uploadedUrls : null,
      });

      if (error) throw error;

      setNewContent("");
      setMediaFiles([]);
      setMediaPreviews([]);
      setCompressionProgress(null);
      toast({ title: "Đã đăng bài thành công!" });
    } catch (err: any) {
      toast({ title: "Lỗi khi đăng bài", description: err.message, variant: "destructive" });
    } finally {
      setPosting(false);
      setCompressionProgress(null);
    }
  };

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập để thích bài viết", variant: "destructive" });
      return;
    }

    const target = posts.find((p) => p.id === postId);
    const isRepost = !!target?.is_repost;
    const idCol = isRepost ? "repost_id" : "post_id";

    if (isLiked) {
      await (supabase.from("space_likes") as any).delete().eq(idCol, postId).eq("user_id", user.id);
    } else {
      await (supabase.from("space_likes") as any).insert({ [idCol]: postId, user_id: user.id });
      // Send notification to post/repost owner
      if (target && target.user_id !== user.id) {
        const senderName = userProfile?.full_name || user.email?.split("@")[0] || "Ai đó";
        await supabase.from("space_notifications").insert({
          user_id: target.user_id,
          actor_id: user.id,
          reference_id: postId,
          type: "like",
          title: "Lượt thích mới",
          content: isRepost
            ? `${senderName} đã thích bài chia sẻ của bạn`
            : `${senderName} đã thích bài viết của bạn`,
        });
      }
    }
    // Clear likers cache for this post
    setPostLikers((prev) => {
      const n = { ...prev };
      delete n[postId];
      return n;
    });
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, is_liked: !isLiked, likes_count: isLiked ? p.likes_count - 1 : p.likes_count + 1 }
          : p,
      ),
    );
  };

  const handleDeletePost = async (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    const isRepost = !!(target as any)?.is_repost;

    if (!isRepost) {
      // Clean up storage images for polaroid posts and regular posts
      try {
        // Get polaroid items images
        const { data: polaroidItems } = await supabase
          .from("polaroid_items")
          .select("image_url")
          .eq("post_id", postId);

        // Get regular post media
        const postMedia = (target as any)?.media_urls || [];

        const allUrls = [
          ...(polaroidItems || []).map((i: any) => i.image_url),
          ...postMedia,
        ];

        // Extract storage paths and delete from bucket
        const storagePaths = allUrls
          .filter((url: string) => url && url.includes("space-images"))
          .map((url: string) => {
            const match = url.match(/space-images\/(.+)$/);
            return match ? match[1] : null;
          })
          .filter(Boolean) as string[];

        if (storagePaths.length > 0) {
          await supabase.storage.from("space-images").remove(storagePaths);
        }
      } catch (e) {
        console.warn("Failed to clean up storage images:", e);
      }
    }

    const { error } = isRepost
      ? await (supabase.from("space_reposts" as any) as any).delete().eq("id", postId)
      : await supabase.from("space_posts").delete().eq("id", postId);
    if (error) {
      toast({ title: "Lỗi khi xóa bài", variant: "destructive" });
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const LANG_LABELS: Record<string, string> = { vi: "Tiếng Việt", en: "English", ja: "日本語" };

  const handleTogglePin = async (post: Post) => {
    if (!isAdmin) return;
    const willPin = !post.is_pinned;
    const { error } = await supabase
      .from("space_posts")
      .update({
        is_pinned: willPin,
        pinned_at: willPin ? new Date().toISOString() : null,
      } as any)
      .eq("id", post.id);
    if (error) {
      toast({ title: "Lỗi khi ghim bài", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: willPin ? "Đã ghim bài viết" : "Đã bỏ ghim bài viết" });
    fetchPosts(0, false);
  };

  const handleTranslatePost = async (postId: string, content: string) => {
    if (showTranslation.has(postId)) {
      setShowTranslation(prev => { const n = new Set(prev); n.delete(postId); return n; });
      return;
    }
    // Clear cache when language changes
    if (translatedPosts[postId] && translatedPosts[`${postId}_lang`] === systemLang) {
      setShowTranslation(prev => new Set(prev).add(postId));
      return;
    }
    setTranslatingPosts(prev => new Set(prev).add(postId));
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/translate-post`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ content, targetLang: systemLang }),
        }
      );
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Translation failed");
      }
      const result = await response.json();
      if (result.translated) {
        setTranslatedPosts(prev => ({ ...prev, [postId]: result.translated, [`${postId}_lang`]: systemLang }));
        setShowTranslation(prev => new Set(prev).add(postId));
      } else {
        throw new Error("No translation returned");
      }
    } catch (err: any) {
      console.error("Translation error:", err);
      toast({ title: T("misc.error"), description: err?.message, variant: "destructive" });
    } finally {
      setTranslatingPosts(prev => { const n = new Set(prev); n.delete(postId); return n; });
    }
  };

  const openEditPost = (post: Post) => {
    setEditingPost(post);
    setEditContent(post.content || "");
    setEditTags(post.tags || []);
  };

  const handleSaveEdit = async () => {
    if (!editingPost || !user) return;
    if (editTags.length === 0) {
      toast({ title: "Vui lòng chọn ít nhất 1 tag", variant: "destructive" });
      return;
    }
    setSavingEdit(true);
    const { error } = await supabase
      .from("space_posts")
      .update({
        content: editContent.trim() || null,
        tags: editTags,
        updated_at: new Date().toISOString(),
      })
      .eq("id", editingPost.id)
      .eq("user_id", user.id);
    setSavingEdit(false);
    if (error) {
      toast({ title: "Lỗi khi chỉnh sửa bài viết", variant: "destructive" });
    } else {
      toast({ title: "Đã cập nhật bài viết!" });
      setPosts((prev) =>
        prev.map((p) => (p.id === editingPost.id ? { ...p, content: editContent.trim() || null, tags: editTags } : p)),
      );
      setEditingPost(null);
    }
  };

  const handleRepost = async () => {
    if (!user || !repostingPost) return;
    setSubmittingRepost(true);
    try {
      const originalPostId = repostingPost.repost_of ? repostingPost.repost_of.id : repostingPost.id;
      const { error } = await supabase.from("space_reposts" as any).insert({
        user_id: user.id,
        original_post_id: originalPostId,
        caption: repostCaption.trim() || null,
        polaroid_item_id: repostPolaroidItemId || null,
      });
      if (error) throw error;
      toast({ title: "Đã repost bài viết!" });
      setRepostDialogOpen(false);
      setRepostCaption("");
      setRepostingPost(null);
      setRepostPolaroidItemId(null);
      // Send notification to original post author
      const originalPost = repostingPost.repost_of || repostingPost;
      if (originalPost.user_id !== user.id) {
        const senderName = userProfile?.full_name || user.email?.split("@")[0] || "Ai đó";
        await supabase.from("space_notifications").insert({
          user_id: originalPost.user_id,
          actor_id: user.id,
          reference_id: originalPost.id,
          type: "repost",
          title: "Bài viết được repost",
          content: `${senderName} đã repost bài viết của bạn`,
        });
      }
      // Refresh posts
      fetchPosts(0, false);
    } catch {
      toast({ title: "Lỗi khi repost", variant: "destructive" });
    }
    setSubmittingRepost(false);
  };

  const handleShare = async (post: Post) => {
    const postUrl = `${window.location.origin}/space?post=${post.id}`;
    let shared = false;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Bài viết trên MiraiSpace",
          text: post.content?.substring(0, 100) || "Xem bài viết trên MiraiSpace",
          url: postUrl,
        });
        shared = true;
      } catch {
        await navigator.clipboard.writeText(postUrl);
        toast({ title: "Đã copy link bài viết!" });
        shared = true;
      }
    } else {
      await navigator.clipboard.writeText(postUrl);
      toast({ title: "Đã copy link bài viết!" });
      shared = true;
    }
    // Send notification to post author
    if (shared && user && post.user_id !== user.id) {
      const senderName = userProfile?.full_name || user.email?.split("@")[0] || "Ai đó";
      await supabase.from("space_notifications").insert({
        user_id: post.user_id,
        actor_id: user.id,
        reference_id: post.id,
        type: "share",
        title: "Bài viết được chia sẻ",
        content: `${senderName} đã chia sẻ bài viết của bạn`,
      });
    }
  };

  const toggleComments = async (postId: string) => {
    if (commentPostId === postId) {
      setCommentPostId(null);
    } else {
      setCommentPostId(postId);
      if (!comments[postId]) {
        await fetchComments(postId);
      }
    }
  };

  const fetchComments = async (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    const idCol = target?.is_repost ? "repost_id" : "post_id";
    const { data } = await (supabase.from("space_comments") as any)
      .select("*")
      .eq(idCol, postId)
      .order("created_at", { ascending: true });

    if (data) {
      const enriched: Comment[] = await Promise.all(
        (data as any[]).map(async (c: any) => {
          const [profileRes, likesRes, userLikeRes, roleRes] = await Promise.all([
            supabase.from("profiles").select("full_name, avatar_url").eq("id", c.user_id).single(),
            supabase.from("space_comment_likes").select("id", { count: "exact", head: true }).eq("comment_id", c.id),
            user
              ? supabase
                  .from("space_comment_likes")
                  .select("id")
                  .eq("comment_id", c.id)
                  .eq("user_id", user.id)
                  .maybeSingle()
              : Promise.resolve({ data: null }),
            supabase
              .from("user_roles")
              .select("role")
              .eq("user_id", c.user_id)
              .neq("role", "external" as any),
          ]);
          return {
            ...c,
            profiles: profileRes.data,
            likes_count: likesRes.count || 0,
            is_liked: !!userLikeRes.data,
            is_member: (roleRes.data && roleRes.data.length > 0) || false,
            replies: [],
          };
        }),
      );

      // Build recursive tree
      const commentMap = new Map<string, Comment>();
      enriched.forEach((c) => {
        c.replies = [];
        commentMap.set(c.id, c);
      });
      const rootComments: Comment[] = [];
      enriched.forEach((c) => {
        if (c.parent_id && commentMap.has(c.parent_id)) {
          commentMap.get(c.parent_id)!.replies!.push(c);
        } else {
          rootComments.push(c);
        }
      });

      setComments((prev) => ({ ...prev, [postId]: rootComments }));
    }
  };

  const handleComment = async (postId: string) => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập để bình luận", variant: "destructive" });
      return;
    }
    const content = commentInputs[postId]?.trim();
    if (!content) return;

    setCommentLoading((prev) => ({ ...prev, [postId]: true }));
    const target = posts.find((p) => p.id === postId);
    const isRepost = !!target?.is_repost;
    const insertPayload: any = {
      user_id: user.id,
      content,
      parent_id: replyingTo?.commentId || null,
    };
    if (isRepost) insertPayload.repost_id = postId;
    else insertPayload.post_id = postId;
    const { error } = await (supabase.from("space_comments") as any).insert(insertPayload);

    if (!error) {
      setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
      setReplyingTo(null);
      await fetchComments(postId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p)));
      // Send notification to post owner
      if (target && target.user_id !== user.id) {
        const senderName = userProfile?.full_name || user.email?.split("@")[0] || "Ai đó";
        const truncated =
          content.split(/\s+/).length > 8 ? content.split(/\s+/).slice(0, 8).join(" ") + "..." : content;
        await supabase.from("space_notifications").insert({
          user_id: target.user_id,
          actor_id: user.id,
          reference_id: postId,
          type: "comment",
          title: "Bình luận mới",
          content: isRepost
            ? `${senderName} đã bình luận bài chia sẻ của bạn: "${truncated}"`
            : `${senderName} đã bình luận bài viết của bạn: "${truncated}"`,
        });
      }
    }
    setCommentLoading((prev) => ({ ...prev, [postId]: false }));
  };

  const handleCommentLike = async (commentId: string, isLiked: boolean, postId: string) => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập", variant: "destructive" });
      return;
    }
    if (isLiked) {
      await supabase.from("space_comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
    } else {
      await supabase.from("space_comment_likes").insert({ comment_id: commentId, user_id: user.id });
    }
    await fetchComments(postId);
  };

  const handleEditComment = async (commentId: string, newContent: string, postId: string) => {
    if (!user || !newContent.trim()) return;
    const { error } = await supabase
      .from("space_comments")
      .update({ content: newContent.trim(), is_edited: true } as any)
      .eq("id", commentId)
      .eq("user_id", user.id);
    if (!error) {
      setEditingComment(null);
      await fetchComments(postId);
      toast({ title: "Đã chỉnh sửa bình luận" });
    } else {
      toast({ title: "Không thể chỉnh sửa", variant: "destructive" });
    }
  };

  const handleDeleteComment = async (commentId: string, postId: string) => {
    if (!user) return;
    // Check if comment has replies - soft delete if yes, hard delete if no
    const { data: childReplies } = await supabase
      .from("space_comments")
      .select("id")
      .eq("parent_id", commentId)
      .limit(1);

    if (childReplies && childReplies.length > 0) {
      // Soft delete - mark as deleted
      await supabase
        .from("space_comments")
        .update({ is_deleted: true, content: "" } as any)
        .eq("id", commentId)
        .eq("user_id", user.id);
    } else {
      // Hard delete
      await supabase.from("space_comments").delete().eq("id", commentId).eq("user_id", user.id);
    }
    await fetchComments(postId);
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments_count: Math.max(0, p.comments_count - 1) } : p)),
    );
    toast({ title: "Đã xóa bình luận" });
  };

  const handleReportComment = async () => {
    if (!user || !reportingCommentId || !commentReportReason) return;
    const { error } = await supabase.from("space_comment_reports" as any).insert({
      comment_id: reportingCommentId,
      reporter_id: user.id,
      reason: commentReportReason,
    });
    if (!error) {
      toast({ title: "Đã gửi báo cáo bình luận" });
    } else {
      toast({ title: "Không thể gửi báo cáo", variant: "destructive" });
    }
    setReportingCommentId(null);
    setCommentReportReason("");
  };

  const getBanTimeText = () => {
    if (!banInfo?.banned) return "";
    if (!banInfo.bannedUntil) return T("ban.permanent");
    const until = new Date(banInfo.bannedUntil);
    const now = new Date();
    const diffMs = until.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
    const localeName = systemLang === "ja" ? "ja-JP" : systemLang === "en" ? "en-US" : "vi-VN";
    if (diffDays > 1)
      return T("ban.days").replace("{0}", String(diffDays)).replace("{1}", `${until.toLocaleDateString(localeName)} ${until.toLocaleTimeString(localeName, { hour: "2-digit", minute: "2-digit" })}`);
    if (diffHours > 0) return T("ban.hours").replace("{0}", String(diffHours));
    return T("ban.expiringSoon");
  };

  // Launch date gate for non-club members
  const MIRAISPACE_LAUNCH = new Date("2026-03-18T00:00:00+07:00");
  const isBeforeLaunch = Date.now() < MIRAISPACE_LAUNCH.getTime();

  if (user && !isClubMember && isBeforeLaunch && !loading) {
    return (
      <div
        className={`fixed inset-0 flex items-center justify-center ${isDark ? "bg-black text-foreground" : "bg-muted text-foreground"}`}
      >
        <div className="text-center max-w-sm mx-4">
          <div
            className={`h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isDark ? "bg-pink-500/15" : "bg-pink-50"}`}
          >
            <Clock className="h-8 w-8 text-primary-light" />
          </div>
          <h2 className="text-xl font-bold mb-2">MiraiSpace chưa ra mắt</h2>
          <p className={`text-sm mb-4 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
            MiraiSpace sẽ chính thức ra mắt vào ngày 18/03/2026. Vui lòng quay lại sau!
          </p>
          <Button
            onClick={() => navigate("/")}
            className={`rounded-lg ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
          >
            Quay về trang chủ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 flex flex-col overflow-hidden transition-colors duration-300 ${isDark ? "" : "space-light"} bg-background text-foreground`}
    >
      {/* Banned overlay */}
      {banInfo?.banned && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 ">
          <div
            className={`mx-4 max-w-sm w-full rounded-lg p-6 text-center shadow-2xl ${isDark ? "bg-card border border-border" : "bg-card border border-border"}`}
          >
            <div className="flex items-center justify-center mb-4">
              <div
                className={`h-16 w-16 rounded-full flex items-center justify-center ${isDark ? "bg-red-500/15" : "bg-red-50"}`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-8 w-8 text-red-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                </svg>
              </div>
            </div>
            <h2 className="text-xl font-bold text-red-500 mb-2">Tài khoản của bạn đã bị cấm</h2>
            <p className={`text-sm ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
              Thời gian bị cấm:{" "}
              <span className={`font-semibold ${isDark ? "text-foreground" : "text-foreground"}`}>{getBanTimeText()}</span>
            </p>
            <div className="mt-6">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className={`w-full rounded-lg text-xs ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"}`}
              >
                Quay về trang chủ
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Header - Facebook style on mobile */}
      <div
        className={`sticky top-0 z-50  border-b shrink-0 transition-colors duration-300 bg-card border-border`}
      >
        {/* Row 1: Logo + action icons */}
        <div className="w-full flex items-center gap-2 px-4 md:px-6 py-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/?from=space")}
            className={`lg:flex hidden ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-pink-50"}`}
          >
            <Home className="h-5 w-5" />
          </Button>
          <h1
            onClick={() => {
              setActiveView("feed");
              setMobileTab("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`text-2xl lg:text-xl font-semibold text-foreground cursor-pointer`}
          >
            MiraiSpace
          </h1>
          <div className="flex-1" />
          {/* Mobile: compact action icons */}
          {user && (
            <div className="flex items-center gap-0.5 lg:gap-2">
              {isCurrentUserMod && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setActiveView(activeView === "dashboard" ? "feed" : "dashboard")}
                  className={`h-9 w-9 rounded-full ${activeView === "dashboard" ? (isDark ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-600") : isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"}`}
                >
                  <BarChart3 className="h-5 w-5" />
                </Button>
              )}
              {/* Desktop: show all header icons */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFriendSearchOpen(true)}
                className={`hidden lg:flex h-9 w-9 rounded-full ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"}`}
              >
                <Search className="h-5 w-5" />
              </Button>
              {/* Mobile: Create post button */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCreatePostOpen(true)}
                className={`lg:hidden h-9 w-9 rounded-full ${isDark ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"}`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </Button>
              {/* Search - mobile */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFriendSearchOpen(true)}
                className={`lg:hidden h-9 w-9 rounded-full ${isDark ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"}`}
              >
                <Search className="h-5 w-5" />
              </Button>
              {/* Music Player toggle */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMusicPlayerVisible((v) => !v)}
                className={`h-9 w-9 rounded-full ${musicPlayerVisible ? (isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light") : isDark ? "lg:text-muted-foreground lg:hover:bg-muted bg-muted text-muted-foreground lg:bg-transparent" : "lg:text-muted-foreground lg:hover:bg-muted bg-muted text-muted-foreground lg:bg-transparent"}`}
              >
                <Music className="h-5 w-5" />
              </Button>
              {/* Messenger */}
              <Popover
                open={msgDropdownOpen}
                onOpenChange={(open) => {
                  setMsgDropdownOpen(open);
                  if (open) {
                    setMsgVisibleCount(5);
                    fetchMsgFriends();
                  }
                }}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`relative overflow-visible h-9 w-9 rounded-full lg:rounded-md ${isDark ? "lg:text-muted-foreground lg:hover:bg-muted bg-muted text-muted-foreground lg:bg-transparent" : "lg:text-muted-foreground lg:hover:bg-muted bg-muted text-muted-foreground lg:bg-transparent"}`}
                  >
                    <MessageSquare className="h-5 w-5" />
                    {unreadMessages > 0 && (
                      <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center px-1 pointer-events-none">
                        {unreadMessages > 9 ? "9+" : unreadMessages}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className={`w-80 p-0 max-h-[400px] flex flex-col ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
                >
                  <div
                    className={`px-4 py-2.5 border-b font-bold text-sm ${isDark ? "border-border" : "border-border text-black"}`}
                  >
                    {T("msg.title")}
                  </div>
                  <div
                    className="flex-1 overflow-y-auto"
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      if (el.scrollHeight - el.scrollTop - el.clientHeight < 40) {
                        if (msgFriendsEnrichedCount < msgFriends.length) {
                          loadMoreMsgFriends();
                        } else {
                          setMsgVisibleCount((c) => Math.min(c + 10, msgFriends.length));
                        }
                      }
                    }}
                  >
                    {msgFriendsLoading ? (
                      <div className="flex justify-center py-8">
                        <FancySpinner className={`h-5 w-5 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
                      </div>
                    ) : msgFriends.length === 0 ? (
                      <div className={`text-center py-8 px-4 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                        <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">{T("msg.noFriends")}</p>
                      </div>
                    ) : (
                      msgFriends.slice(0, msgVisibleCount).map((friend) => (
                        <button
                          key={friend.id}
                          onClick={() => openChatFromDropdown(friend)}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isDark ? "hover:bg-muted" : "hover:bg-card"}`}
                        >
                          <div className="relative">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={friend.avatar_url || ""} />
                              <AvatarFallback
                                className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                              >
                                {(friend.full_name || friend.email || "?")[0]?.toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            {(friend.unread_count || 0) > 0 && (
                              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center">
                                {friend.unread_count}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${isDark ? "text-foreground" : "text-foreground"}`}
                            >
                              {friend.full_name || friend.email.split("@")[0]}
                            </p>
                            {friend.last_message && (
                              <p
                                className={`text-xs truncate mt-0.5 ${(friend.unread_count || 0) > 0 ? (isDark ? "text-foreground font-medium" : "text-foreground font-medium") : isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
                              >
                                {friend.last_message}
                              </p>
                            )}
                          </div>
                          {friend.last_message_at && (
                            <span className={`text-xs shrink-0 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                              {formatDistanceToNow(new Date(friend.last_message_at), { addSuffix: false, locale: dateLocale })}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                    {!msgFriendsLoading &&
                      (msgFriendsEnriching ||
                        msgFriendsEnrichedCount < msgFriends.length ||
                        msgVisibleCount < msgFriends.length) && (
                      <div className="flex justify-center py-2">
                        <FancySpinner className={`h-4 w-4 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              {/* Desktop: Notification + User menu */}
              <Popover open={notifPopoverOpen} onOpenChange={setNotifPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`hidden lg:flex relative ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"}`}
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs font-bold rounded-full h-4 min-w-[16px] flex items-center justify-center px-1">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className={`w-80 p-0 max-h-[400px] flex flex-col ${isDark ? "bg-card border-border" : "bg-card border-border"}`}
                >
                  <div
                    className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${isDark ? "border-border" : "border-border"}`}
                  >
                    <h3 className={`font-semibold text-sm ${isDark ? "text-foreground" : "text-foreground"}`}>{T("notif.title")}</h3>
                    {unreadCount > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={markAllRead}
                        className={`text-xs h-7 ${isDark ? "text-primary-light hover:bg-muted" : "text-primary-light hover:bg-pink-50"}`}
                      >
                        {T("notif.readAll")}
                      </Button>
                    )}
                  </div>
                  <ScrollArea className="flex-1 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className={`text-center py-8 text-sm ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                        {T("notif.noNotifications")}
                      </p>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => {
                            if (!notif.is_read) markNotificationRead(notif.id);
                            if ((notif.type === "like" || notif.type === "comment") && notif.reference_id) {
                              const postEl = document.getElementById(`post-${notif.reference_id}`);
                              if (postEl) {
                                postEl.scrollIntoView({ behavior: "smooth", block: "center" });
                                postEl.classList.add("ring-2", "ring-pink-400");
                                setTimeout(() => postEl.classList.remove("ring-2", "ring-pink-400"), 2000);
                              }
                              if (notif.type === "comment") toggleComments(notif.reference_id);
                            }
                            if (notif.type === "friend_request" && notif.actor_id) {
                              setNotifPopoverOpen(false);
                              handleShowProfilePopup(notif.actor_id);
                            }
                          }}
                          className={`px-4 py-3 border-b cursor-pointer transition-colors ${isDark ? `border-border ${notif.is_read ? "bg-card" : "bg-muted"} hover:bg-muted` : `border-border ${notif.is_read ? "bg-card" : "bg-blue-50/50"} hover:bg-card`}`}
                        >
                          <p className={`text-sm font-medium ${isDark ? "text-foreground" : "text-foreground"}`}>
                            {notif.title}
                          </p>
                          <p className={`text-xs mt-0.5 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                            {notif.content}
                          </p>
                          <div className="flex items-center justify-between mt-1">
                            <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                               {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: dateLocale })}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </ScrollArea>
                </PopoverContent>
              </Popover>
              {/* Desktop: User dropdown */}
              <div className="hidden lg:block">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 outline-none cursor-pointer">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={userProfile?.avatar_url || ""} />
                        <AvatarFallback
                          className={`text-xs font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                        >
                          {(userProfile?.full_name || user.email || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className={`text-sm font-medium max-w-[120px] truncate ${isDark ? "text-foreground" : "text-foreground"}`}
                      >
                        {userProfile?.full_name || user.email?.split("@")[0]}
                      </span>
                      {isClubMember && (
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-pink-500 text-white leading-none">
                          MiraiJC
                        </span>
                      )}
                      {isCurrentUserMod && (
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-blue-500 text-white leading-none">
                          Moderator
                        </span>
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className={isDark ? "bg-card border-border" : "bg-card border-border shadow-lg"}
                  >
                    <DropdownMenuItem
                      onClick={() => handleShowProfile()}
                      className={`cursor-pointer ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-card"}`}
                    >
                      <User className="h-4 w-4 mr-2" /> Profile
                    </DropdownMenuItem>
                    {isClubMember && (
                      <DropdownMenuItem
                        onClick={() => navigate("/admin")}
                        className={`cursor-pointer ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-card"}`}
                      >
                        <ArrowRightLeft className="h-4 w-4 mr-2" /> {T("menu.internalAccount")}
                      </DropdownMenuItem>
                    )}
                    {/* Language switcher */}
                    <div className={`px-2 py-1.5 ${isDark ? "border-t border-border" : "border-t border-border"}`}>
                      <div className="flex items-center gap-1.5">
                        <Languages className={`h-4 w-4 mr-0.5 shrink-0 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`} />
                        {([["vi", "🇻🇳"], ["en", "🇬🇧"], ["ja", "🇯🇵"]] as const).map(([code, flag]) => (
                          <button
                            key={code}
                            onClick={(e) => { e.stopPropagation(); setLanguage(code); }}
                            className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                              systemLang === code
                                ? isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light"
                                : isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {flag}
                          </button>
                        ))}
                      </div>
                    </div>
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      className={`cursor-pointer ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-card"}`}
                    >
                      <LogOut className="h-4 w-4 mr-2" /> {T("menu.logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {/* Desktop: Theme toggle */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSpaceTheme}
                className={`hidden lg:flex ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-muted"}`}
              >
                {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </Button>
            </div>
          )}
          {!user && (
            <Button
              size="sm"
              onClick={() => navigate("/space/auth")}
              className={`${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
            >
              <LogIn className="h-4 w-4 mr-1.5" /> {T("menu.login")}
            </Button>
          )}
        </div>

        {/* Row 2: Mobile Tab Bar (Facebook-style) */}
        {user &&
          (() => {
              const allTabs = [
                { id: "home" as const, icon: Home, label: T("nav.home") },
                ...(isEventActive ? [{ id: "event" as const, icon: Calendar, label: T("nav.event") }] : []),
                { id: "manga" as const, icon: BookOpen, label: T("nav.manga") },
                { id: "notifications" as const, icon: Bell, label: T("nav.notifications")},
                {
                  id: "menu" as const,
                  icon: User,
                  label: T("nav.menu"),
                  avatar: true,
                },
              ];
            // On tablet (md+), show all tabs except friends (friends go into menu)
            // On mobile, show all tabs
            const visibleTabs = isMobile
              ? allTabs
              : allTabs.filter((t) => !(t as any).mobileOnly);
            const tabCount = visibleTabs.length;
            const activeIndex = visibleTabs.findIndex((t) => t.id === mobileTab);
            // If current tab is a game tab hidden on tablet, don't show indicator
            const showIndicator = activeIndex >= 0;

            return (
              <div
                className={`lg:hidden flex items-center border-t relative ${isDark ? "border-border" : "border-border"}`}
                style={{ maxWidth: "100%" }}
              >
                {/* Sliding indicator */}
                {showIndicator && (
                  <div
                    className={`absolute top-0 h-[3px] rounded-full ${isDark ? "bg-pink-400" : "bg-pink-500"}`}
                    style={{
                      width: `${100 / tabCount}%`,
                      left: `${activeIndex * (100 / tabCount)}%`,
                      paddingLeft: "0.5rem",
                      paddingRight: "0.5rem",
                      backgroundClip: "content-box",
                    }}
                  />
                )}
                {visibleTabs.map((tab) => {
                  const isActive = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setMobileTab(tab.id);
                        if (tab.id === "home") setActiveView("feed");
                      }}
                      className={`flex-1 flex flex-col items-center justify-center py-2 md:py-2.5 relative transition-colors duration-200 ${
                        isActive
                          ? isDark
                            ? "text-primary-light"
                            : "text-primary-light"
                          : isDark
                            ? "text-muted-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      <div className="relative">
                        {tab.avatar ? (
                          <Avatar
                            className={`h-8 w-8 md:h-9 md:w-9 transition-all duration-200 ${isActive ? "ring-2 ring-pink-500" : ""}`}
                          >
                            <AvatarImage src={userProfile?.avatar_url || ""} />
                            <AvatarFallback
                              className={`text-xs font-semibold ${isDark ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"}`}
                            >
                              {(userProfile?.full_name || "?")[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        ) : (tab as any).isHoyo ? (
                          <img
                            src={hoyoverseLogo}
                            alt="HoYo"
                            className="h-6 w-6 md:h-7 md:w-7 rounded-full object-cover"
                          />
                        ) : (tab as any).isF1 ? (
                          <img src={f1Logo} alt="F1" className="h-5 w-5 md:h-6 md:w-6 object-contain" />
                        ) : (tab as any).isUma ? (
                          <img src={umaLogo} alt="Uma" className="h-5 w-auto md:h-6 object-contain" />
                        ) : (
                          <tab.icon className="h-6 w-6 md:h-7 md:w-7" />
                        )}
                        {(tab as any).badge && (tab as any).badge > 0 && (
                          <span
                            className={`absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-red-500 ring-2 ${isDark ? "ring-gray-950" : "ring-white"}`}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}
      </div>

      <div className="flex-1 overflow-y-auto pb-8 md:pb-10">
        {/* Mobile: Event tab */}
        {user && (
          <div className={`${mobileTab === "event" ? "block lg:hidden" : "hidden"}`}>
            <div className="max-w-2xl mx-auto">
              <SpaceEventTab isDark={isDark} userId={user.id} />
            </div>
          </div>
        )}

        {/* Mobile/Tablet: HoYoverse view */}
        <div className={`${activeView === "hoyoverse" && mobileTab === "home" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceHoyoverseTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile/Tablet: F1 view */}
        <div className={`${activeView === "f1" && mobileTab === "home" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceF1Tab isDark={isDark} />
          </div>
        </div>

        {/* Mobile/Tablet: Manga view */}
        <div className={`${activeView === "manga" && mobileTab === "home" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceMangaTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile: HoYoverse tab */}
        <div className={`${mobileTab === "hoyoverse" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceHoyoverseTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile: F1 tab */}
        <div className={`${mobileTab === "f1" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceF1Tab isDark={isDark} />
          </div>
        </div>

        {/* Mobile: Manga tab */}
        <div className={`${mobileTab === "manga" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceMangaTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile/Tablet: WuWa view */}
        <div className={`${activeView === "wuwa" && mobileTab === "home" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceWutheringWavesTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile: WuWa tab */}
        <div className={`${mobileTab === "wuwa" ? "block lg:hidden" : "hidden"}`}>
          <div className="max-w-2xl mx-auto">
            <SpaceWutheringWavesTab isDark={isDark} />
          </div>
        </div>

        {/* Mobile: Friends tab */}
        <div
          className={`px-4 md:px-6 py-3 space-y-1 max-w-2xl mx-auto ${mobileTab === "friends" ? "block lg:hidden" : "hidden"}`}
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className={`text-xl font-bold ${isDark ? "text-foreground" : "text-foreground"}`}>{T("friends.title")}</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFriendSearchOpen(true)}
              className={`text-xs ${isDark ? "text-primary-light" : "text-primary-light"}`}
            >
              <Search className="h-3.5 w-3.5 mr-1" /> {T("friends.findShort")}
            </Button>
          </div>
          {/* Sub-tabs with sliding indicator */}
          <div className={`flex rounded-lg overflow-hidden mb-3 relative ${isDark ? "bg-muted" : "bg-muted"}`}>
            {/* Sliding background */}
            <div
              className={`absolute top-0 bottom-0 w-1/2 rounded-lg transition-transform duration-300 ease-in-out ${isDark ? "bg-pink-600" : "bg-pink-500"}`}
              style={{ transform: friendsSubTab === "requests" ? "translateX(100%)" : "translateX(0)" }}
            />
            <button
              onClick={() => setFriendsSubTab("list")}
              className={`flex-1 py-2 text-sm font-medium transition-colors duration-200 relative z-10 ${friendsSubTab === "list" ? "text-white" : isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
            >
              {T("friends.count")} ({friendsList.length})
            </button>
            <button
              onClick={() => setFriendsSubTab("requests")}
              className={`flex-1 py-2 text-sm font-medium transition-colors duration-200 relative z-10 ${friendsSubTab === "requests" ? "text-white" : isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
            >
              {T("friends.requestsShort")}{" "}
              {friendRequests.length > 0 && (
                <span className="ml-1 inline-flex items-center justify-center h-4 min-w-[16px] rounded-full bg-red-500 text-white text-[11px] font-bold px-1">
                  {friendRequests.length}
                </span>
              )}
            </button>
          </div>

          {/* Content with slide-up animation */}
          <div key={friendsSubTab} >
            {friendsLoading ? (
              <div className="flex justify-center py-12">
                <FancySpinner className={`h-6 w-6 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
              </div>
            ) : friendsSubTab === "list" ? (
              friendsList.length === 0 ? (
                <div className={`text-center py-12 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                  <UserCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{T("friends.noFriends")}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFriendSearchOpen(true)}
                    className={`mt-2 text-xs ${isDark ? "text-primary-light" : "text-primary-light"}`}
                  >
                    <Search className="h-3.5 w-3.5 mr-1" /> {T("friends.findFriends")}
                  </Button>
                </div>
              ) : (
                friendsList.map((friend, idx) => (
                  <div
                    key={friend.id}
                    className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${isDark ? "hover:bg-muted" : "hover:bg-card"}`}
                    style={{ animation: `slideUp 0.3s ease-out ${idx * 0.04}s both` }}
                  >
                    <button onClick={() => handleShowProfile(friend.id)} className="shrink-0">
                      <Avatar className="h-11 w-11">
                        <AvatarImage src={friend.avatar_url || ""} />
                        <AvatarFallback
                          className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                        >
                          {(friend.full_name || friend.email || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="flex-1 min-w-0">
                      <button onClick={() => handleShowProfile(friend.id)} className="text-left">
                        <p
                          className={`text-sm font-semibold truncate flex items-center gap-1.5 ${isDark ? "text-foreground" : "text-foreground"}`}
                        >
                          {friend.full_name || friend.email.split("@")[0]}
                          {friend.is_member && (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                            >
                              MiraiJC
                            </span>
                          )}
                        </p>
                      </button>
                      <p className={`text-xs truncate ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>{friend.email}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const chatFriend: ChatFriend = {
                            id: friend.id,
                            full_name: friend.full_name,
                            avatar_url: friend.avatar_url,
                            email: friend.email,
                          };
                          const exists = openChats.find((c) => c.friend.id === friend.id);
                          if (!exists) setOpenChats((prev) => [...prev, { friend: chatFriend, minimized: false }]);
                          else
                            setOpenChats((prev) =>
                              prev.map((c) => (c.friend.id === friend.id ? { ...c, minimized: false } : c)),
                            );
                        }}
                        className={`h-8 w-8 p-0 ${isDark ? "text-muted-foreground hover:text-primary-light" : "text-muted-foreground hover:text-primary-light"}`}
                      >
                        <MessageSquare className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveFriend(friend.friendship_id)}
                        disabled={friendActionLoading === friend.friendship_id}
                        className={`h-8 w-8 p-0 ${isDark ? "text-muted-foreground hover:text-red-400" : "text-muted-foreground hover:text-red-500"}`}
                      >
                        {friendActionLoading === friend.friendship_id ? (
                          <FancySpinner className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                ))
              )
            ) : friendRequests.length === 0 ? (
              <div className={`text-center py-12 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                <UserPlus className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">{T("friends.noRequestsFull")}</p>
              </div>
            ) : (
              friendRequests.map((req, idx) => (
                <div
                  key={req.id}
                  className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${isDark ? "hover:bg-muted" : "hover:bg-card"}`}
                  style={{ animation: `slideUp 0.3s ease-out ${idx * 0.04}s both` }}
                >
                  <button onClick={() => handleShowProfile(req.id)} className="shrink-0">
                    <Avatar className="h-11 w-11">
                      <AvatarImage src={req.avatar_url || ""} />
                      <AvatarFallback
                        className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                      >
                        {(req.full_name || req.email || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                  <div className="flex-1 min-w-0">
                    <button onClick={() => handleShowProfile(req.id)} className="text-left">
                      <p
                        className={`text-sm font-semibold truncate flex items-center gap-1.5 ${isDark ? "text-foreground" : "text-foreground"}`}
                      >
                        {req.full_name || req.email.split("@")[0]}
                        {req.is_member && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                          >
                            MiraiJC
                          </span>
                        )}
                      </p>
                    </button>
                    <p className={`text-xs truncate ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>{req.email}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => handleAcceptRequest(req.friendship_id, req.requester_id)}
                      disabled={friendActionLoading === req.requester_id}
                      className={`h-8 text-xs ${isDark ? "bg-pink-600 hover:bg-pink-700 text-white" : "bg-pink-500 hover:bg-pink-600 text-white"}`}
                    >
                      {friendActionLoading === req.requester_id ? (
                        <FancySpinner className="h-3.5 w-3.5" />
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5 mr-1" /> {T("friends.accept")}
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeclineRequest(req.friendship_id, req.requester_id)}
                      disabled={friendActionLoading === req.requester_id}
                      className={`h-8 text-xs ${isDark ? "border-border text-muted-foreground hover:text-red-400" : "border-border text-muted-foreground hover:text-red-500"}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mobile: Notifications tab */}
        <div
          className={`px-4 md:px-6 py-3 space-y-1 overflow-y-auto max-w-2xl mx-auto ${mobileTab === "notifications" ? "block lg:hidden" : "hidden"}`}
          style={{ maxHeight: "calc(100vh - 140px)" }}
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className={`text-xl font-bold ${isDark ? "text-foreground" : "text-foreground"}`}>{T("notif.title")}</h2>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={markAllRead}
                className={`text-xs ${isDark ? "text-primary-light" : "text-primary-light"}`}
              >
                {T("notif.readAll")}
              </Button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className={`text-center py-12 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
              <Bell className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">{T("notif.noNotifications")}</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => {
                  if (!notif.is_read) markNotificationRead(notif.id);
                  if ((notif.type === "like" || notif.type === "comment") && notif.reference_id) {
                    setMobileTab("home");
                    setTimeout(() => {
                      const postEl = document.getElementById(`post-${notif.reference_id}`);
                      if (postEl) {
                        postEl.scrollIntoView({ behavior: "smooth", block: "center" });
                        postEl.classList.add("ring-2", "ring-pink-400");
                        setTimeout(() => postEl.classList.remove("ring-2", "ring-pink-400"), 2000);
                      }
                      if (notif.type === "comment") toggleComments(notif.reference_id);
                    }, 100);
                  }
                  if (notif.type === "friend_request" && notif.actor_id) {
                    handleShowProfilePopup(notif.actor_id);
                  }
                }}
                className={`flex items-start gap-3 px-3 py-3 rounded-lg cursor-pointer transition-colors ${
                  isDark
                    ? `${notif.is_read ? "" : "bg-muted"} hover:bg-muted`
                    : `${notif.is_read ? "" : "bg-blue-50/60"} hover:bg-card`
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${isDark ? "bg-muted" : "bg-muted"}`}
                >
                  {notif.type === "like" && <Heart className="h-5 w-5 text-primary-light" />}
                  {notif.type === "comment" && <MessageCircle className="h-5 w-5 text-blue-500" />}
                  {notif.type === "friend_request" && <UserPlus className="h-5 w-5 text-green-500" />}
                  {!["like", "comment", "friend_request"].includes(notif.type) && (
                    <Bell className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm ${notif.is_read ? "" : "font-semibold"} ${isDark ? "text-foreground" : "text-foreground"}`}
                  >
                    {notif.content}
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                    {formatDistanceToNow(new Date(notif.created_at), { addSuffix: true, locale: dateLocale })}
                  </p>
                </div>
                {!notif.is_read && <div className="h-3 w-3 rounded-full bg-pink-500 shrink-0 mt-1.5" />}
              </div>
            ))
          )}
        </div>

        {/* Mobile: Menu tab */}
        <div
          className={`px-4 md:px-6 py-3 space-y-3 max-w-2xl mx-auto ${mobileTab === "menu" ? "block lg:hidden" : "hidden"}`}
        >
          {user && userProfile && (
            <button
              onClick={() => handleShowProfile()}
              className={`w-full flex items-center gap-3 p-3 rounded-lg transition-colors ${isDark ? "bg-card hover:bg-muted" : "bg-card hover:bg-card"}`}
            >
              <Avatar className="h-12 w-12">
                <AvatarImage src={userProfile.avatar_url || ""} />
                <AvatarFallback
                  className={`text-lg font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                >
                  {(userProfile.full_name || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="text-left flex-1 min-w-0">
                <p className={`font-bold text-base truncate ${isDark ? "text-foreground" : "text-foreground"}`}>
                  {userProfile.full_name || user.email?.split("@")[0]}
                </p>
                <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>{T("menu.profile")}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {isClubMember && (
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-pink-500 text-white leading-none">
                    MiraiJC
                  </span>
                )}
                {isCurrentUserMod && (
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-blue-500 text-white leading-none">
                    Mod
                  </span>
                )}
              </div>
            </button>
          )}
          <div className={`rounded-lg overflow-hidden ${isDark ? "bg-card" : "bg-card"}`}>
            {[
              { icon: User, label: T("menu.profile"), onClick: () => handleShowProfile() },
              { 
                icon: UserCheck, 
                label: T("menu.friends"), 
                onClick: () => setMobileTab("friends"),
                showBadge: friendRequests.length > 0
              },
              { icon: Search, label: T("menu.findFriends"), onClick: () => setFriendSearchOpen(true) },
              { icon: ShoppingCart, label: T("menu.buyTickets"), onClick: () => navigate("/space/buy-tickets") },
              { icon: Ticket, label: T("menu.myTickets"), onClick: () => navigate("/space/my-tickets") },
              { icon: Gamepad2, label: "Quiz Minigame", onClick: () => navigate("/space/quiz") },
              { icon: Stamp, label: "Stamp Collect", onClick: () => navigate("/space/stamps") },
              { icon: Heart, label: T("menu.donate"), onClick: () => navigate("/donate") },
              { 
                customIcon: hoyoverseLogo, 
                label: "HoYoverse", 
                onClick: () => {
                  setActiveView(activeView === "hoyoverse" ? "feed" : "hoyoverse");
                  setMobileTab("home");
                }
              },
              { 
                customIcon: f1Logo, 
                label: "Formula 1", 
                onClick: () => {
                  setActiveView(activeView === "f1" ? "feed" : "f1");
                  setMobileTab("home");
                }
              },
              { 
                customIcon: wuwaLogo, 
                label: "Wuthering Waves",
                onClick: () => {
                  setActiveView(activeView === "wuwa" ? "feed" : "wuwa");
                  setMobileTab("home");
                }
              },
              { icon: Bot, label: "Discord", onClick: () => navigate("/discord") },
              ...(isClubMember
                ? [{ icon: ArrowRightLeft, label: T("menu.internalAccount"), onClick: () => navigate("/admin") }]
                : []),
              { icon: Home, label: T("menu.homepage"), onClick: () => navigate("/?from=space") },
            ].map((item, i) => (
              <button
                key={i}
                onClick={item.onClick}
                className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${isDark ? "text-foreground hover:bg-muted border-b border-border last:border-0" : "text-foreground hover:bg-card border-b border-border last:border-0"}`}
              >
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center relative ${isDark ? "bg-muted" : "bg-muted"}`}
                >
                  {item.customIcon ? (
                    <img src={item.customIcon} alt={item.label} className="h-4 w-4 object-contain rounded-full" />
                  ) : (
                    <item.icon className="h-4 w-4" />
                  )}
                  {item.showBadge && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-gray-900" />
                  )}
                </div>
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
          </div>
          <div className={`rounded-lg overflow-hidden ${isDark ? "bg-card" : "bg-card"}`}>
            <button
              onClick={toggleSpaceTheme}
              className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${isDark ? "text-foreground hover:bg-muted border-b border-border" : "text-foreground hover:bg-card border-b border-border"}`}
            >
              <div
                className={`h-8 w-8 rounded-lg flex items-center justify-center ${isDark ? "bg-muted" : "bg-muted"}`}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </div>
              <span className="text-sm font-medium">{isDark ? T("menu.lightMode") : T("menu.darkMode")}</span>
            </button>
            {/* Language selector */}
            <div className={`w-full px-4 py-3.5 transition-colors ${isDark ? "text-foreground border-b border-border" : "text-foreground border-b border-border"}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${isDark ? "bg-muted" : "bg-muted"}`}>
                  <Languages className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium">{T("menu.language")}</span>
              </div>
              <div className="flex gap-2 ml-11">
                {([["vi", "🇻🇳"], ["en", "🇬🇧"], ["ja", "🇯🇵"]] as const).map(([code, flag]) => (
                  <button
                    key={code}
                    onClick={() => setLanguage(code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      systemLang === code
                        ? isDark ? "bg-pink-500/20 text-primary-light ring-1 ring-pink-500/50" : "bg-pink-100 text-primary-light ring-1 ring-pink-300"
                        : isDark ? "bg-muted text-muted-foreground hover:bg-muted" : "bg-muted text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {flag} {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${isDark ? "text-red-400 hover:bg-muted" : "text-red-500 hover:bg-red-50"}`}
            >
              <div
                className={`h-8 w-8 rounded-lg flex items-center justify-center ${isDark ? "bg-red-500/10" : "bg-red-50"}`}
              >
                <LogOut className="h-4 w-4" />
              </div>
              <span className="text-sm font-medium">{T("menu.logout")}</span>
            </button>
          </div>
        </div>

        {/* Music Player Bar - sticky below header */}
        {user && (
          <div className="fixed top-[100px] md:top-[105px] lg:top-[53px] left-0 right-0 z-50">
            <MusicPlayer
              userId={user.id}
              isDark={isDark}
              visible={musicPlayerVisible}
              onToggle={() => setMusicPlayerVisible((v) => !v)}
            />
          </div>
        )}

        {/* Feed / Dashboard / Tickets content - always visible on desktop, only on home tab on mobile */}
        <div className={`${mobileTab !== "home" ? "hidden lg:block" : ""}`}>
          {activeView === "dashboard" && user && (
            <div className="px-3 py-4">
              <SpaceModDashboard isDark={isDark} userId={user.id} />
            </div>
          )}

          {(activeView === "feed" ||
            activeView === "hoyoverse" ||
            activeView === "f1" ||
            activeView === "manga" ||
            activeView === "wuwa" ||
            (activeView as string) === "event") && (
            <div
              className={`mx-auto px-0 md:px-4 lg:px-3 py-1 md:py-2 lg:py-3 max-w-2xl lg:max-w-[1280px] lg:space-y-0 lg:grid lg:grid-cols-[240px_1fr_260px] lg:gap-4 xl:grid-cols-[260px_1fr_280px] xl:gap-5`}
            >
              {/* LEFT SIDEBAR - Desktop/Tablet landscape */}
              <div className="hidden lg:flex flex-col min-w-0 w-[240px] xl:w-[260px] max-w-[240px] xl:max-w-[260px] space-y-2.5 sticky top-3 min-h-[calc(100vh-56px)] max-h-[calc(100vh-56px)] overflow-y-auto overflow-x-hidden scrollbar-thin px-2">
                {/* User Profile Card */}
                {user && userProfile && (
                  <div
                    className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                  >
                    <div className="flex items-center gap-3">
                      <button onClick={() => handleShowProfile()} className="cursor-pointer">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={userProfile.avatar_url || ""} />
                          <AvatarFallback
                            className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                          >
                            {(userProfile.full_name || user.email || "?")[0]?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`font-semibold text-sm truncate ${isDark ? "text-foreground" : "text-foreground"}`}>
                          {userProfile.full_name || user.email?.split("@")[0]}
                        </p>
                        {isClubMember && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none mt-0.5 ${isDark ? "bg-pink-500/20 text-primary-light border border-pink-500/30" : "bg-pink-100 text-primary-light border border-border"}`}
                          >
                            MiraiJC
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Nav */}
                <div
                  className={`rounded-lg p-2 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                >
                  <button
                    onClick={() => handleShowProfile()}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <User className="h-4 w-4" /> Profile
                  </button>
                  <button
                    onClick={() => setFriendSearchOpen(true)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <Search className="h-4 w-4" /> {T("menu.findFriends")}
                  </button>
                  <button
                    onClick={() => navigate("/space/buy-tickets")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <ShoppingCart className="h-4 w-4" /> {T("menu.buyTickets")}
                  </button>
                  <button
                    onClick={() => navigate("/space/my-tickets")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <Ticket className="h-4 w-4" /> {T("menu.myTickets")}
                  </button>
                  <button
                    onClick={() => navigate("/space/quiz")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-fuchsia-400 hover:bg-muted" : "text-fuchsia-600 hover:bg-fuchsia-50"}`}
                  >
                    <Gamepad2 className="h-4 w-4" /> Quiz Minigame
                  </button>
                  <button
                    onClick={() => navigate("/space/stamps")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-orange-400 hover:bg-muted" : "text-orange-600 hover:bg-orange-50"}`}
                  >
                    <Stamp className="h-4 w-4" /> Stamp Collect
                  </button>
                  <button
                    onClick={() => navigate("/donate")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-primary-light hover:bg-muted" : "text-primary-light hover:bg-pink-50"}`}
                  >
                    <Heart className="h-4 w-4" /> Donate
                  </button>
                  {isEventActive && (
                    <button
                      onClick={() => setActiveView((activeView as string) === "event" ? "feed" : "event")}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${(activeView as string) === "event" ? (isDark ? "bg-orange-500/20 text-orange-300" : "bg-orange-100 text-orange-700") : isDark ? "text-orange-400 hover:bg-muted" : "text-orange-500 hover:bg-orange-50"}`}
                    >
                      <Calendar className="h-4 w-4" /> 🏁 Mirai Grand Prix
                    </button>
                  )}
                  <button
                    onClick={() => setActiveView(activeView === "hoyoverse" ? "feed" : "hoyoverse")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeView === "hoyoverse" ? (isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-100 text-purple-700") : isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <img src={hoyoverseLogo} alt="HoYoverse" className="h-4 w-4 rounded-full object-cover" /> HoYoverse
                  </button>
                  <button
                    onClick={() => setActiveView(activeView === "f1" ? "feed" : "f1")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeView === "f1" ? (isDark ? "bg-red-500/20 text-red-300" : "bg-red-100 text-red-700") : isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <img src={f1Logo} alt="F1" className="h-4 w-4 object-contain" /> Formula 1
                  </button>
                  <button
                    onClick={() => setActiveView(activeView === "wuwa" ? "feed" : "wuwa")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeView === "wuwa" ? (isDark ? "bg-cyan-500/20 text-cyan-300" : "bg-cyan-100 text-cyan-700") : isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <img src={wuwaLogo} alt="WuWa" className="h-4 w-4 object-contain" /> Wuthering Waves
                  </button>
                  <button
                    onClick={() => setActiveView(activeView === "manga" ? "feed" : "manga")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeView === "manga" ? (isDark ? "bg-green-500/20 text-green-300" : "bg-green-100 text-green-700") : isDark ? "text-muted-foreground hover:bg-muted" : "text-foreground hover:bg-pink-50"}`}
                  >
                    <BookOpen className="h-4 w-4" /> Manga
                  </button>
                  <button
                    onClick={() => navigate("/discord")}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-indigo-400 hover:bg-muted" : "text-indigo-500 hover:bg-indigo-50"}`}
                  >
                    <Bot className="h-4 w-4" /> Discord
                  </button>
                  {isClubMember && (
                    <button
                      onClick={() => navigate("/admin")}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted" : "text-black hover:bg-pink-50"}`}
                    >
                      <ArrowRightLeft className="h-4 w-4" /> {T("menu.internalAccount")}
                    </button>
                  )}
                  <button
                    onClick={handleSignOut}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isDark ? "text-muted-foreground hover:bg-muted text-red-400" : "text-red-500 hover:bg-red-50"}`}
                  >
                    <LogOut className="h-4 w-4" /> {T("menu.logout")}
                  </button>
                </div>

                {/* Tag Filter */}
                <div
                  className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                >
                  <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                    🏷️ {T("sidebar.filter")}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setFilterTag(null)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                        filterTag === null
                          ? isDark
                            ? "bg-pink-900/40 text-primary-light ring-1 ring-pink-500/50"
                            : "bg-pink-100 text-primary-light ring-1 ring-pink-300"
                          : isDark
                            ? "bg-muted text-muted-foreground hover:bg-muted"
                            : "bg-muted text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {T("sidebar.allTags")}
                    </button>
                    {POST_TAGS.map((tag) => (
                      <button
                        key={tag.value}
                        onClick={() => setFilterTag(filterTag === tag.value ? null : tag.value)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                          filterTag === tag.value
                            ? `${isDark ? tag.darkColor : tag.color} ${isDark ? tag.darkTextColor : tag.textColor} ring-1 ring-current`
                            : `${isDark ? "bg-muted text-muted-foreground hover:bg-muted" : "bg-muted text-muted-foreground hover:bg-muted"}`
                        }`}
                      >
                        {tag.label}
                      </button>
                    ))}
                    {user && (
                      <TooltipProvider delayDuration={200}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              onClick={() => setShowSuggestTag(true)}
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                                isDark
                                  ? "bg-muted text-muted-foreground hover:bg-muted hover:text-primary-light"
                                  : "bg-muted text-muted-foreground hover:bg-muted hover:text-primary-light"
                              }`}
                            >
                              +
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" className="text-xs">
                            Đề xuất tag
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                </div>

                {/* Vouchers */}
                {user && (
                  <div
                    className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                  >
                    <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                      🎟️ {T("voucher.yourVouchers")}
                    </h3>
                    {userVouchers.length > 0 ? (
                      <div className="space-y-1.5">
                        {userVouchers.map((v: any) => (
                          <div
                            key={v.id}
                            className={`px-3 py-2 rounded-lg text-xs ${isDark ? "bg-green-500/10 border border-green-500/20" : "bg-green-50 border border-green-200"}`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`font-bold ${isDark ? "text-green-400" : "text-green-700"}`}>
                                {T("voucher.discount").replace("{0}", Number(v.discount_amount).toLocaleString(systemLang === "ja" ? "ja-JP" : systemLang === "en" ? "en-US" : "vi-VN"))}
                              </span>
                              <span
                                className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${isDark ? "bg-green-500/20 text-green-300" : "bg-green-100 text-green-600"}`}
                              >
                                {T("voucher.buyTicket")}
                              </span>
                            </div>
                            <p className={`text-xs mt-0.5 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                              {T("voucher.code")}: {v.code}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className={`text-xs text-center py-2 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                        {T("voucher.noVouchers")}
                      </p>
                    )}
                  </div>
                )}

                {/* Footer */}
                <p className={`text-xs text-center ${isDark ? "text-foreground" : "text-muted-foreground"}`}>
                  © {new Date().getFullYear()} MiraiJC
                </p>
              </div>

              {/* CENTER - Content */}
              <div className="space-y-2.5 md:space-y-3 min-w-0">
                {activeView === "feed" && (
                  <>
                    {/* Create Post */}
                    {user && (
                      <>
                        <div
                          onClick={() => setCreatePostOpen(true)}
                          className={`lg:rounded-lg p-2.5 md:p-3 flex items-center gap-2.5 md:gap-3 cursor-pointer transition-colors ${isDark ? "bg-card border-y lg:border border-border hover:bg-muted" : "bg-card border-y lg:border border-border lg:border-border lg:shadow-sm hover:bg-card"}`}
                        >
                          <Avatar className="h-9 w-9 md:h-10 md:w-10 shrink-0">
                            <AvatarImage src={userProfile?.avatar_url || ""} />
                            <AvatarFallback
                              className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                            >
                              {(userProfile?.full_name || "?")[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div
                            className={`flex-1 rounded-full border px-4 py-2 text-sm ${isDark ? "border-border text-muted-foreground" : "border-border text-muted-foreground"}`}
                          >
                            {userProfile?.full_name
                              ? systemLang === "en" ? `What's on your mind, ${userProfile.full_name}?`
                              : systemLang === "ja" ? `${userProfile.full_name}さん、何を考えていますか？`
                              : `${userProfile.full_name} ơi, bạn đang nghĩ gì?`
                              : T("post.whatsOnYourMind")}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className={`p-1.5 rounded ${isDark ? "text-green-400" : "text-green-500"}`}>
                              <ImageIcon className="h-5 w-5" />
                            </div>
                            <div className={`p-1.5 rounded ${isDark ? "text-red-400" : "text-red-500"}`}>
                              <Video className="h-5 w-5" />
                            </div>
                          </div>
                        </div>

                        <CreatePostDialog
                          open={createPostOpen}
                          onOpenChange={setCreatePostOpen}
                          userId={user.id}
                          userProfile={userProfile}
                          isDark={isDark}
                          onPostCreated={() => fetchPosts(0, false)}
                        />
                      </>
                    )}

                    {/* Posts */}
                    {loading ? (
                      <div className="flex justify-center py-12">
                        <FancySpinner className={`h-8 w-8 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
                      </div>
                    ) : posts.length === 0 ? (
                      <div className={`text-center py-12 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                        <p className="text-lg font-medium">{T("post.noPostsYet")}</p>
                      </div>
                    ) : (
                      posts
                        .filter((p) => !filterTag || (p.tags && p.tags.includes(filterTag)))
                        .map((post) => (
                          <div
                            key={post.id}
                            id={`post-${post.id}`}
                            className={`lg:rounded-lg overflow-hidden transition-all duration-300 ${isDark ? "bg-card border-y lg:border border-border" : "bg-card border-y lg:border border-border lg:border-border lg:shadow-sm"}`}
                          >
                            {/* Post Header */}
                            <div className="flex items-center gap-2.5 md:gap-3 px-3 md:px-4 pt-3 pb-1.5">
                              <button
                                onClick={() => handleShowProfile(post.user_id)}
                                className="cursor-pointer shrink-0"
                              >
                                <AvatarWithFrame
                                  src={post.profiles?.avatar_url}
                                  fallback={(post.profiles?.full_name || "?")[0]?.toUpperCase()}
                                  frame={(post.profiles as any)?.avatar_frame}
                                  size={40}
                                  isDark={isDark}
                                />
                              </button>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center flex-wrap gap-x-1">
                                  <button
                                    onClick={() => handleShowProfile(post.user_id)}
                                    className="cursor-pointer text-left"
                                  >
                                    <span className="font-semibold text-sm flex items-center gap-1.5">
                                      {post.profiles?.full_name || T("post.user")}
                                      {post.is_member && (
                                        <span
                                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light border border-pink-500/30" : "bg-pink-100 text-primary-light border border-border"}`}
                                        >
                                          MiraiJC
                                        </span>
                                      )}
                                      {post.is_moderator && (
                                        <span
                                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${isDark ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" : "bg-blue-100 text-blue-600 border border-blue-200"}`}
                                        >
                                          Moderator
                                        </span>
                                      )}
                                    </span>
                                  </button>
                                  {post.tagged_users && post.tagged_users.length > 0 && (
                                    <span className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                      {" cùng với "}
                                      {post.tagged_users.length <= 2 ? (
                                        post.tagged_users.map((t, i) => (
                                          <span key={t.id}>
                                            {i > 0 && " và "}
                                            <button
                                              onClick={() => handleShowProfile(t.id)}
                                              className={`font-semibold hover:underline ${isDark ? "text-foreground" : "text-foreground"}`}
                                            >
                                              {t.full_name || "Người dùng"}
                                            </button>
                                          </span>
                                        ))
                                      ) : (
                                        <>
                                          <button
                                            onClick={() => handleShowProfile(post.tagged_users![0].id)}
                                            className={`font-semibold hover:underline ${isDark ? "text-foreground" : "text-foreground"}`}
                                          >
                                            {post.tagged_users[0].full_name || "Người dùng"}
                                          </button>
                                          {" và "}
                                          <span className="font-medium">{post.tagged_users.length - 1} người khác</span>
                                        </>
                                      )}
                                    </span>
                                  )}
                                </div>
                                <p className={`text-xs flex items-center gap-1.5 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                  {post.is_pinned && !post.repost_of && (
                                    <span className={`inline-flex items-center gap-1 font-semibold ${isDark ? "text-yellow-400" : "text-yellow-600"}`}>
                                      <Pin className="h-3 w-3 fill-current" />
                                      Đã ghim
                                    </span>
                                  )}
                                  <span>{formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}</span>
                                </p>
                              </div>
                              {user && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className={`h-8 w-8 ${isDark ? "text-muted-foreground hover:bg-muted" : "text-muted-foreground hover:bg-pink-50"}`}
                                    >
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className={
                                      isDark ? "bg-card border-border" : "bg-card border-border shadow-lg"
                                    }
                                  >
                                    {user.id !== post.user_id && (
                                      <DropdownMenuItem
                                        onClick={() => setReportingPostId(post.id)}
                                        className={`cursor-pointer gap-2 ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-pink-50"}`}
                                      >
                                        <Flag className="h-3.5 w-3.5 text-orange-400" />
                                        {T("post.report")}
                                      </DropdownMenuItem>
                                    )}
                                    {user.id === post.user_id && !post.repost_of && (
                                      <DropdownMenuItem
                                        onClick={() => openEditPost(post)}
                                        className={`cursor-pointer gap-2 ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-pink-50"}`}
                                      >
                                        <Pencil className="h-3.5 w-3.5 text-blue-400" />
                                        {T("post.editPost")}
                                      </DropdownMenuItem>
                                    )}
                                    {(user.id === post.user_id || isCurrentUserMod || isAdmin) && (
                                      <DropdownMenuItem
                                        onClick={() => handleDeletePost(post.id)}
                                        className={`cursor-pointer gap-2 text-red-400 ${isDark ? "focus:bg-muted" : "focus:bg-pink-50"}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        {T("post.deletePost")}
                                      </DropdownMenuItem>
                                    )}
                                    {isAdmin && !post.repost_of && (
                                      <DropdownMenuItem
                                        onClick={() => handleTogglePin(post)}
                                        className={`cursor-pointer gap-2 ${isDark ? "text-foreground focus:bg-muted" : "text-foreground focus:bg-pink-50"}`}
                                      >
                                        {post.is_pinned ? (
                                          <>
                                            <PinOff className="h-3.5 w-3.5 text-yellow-500" />
                                            Bỏ ghim bài viết
                                          </>
                                        ) : (
                                          <>
                                            <Pin className="h-3.5 w-3.5 text-yellow-500" />
                                            Ghim bài viết
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>

                            {/* Repost indicator */}
                            {post.repost_of && (
                              <div
                                className={`px-3 pb-1 text-xs flex items-center gap-1 ${isDark ? "text-green-400" : "text-green-600"}`}
                              >
                                <Repeat2 className="h-3 w-3" /> {T("post.reposted")}
                              </div>
                            )}

                            {/* Caption for repost */}
                            {post.repost_of && post.repost_caption && (
                              <div className="px-3 pb-2">
                                <p className="text-sm whitespace-pre-wrap">{post.repost_caption}</p>
                              </div>
                            )}

                            {/* Embedded original post (for reposts) */}
                            {post.repost_of ? (
                              <div
                                className={`mx-3 mb-2 rounded-lg border overflow-hidden ${isDark ? "border-border bg-muted" : "border-border bg-card"}`}
                              >
                                {/* Original post header */}
                                <div className="flex items-center gap-2 p-2.5">
                                  <button
                                    onClick={() => handleShowProfile(post.repost_of!.user_id)}
                                    className="shrink-0"
                                  >
                                    <Avatar className="h-8 w-8">
                                      <AvatarImage src={post.repost_of.profiles?.avatar_url || ""} />
                                      <AvatarFallback
                                        className={`text-xs font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                                      >
                                        {(post.repost_of.profiles?.full_name || "?")[0]?.toUpperCase()}
                                      </AvatarFallback>
                                    </Avatar>
                                  </button>
                                  <div className="flex-1 min-w-0">
                                    <button
                                      onClick={() => handleShowProfile(post.repost_of!.user_id)}
                                      className="text-left"
                                    >
                                      <span className="font-semibold text-xs flex items-center gap-1">
                                        {post.repost_of.profiles?.full_name || "Người dùng"}
                                        {post.repost_of.is_member && (
                                          <span
                                            className={`inline-flex items-center px-1 py-0.5 rounded text-[8px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                                          >
                                            MiraiJC
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                    <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                      {formatDistanceToNow(new Date(post.repost_of.created_at), {
                                        addSuffix: true,
                                        locale: dateLocale,
                                      })}
                                    </p>
                                  </div>
                                </div>
                                {/* Original post content */}
                                {post.repost_of.content && (
                                  <div className="px-2.5 pb-1.5">
                                    <p className="text-sm whitespace-pre-wrap">
                                      {post.repost_of.content.length > 200
                                        ? post.repost_of.content.slice(0, 200) + "..."
                                        : post.repost_of.content}
                                    </p>
                                  </div>
                                )}
                                {post.repost_of.is_sensitive && !revealedSensitive.has(post.repost_of.id) ? (
                                  <div
                                    className={`mx-2.5 mb-2 rounded-lg flex flex-col items-center justify-center gap-2 py-8 ${isDark ? "bg-muted" : "bg-muted"}`}
                                  >
                                    <EyeOff className={`h-6 w-6 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`} />
                                    <p
                                      className={`text-xs font-semibold ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
                                    >
                                      {T("sensitive.title")}
                                    </p>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        setRevealedSensitive((prev) => {
                                          const n = new Set(prev);
                                          n.add(post.repost_of!.id);
                                          return n;
                                        })
                                      }
                                      className={`text-xs rounded-full ${isDark ? "border-border text-muted-foreground hover:bg-muted" : ""}`}
                                    >
                                      <Eye className="h-3.5 w-3.5 mr-1" /> {T("sensitive.view")}
                                    </Button>
                                  </div>
                                ) : (
                                  <div className="relative">
                                    {post.repost_of.is_polaroid ? (
                                      <PolaroidPostDisplay
                                        postId={post.repost_of.id}
                                        userId={user?.id || null}
                                        postAuthorId={post.repost_of.user_id}
                                        isDark={isDark}
                                        singleItemId={post.repost_polaroid_item_id || undefined}
                                        originalPostId={post.repost_of.id}
                                      />
                                    ) : (
                                      <FacebookMediaGrid
                                        urls={
                                          post.repost_of.media_urls && post.repost_of.media_urls.length > 0
                                            ? post.repost_of.media_urls
                                            : post.repost_of.image_url
                                              ? [post.repost_of.image_url]
                                              : []
                                        }
                                        isDark={isDark}
                                      />
                                    )}
                                    {post.repost_of.is_sensitive && revealedSensitive.has(post.repost_of.id) && (
                                      <button
                                        onClick={() =>
                                          setRevealedSensitive((prev) => {
                                            const n = new Set(prev);
                                            n.delete(post.repost_of!.id);
                                            return n;
                                          })
                                        }
                                        className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${isDark ? "bg-card text-muted-foreground hover:bg-card" : "bg-card/80 text-muted-foreground hover:bg-card"}`}
                                      >
                                        <EyeOff className="h-3 w-3 inline mr-1" />
                                        {T("sensitive.blur")}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                {/* Post Content */}
                                {post.content &&
                                  (() => {
                                    const MAX_LENGTH = 300;
                                    const isLong = post.content.length > MAX_LENGTH;
                                    const isExpanded = expandedPosts.has(post.id);
                                    const toggleExpand = () => {
                                      setExpandedPosts((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(post.id)) next.delete(post.id);
                                        else next.add(post.id);
                                        return next;
                                      });
                                    };
                                    const displayContent = showTranslation.has(post.id) && translatedPosts[post.id]
                                      ? translatedPosts[post.id]
                                      : post.content;
                                    return (
                                      <div className="px-3 pb-1.5">
                                        <p className="text-sm whitespace-pre-wrap">
                                          {isLong && !isExpanded
                                            ? displayContent.slice(0, MAX_LENGTH) + "..."
                                            : displayContent}
                                        </p>
                                        {isLong && (
                                          <button
                                            onClick={toggleExpand}
                                            className={`text-sm font-medium mt-1 ${isDark ? "text-primary-light hover:text-primary-light" : "text-primary-light hover:text-primary-light"}`}
                                          >
                                            {isExpanded ? T("post.collapse") : T("post.expandMore")}
                                          </button>
                                        )}
                                        {/* Translate button */}
                                        <button
                                          onClick={() => handleTranslatePost(post.id, post.content!)}
                                          disabled={translatingPosts.has(post.id)}
                                          className={`flex items-center gap-1 text-xs mt-1 ${isDark ? "text-blue-400 hover:text-blue-300" : "text-blue-500 hover:text-blue-600"} disabled:opacity-50`}
                                        >
                                          <Languages className="h-3 w-3" />
                                          {translatingPosts.has(post.id)
                                            ? T("post.translating")
                                            : showTranslation.has(post.id)
                                              ? T("post.showOriginal")
                                              : `${T("post.translateTo")} ${LANG_LABELS[systemLang] || "Tiếng Việt"}`}
                                        </button>
                                      </div>
                                    );
                                  })()}
                                {/* Link previews */}
                                {post.content && <LinkPreviewCard content={post.content} isDark={isDark} />}
                                {/* AI content notice */}
                                {post.is_ai_content && (
                                  <div
                                    className={`px-3 pb-1.5 text-xs italic ${isDark ? "text-purple-400" : "text-purple-500"}`}
                                  >
                                    {T("post.aiContent")}
                                  </div>
                                )}
                                {/* Post Tags */}
                                {post.tags && post.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1 px-3 pb-1.5">
                                    {post.tags.map((tagValue) => {
                                      const tag = getTagByValue(tagValue);
                                      if (!tag) return null;
                                      return (
                                        <span
                                          key={tagValue}
                                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${isDark ? `${tag.darkColor} ${tag.darkTextColor}` : `${tag.color} ${tag.textColor}`}`}
                                        >
                                          #{tag.label}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                                {/* Sensitive overlay or normal media */}
                                {post.is_sensitive && !revealedSensitive.has(post.id) ? (
                                  <div
                                    className={`relative flex flex-col items-center justify-center gap-2 py-12 ${isDark ? "bg-muted" : "bg-muted"}`}
                                  >
                                    <EyeOff className={`h-8 w-8 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`} />
                                    <p
                                      className={`text-sm font-semibold ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
                                    >
                                      {T("sensitive.title")}
                                    </p>
                                    <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                      {T("sensitive.warning")}
                                    </p>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        setRevealedSensitive((prev) => {
                                          const n = new Set(prev);
                                          n.add(post.id);
                                          return n;
                                        })
                                      }
                                      className={`mt-1 text-xs rounded-full ${isDark ? "border-border text-muted-foreground hover:bg-muted" : ""}`}
                                    >
                                      <Eye className="h-3.5 w-3.5 mr-1" /> {T("sensitive.view")}
                                    </Button>
                                  </div>
                                ) : (
                                  <div className="relative">
                                    {post.is_polaroid ? (
                                      <PolaroidPostDisplay
                                        postId={post.id}
                                        userId={user?.id || null}
                                        postAuthorId={post.user_id}
                                        isDark={isDark}
                                        onRepostItem={(itemId) => {
                                          setRepostingPost(post);
                                          setRepostCaption("");
                                          setRepostPolaroidItemId(itemId);
                                          setRepostDialogOpen(true);
                                        }}
                                      />
                                    ) : (
                                      <FacebookMediaGrid
                                        urls={
                                          post.media_urls && post.media_urls.length > 0
                                            ? post.media_urls
                                            : post.image_url
                                              ? [post.image_url]
                                              : []
                                        }
                                        isDark={isDark}
                                      />
                                    )}
                                    {post.is_sensitive && revealedSensitive.has(post.id) && (
                                      <button
                                        onClick={() =>
                                          setRevealedSensitive((prev) => {
                                            const n = new Set(prev);
                                            n.delete(post.id);
                                            return n;
                                          })
                                        }
                                        className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${isDark ? "bg-card text-muted-foreground hover:bg-card" : "bg-card/80 text-muted-foreground hover:bg-card"}`}
                                      >
                                        <EyeOff className="h-3 w-3 inline mr-1" />
                                        {T("sensitive.blur")}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </>
                            )}

                            {/* Actions */}
                            <div
                              className={`flex items-center gap-1 px-3 py-1.5 border-t ${isDark ? "border-border" : "border-pink-50"}`}
                            >
                              <TooltipProvider delayDuration={300}>
                                <Tooltip
                                  onOpenChange={(open) => {
                                    if (open && post.likes_count > 0) fetchPostLikers(post.id);
                                  }}
                                >
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className={`gap-1.5 ${post.is_liked ? "text-primary-light" : isDark ? "text-muted-foreground hover:text-primary-light" : "text-muted-foreground hover:text-primary-light"}`}
                                      onClick={() => handleLike(post.id, post.is_liked)}
                                    >
                                      <Heart className={`h-4 w-4 ${post.is_liked ? "fill-pink-500" : ""}`} />
                                      <span className="text-xs">{post.likes_count || ""}</span>
                                    </Button>
                                  </TooltipTrigger>
                                  {post.likes_count > 0 && (
                                    <TooltipContent
                                      side="top"
                                      className={`text-xs max-w-[200px] ${isDark ? "bg-muted text-foreground border-border" : ""}`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          fetchPostLikers(post.id);
                                          setLikersDialogPostId(post.id);
                                        }}
                                        className="text-left hover:underline"
                                      >
                                        {getLikersText(post.id) || "Đang tải..."}
                                        <span className={`block text-xs mt-0.5 ${isDark ? "text-primary-light" : "text-primary-light"}`}>
                                          Xem tất cả
                                        </span>
                                      </button>
                                    </TooltipContent>
                                  )}
                                </Tooltip>
                              </TooltipProvider>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`gap-1.5 ${isDark ? "text-muted-foreground hover:text-muted-foreground" : "text-muted-foreground hover:text-muted-foreground"}`}
                                onClick={() => toggleComments(post.id)}
                              >
                                <MessageCircle className="h-4 w-4" />
                                <span className="text-xs">{post.comments_count || ""}</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`gap-1.5 ${isDark ? "text-muted-foreground hover:text-green-400" : "text-muted-foreground hover:text-green-600"}`}
                                onClick={() => {
                                  setRepostingPost(post);
                                  setRepostCaption("");
                                  setRepostDialogOpen(true);
                                }}
                              >
                                <Repeat2 className="h-4 w-4" />
                                <span className="text-xs">{post.reposts_count || ""}</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`gap-1.5 ${isDark ? "text-muted-foreground hover:text-blue-400" : "text-muted-foreground hover:text-blue-600"}`}
                                onClick={() => handleShare(post.repost_of || post)}
                              >
                                <Share2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))
                    )}

                    {/* Infinite scroll trigger */}
                    <div ref={loadMoreRef} className="py-4 flex justify-center">
                      {loadingMore && (
                        <FancySpinner className={`h-6 w-6 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
                      )}
                      {!hasMore && posts.length > 0 && (
                        <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                          {T("post.allPostsShown")}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {/* Desktop: HoYoverse in center column */}
                {activeView === "hoyoverse" && (
                  <div className="hidden lg:block">
                    <SpaceHoyoverseTab isDark={isDark} />
                  </div>
                )}

                {activeView === "f1" && (
                  <div className="hidden lg:block">
                    <SpaceF1Tab isDark={isDark} />
                  </div>
                )}

                {activeView === "manga" && (
                  <div className="hidden lg:block">
                    <SpaceMangaTab isDark={isDark} />
                  </div>
                )}

                {activeView === "wuwa" && (
                  <div className="hidden lg:block">
                    <SpaceWutheringWavesTab isDark={isDark} />
                  </div>
                )}

                {(activeView as string) === "event" && user && (
                  <div className="hidden lg:block">
                    <SpaceEventTab isDark={isDark} userId={user.id} />
                  </div>
                )}
              </div>
              {/* End center column */}

              {/* RIGHT SIDEBAR - Desktop/Tablet landscape */}
              <div className="hidden lg:flex flex-col min-w-0 w-[260px] xl:w-[280px] max-w-[260px] xl:max-w-[280px] space-y-2.5 sticky top-3 min-h-[calc(100vh-56px)] max-h-[calc(100vh-56px)] overflow-y-auto overflow-x-hidden scrollbar-thin px-2">
                {/* Online Friends / Recent Chats */}
                <div
                  className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                >
                  <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                    <MessageSquare className="h-3.5 w-3.5 inline mr-1" />
                    {T("sidebar.contacts")}
                  </h3>
                  {msgFriends.length === 0 ? (
                    <div>
                      <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>{T("sidebar.noMessages")}</p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {msgFriends.slice(0, 8).map((friend) => (
                        <button
                          key={friend.id}
                          onClick={() => openChatFromDropdown(friend)}
                          className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg transition-colors ${isDark ? "hover:bg-muted" : "hover:bg-pink-50"}`}
                        >
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarImage src={friend.avatar_url || ""} />
                            <AvatarFallback
                              className={`text-xs ${isDark ? "bg-muted text-muted-foreground" : "bg-pink-50 text-primary-light"}`}
                            >
                              {(friend.full_name || "?")[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0 text-left">
                            <p className={`text-xs font-medium truncate ${isDark ? "text-foreground" : "text-foreground"}`}>
                              {friend.full_name || friend.email.split("@")[0]}
                            </p>
                            {friend.last_message && (
                              <p className={`text-xs truncate ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                {friend.last_message}
                              </p>
                            )}
                          </div>
                          {(friend.unread_count || 0) > 0 && (
                            <span className="h-4 min-w-[16px] rounded-full bg-pink-500 text-white text-xs font-bold flex items-center justify-center px-1">
                              {friend.unread_count}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Friends & Requests */}
                <div
                  className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                >
                  <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                    <UserCheck className="h-3.5 w-3.5 inline mr-1" />
                    {T("friends.count")} ({friendsList.length})
                  </h3>

                  {/* Friend Requests sub-section */}
                  {friendRequests.length > 0 && (
                    <div className={`mb-2 pb-2 ${isDark ? "border-b border-border" : "border-b border-border"}`}>
                      <p
                        className={`text-xs font-semibold uppercase  mb-1.5 ${isDark ? "text-yellow-400" : "text-orange-500"}`}
                      >
                        <UserPlus className="h-3 w-3 inline mr-0.5" />
                        {T("friends.requestCount")} ({friendRequests.length})
                      </p>
                      <div className="space-y-2">
                        {friendRequests.slice(0, 5).map((req) => (
                          <div key={req.id} className="flex items-center gap-2">
                            <button onClick={() => handleShowProfile(req.id)} className="shrink-0">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={req.avatar_url || ""} />
                                <AvatarFallback
                                  className={`text-xs ${isDark ? "bg-muted text-muted-foreground" : "bg-pink-50 text-primary-light"}`}
                                >
                                  {(req.full_name || "?")[0]?.toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                            </button>
                            <div className="flex-1 min-w-0">
                              <p
                                className={`text-xs font-medium truncate text-left ${isDark ? "text-foreground" : "text-foreground"}`}
                              >
                                {req.full_name || req.email.split("@")[0]}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleAcceptRequest(req.friendship_id, req.requester_id)}
                                disabled={friendActionLoading === req.requester_id}
                                className={`h-6 w-6 p-0 ${isDark ? "text-green-400 hover:bg-muted" : "text-green-500 hover:bg-green-50"}`}
                              >
                                {friendActionLoading === req.requester_id ? (
                                  <FancySpinner className="h-3 w-3" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeclineRequest(req.friendship_id, req.requester_id)}
                                disabled={friendActionLoading === req.requester_id}
                                className={`h-6 w-6 p-0 ${isDark ? "text-muted-foreground hover:text-red-400 hover:bg-muted" : "text-muted-foreground hover:text-red-500 hover:bg-red-50"}`}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Friends list */}
                  {friendsList.length === 0 ? (
                    <p className={`text-xs text-center py-2 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      {T("friends.noFriendsShort")}
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {friendsList.slice(0, 8).map((friend) => (
                        <div key={friend.id} className="flex items-center gap-2">
                          <button onClick={() => handleShowProfile(friend.id)} className="shrink-0">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={friend.avatar_url || ""} />
                              <AvatarFallback
                                className={`text-xs ${isDark ? "bg-muted text-muted-foreground" : "bg-pink-50 text-primary-light"}`}
                              >
                                {(friend.full_name || "?")[0]?.toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                          </button>
                          <div className="flex-1 min-w-0">
                            <button onClick={() => handleShowProfile(friend.id)} className="block">
                              <p
                                className={`text-xs font-medium truncate text-left ${isDark ? "text-foreground" : "text-foreground"}`}
                              >
                                {friend.full_name || friend.email.split("@")[0]}
                              </p>
                            </button>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const chatFriend: ChatFriend = {
                                id: friend.id,
                                full_name: friend.full_name,
                                avatar_url: friend.avatar_url,
                                email: friend.email,
                              };
                              const exists = openChats.find((c) => c.friend.id === friend.id);
                              if (!exists) setOpenChats((prev) => [...prev, { friend: chatFriend, minimized: false }]);
                              else
                                setOpenChats((prev) =>
                                  prev.map((c) => (c.friend.id === friend.id ? { ...c, minimized: false } : c)),
                                );
                            }}
                            className={`h-6 w-6 p-0 shrink-0 ${isDark ? "text-muted-foreground hover:text-primary-light hover:bg-muted" : "text-muted-foreground hover:text-primary-light hover:bg-pink-50"}`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Suggested Friends */}
                {suggestedFriends.length > 0 && (
                  <div
                    className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                  >
                    <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                      <UserPlus className="h-3.5 w-3.5 inline mr-1" />
                       {T("friends.suggestions")}
                    </h3>
                    <div className="space-y-2">
                      {suggestedFriends.map((sf) => {
                        const mutualText =
                          sf.mutualNames.length === 0
                            ? null
                            : sf.mutualNames.length <= 2
                              ? `Bạn chung: ${sf.mutualNames.join(", ")}`
                              : `Bạn chung: ${sf.mutualNames[0]}, ${sf.mutualNames[1]} và ${sf.mutualNames.length - 2} người khác`;
                        return (
                          <div key={sf.id} className="flex items-center gap-2">
                            <button onClick={() => handleShowProfile(sf.id)} className="shrink-0">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={sf.avatar_url || ""} />
                                <AvatarFallback
                                  className={`text-xs ${isDark ? "bg-muted text-muted-foreground" : "bg-pink-50 text-primary-light"}`}
                                >
                                  {(sf.full_name || "?")[0]?.toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                            </button>
                            <div className="flex-1 min-w-0">
                              <button onClick={() => handleShowProfile(sf.id)} className="block">
                                <p
                                  className={`text-xs font-medium truncate text-left ${isDark ? "text-foreground" : "text-foreground"}`}
                                >
                                  {sf.full_name || "Người dùng"}
                                </p>
                              </button>
                              {mutualText && (
                                <p className={`text-xs truncate ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                                  {mutualText}
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className={`h-7 w-7 p-0 shrink-0 ${isDark ? "text-primary-light hover:bg-muted" : "text-primary-light hover:bg-pink-50"}`}
                              onClick={() => sendFriendRequest(sf.id)}
                              disabled={sf.sending}
                            >
                              {sf.sending ? (
                                <FancySpinner className="h-3.5 w-3.5" />
                              ) : (
                                <UserPlus className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {suggestedFriends.length === 0 && (
                  <div
                    className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                  >
                    <h3 className={`text-xs font-semibold mb-2 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                      <UserPlus className="h-3.5 w-3.5 inline mr-1" />
                      {T("friends.suggestions")}
                    </h3>
                    <p className={`text-xs text-center py-2 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      {T("friends.noSuggestions")}
                    </p>
                  </div>
                )}

                <div
                  className={`rounded-lg p-3 transition-colors ${isDark ? "bg-card border border-border" : "bg-card border border-border shadow-sm"}`}
                >
                  <h3 className={`text-xs font-semibold mb-1.5 ${isDark ? "text-muted-foreground" : "text-foreground"}`}>
                    📊 {T("stats.title")}
                  </h3>
                  <div className="space-y-2">
                    <div className={`flex justify-between text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      <span>{T("stats.postsToday")}</span>
                      <span className="font-semibold">
                        {
                          posts.filter((p) => {
                            const today = new Date();
                            const postDate = new Date(p.created_at);
                            return postDate.toDateString() === today.toDateString();
                          }).length
                        }
                      </span>
                    </div>
                    <div className={`flex justify-between text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      <span>{T("stats.totalPosts")}</span>
                      <span className="font-semibold">{posts.length}</span>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <p className={`text-xs text-center ${isDark ? "text-foreground" : "text-muted-foreground"}`}>
                  © {new Date().getFullYear()} MiraiJC
                </p>
              </div>
            </div>
          )}
        </div>
        {/* End feed/dashboard wrapper */}

        {/* Friend Search Dialog */}
        {user && (
          <FriendSearchDialog
            open={friendSearchOpen}
            onOpenChange={setFriendSearchOpen}
            userId={user.id}
            isDark={isDark}
          />
        )}
        {user && (
          <SpaceChatDialog userId={user.id} isDark={isDark} openChats={openChats} onOpenChatsChange={setOpenChats} />
        )}

        {/* Comments Dialog */}
        <Dialog
          open={!!commentPostId}
          onOpenChange={(open) => {
            if (!open) {
              setCommentPostId(null);
              setReplyingTo(null);
            }
          }}
        >
          <DialogContent
            className={`max-w-md max-h-[70vh] flex flex-col ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
          >
            <DialogHeader>
              <DialogTitle className={isDark ? "text-foreground" : "text-foreground"}>Bình luận</DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {commentPostId &&
                (comments[commentPostId] || []).map((c) => (
                  <div key={c.id} className="space-y-1">
                    {renderComment(c, 0)}
                  </div>
                ))}
              {commentPostId && (comments[commentPostId] || []).length === 0 && (
                <p className={`text-sm text-center py-4 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                  Chưa có bình luận nào
                </p>
              )}
            </div>
            {user && commentPostId && (
              <div className={`pt-3 border-t ${isDark ? "border-border" : "border-pink-50"}`}>
                {replyingTo && (
                  <div
                    className={`flex items-center justify-between mb-2 px-1 text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}
                  >
                    <span>
                      Đang trả lời <strong>{replyingTo.name}</strong>
                    </span>
                    <button onClick={() => setReplyingTo(null)} className="hover:text-primary-light">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <div className="flex gap-2 items-center">
                  <input
                    className={`flex-1 rounded-full px-3 py-1.5 text-sm outline-none ${isDark ? "bg-muted text-foreground placeholder:text-muted-foreground" : "bg-pink-50 text-foreground placeholder:text-muted-foreground"}`}
                    placeholder={replyingTo ? "Viết trả lời..." : "Viết bình luận..."}
                    value={commentInputs[commentPostId] || ""}
                    onChange={(e) => setCommentInputs((prev) => ({ ...prev, [commentPostId]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleComment(commentPostId)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`h-8 w-8 ${isDark ? "text-primary-light" : "text-primary-light"}`}
                    disabled={commentLoading[commentPostId] || !commentInputs[commentPostId]?.trim()}
                    onClick={() => handleComment(commentPostId)}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
      {/* Friend Request Profile Popup */}
      <Dialog
        open={showProfile}
        onOpenChange={(open) => {
          setShowProfile(open);
        }}
      >
        <DialogContent className={`max-w-sm ${isDark ? "bg-card border-border text-foreground" : "bg-card"}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? "text-foreground" : ""}>Yêu cầu kết bạn</DialogTitle>
          </DialogHeader>
          {viewProfileUser && (
            <div className="flex flex-col items-center gap-3 pb-2">
              <Avatar className="h-20 w-20">
                <AvatarImage src={viewProfileUser.avatar_url || ""} />
                <AvatarFallback
                  className={`text-2xl font-bold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                >
                  {(viewProfileUser.full_name || viewProfileUser.email || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-2">
                <h2 className={`text-lg font-bold ${isDark ? "text-foreground" : "text-foreground"}`}>
                  {viewProfileUser.full_name || viewProfileUser.email.split("@")[0]}
                </h2>
                {viewProfileUser.is_member && (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-primary-light border border-pink-500/30" : "bg-pink-100 text-primary-light border border-border"}`}
                  >
                    MiraiJC
                  </span>
                )}
              </div>
              <p className={`text-sm ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>{viewProfileUser.email}</p>

              {/* Friendship action */}
              {user && viewProfileUser.id !== user.id && (
                <div className="flex items-center gap-2 mt-2">
                  {viewProfileFriendship?.status === "pending" && viewProfileFriendship.direction === "received" ? (
                    <>
                      <Button
                        size="sm"
                        onClick={handleProfileFriendAction}
                        className={`${isDark ? "bg-green-600 hover:bg-green-700" : "bg-green-500 hover:bg-green-600"} text-white`}
                      >
                        <UserCheck className="h-4 w-4 mr-1.5" />
                        Chấp nhận
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await supabase
                            .from("friendships")
                            .delete()
                            .or(`and(requester_id.eq.${viewProfileUser.id},addressee_id.eq.${user.id})`);
                          setViewProfileFriendship(null);
                          toast({ title: "Đã từ chối lời mời kết bạn" });
                        }}
                        className={isDark ? "border-border text-muted-foreground hover:bg-muted" : ""}
                      >
                        <X className="h-4 w-4 mr-1.5" />
                        Từ chối
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={handleProfileFriendAction}
                      variant={viewProfileFriendship?.status === "accepted" ? "outline" : "default"}
                      className={
                        !viewProfileFriendship
                          ? `${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`
                          : viewProfileFriendship.status === "pending" && viewProfileFriendship.direction === "sent"
                            ? `${isDark ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"} cursor-default`
                            : `${isDark ? "border-border text-muted-foreground hover:bg-muted" : ""}`
                      }
                      disabled={
                        viewProfileFriendship?.status === "pending" && viewProfileFriendship.direction === "sent"
                      }
                    >
                      {!viewProfileFriendship && (
                        <>
                          <UserPlus className="h-4 w-4 mr-1.5" />
                          Kết bạn
                        </>
                      )}
                      {viewProfileFriendship?.status === "pending" && viewProfileFriendship.direction === "sent" && (
                        <>
                          <Clock className="h-4 w-4 mr-1.5" />
                          Đã gửi
                        </>
                      )}
                      {viewProfileFriendship?.status === "accepted" && (
                        <>
                          <UserCheck className="h-4 w-4 mr-1.5" />
                          Bạn bè
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}

              {/* View full profile link */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowProfile(false);
                  navigate(`/space/profile/${viewProfileUser.id}`);
                }}
                className={`mt-2 text-xs ${isDark ? "text-primary-light hover:bg-muted" : "text-primary-light hover:bg-pink-50"}`}
              >
                Xem trang cá nhân đầy đủ →
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Report Dialog */}
      <Dialog
        open={!!reportingPostId}
        onOpenChange={(open) => {
          if (!open) {
            setReportingPostId(null);
            setReportReason("");
            setReportDetails("");
          }
        }}
      >
        <DialogContent
          className={`max-w-md ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
        >
          <DialogHeader>
            <DialogTitle className={isDark ? "text-foreground" : "text-foreground"}>Báo cáo bài viết</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className={`text-xs ${isDark ? "text-muted-foreground" : "text-foreground"}`}>Lý do *</Label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className={`w-full mt-1 rounded-lg border p-2 text-sm ${isDark ? "bg-muted border-border text-foreground" : "bg-card border-border text-foreground"}`}
              >
                <option value="">Chọn lý do</option>
                <option value="Spam">Spam</option>
                <option value="Nội dung không phù hợp">Nội dung không phù hợp</option>
                <option value="Quấy rối">Quấy rối</option>
                <option value="Thông tin sai lệch">Thông tin sai lệch</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
            <div>
              <Label className={`text-xs ${isDark ? "text-muted-foreground" : "text-foreground"}`}>Chi tiết (tùy chọn)</Label>
              <Textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Mô tả thêm..."
                className={`mt-1 text-sm ${isDark ? "bg-muted border-border" : "border-border"}`}
                rows={3}
              />
            </div>
            <Button
              onClick={handleReportPost}
              disabled={!reportReason || submittingReport}
              className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
            >
              {submittingReport ? <FancySpinner className="h-4 w-4 mr-2" /> : <Flag className="h-4 w-4 mr-2" />}
              Gửi báo cáo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Comment Report Dialog */}
      <Dialog
        open={!!reportingCommentId}
        onOpenChange={(open) => {
          if (!open) {
            setReportingCommentId(null);
            setCommentReportReason("");
          }
        }}
      >
        <DialogContent
          className={`max-w-md ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
        >
          <DialogHeader>
            <DialogTitle className={isDark ? "text-foreground" : "text-foreground"}>Báo cáo bình luận</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className={`text-xs ${isDark ? "text-muted-foreground" : "text-foreground"}`}>Lý do *</Label>
              <select
                value={commentReportReason}
                onChange={(e) => setCommentReportReason(e.target.value)}
                className={`w-full mt-1 rounded-lg border p-2 text-sm ${isDark ? "bg-muted border-border text-foreground" : "bg-card border-border text-foreground"}`}
              >
                <option value="">Chọn lý do</option>
                <option value="Spam">Spam</option>
                <option value="Nội dung không phù hợp">Nội dung không phù hợp</option>
                <option value="Quấy rối">Quấy rối</option>
                <option value="Ngôn từ thù ghét">Ngôn từ thù ghét</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
            <Button
              onClick={handleReportComment}
              disabled={!commentReportReason}
              className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
            >
              <Flag className="h-4 w-4 mr-2" />
              Gửi báo cáo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={repostDialogOpen}
        onOpenChange={(open) => {
          setRepostDialogOpen(open);
          if (!open) {
            setRepostingPost(null);
      setRepostPolaroidItemId(null);
            setRepostCaption("");
          }
        }}
      >
        <DialogContent
          className={`max-w-md ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
        >
          <DialogHeader>
            <DialogTitle className={isDark ? "text-foreground" : "text-foreground"}>
              <div className="flex items-center gap-2">
                <Repeat2 className="h-5 w-5 text-green-500" />
                Repost bài viết
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              value={repostCaption}
              onChange={(e) => setRepostCaption(e.target.value)}
              placeholder="Thêm bình luận của bạn (tùy chọn)..."
              className={`text-sm ${isDark ? "bg-muted border-border text-foreground placeholder:text-muted-foreground" : "border-border text-foreground"}`}
              rows={3}
            />
            {/* Preview of original post */}
            {repostingPost && (
              <div
                className={`rounded-lg border overflow-hidden ${isDark ? "border-border bg-muted" : "border-border bg-card"}`}
              >
                <div className="flex items-center gap-2 p-2.5">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={(repostingPost.repost_of || repostingPost).profiles?.avatar_url || ""} />
                    <AvatarFallback
                      className={`text-xs font-semibold ${isDark ? "bg-pink-900/50 text-primary-light" : "bg-pink-100 text-primary-light"}`}
                    >
                      {((repostingPost.repost_of || repostingPost).profiles?.full_name || "?")[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-xs font-semibold">
                      {(repostingPost.repost_of || repostingPost).profiles?.full_name || "Người dùng"}
                    </p>
                    <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                      {formatDistanceToNow(new Date((repostingPost.repost_of || repostingPost).created_at), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </p>
                  </div>
                </div>
                {(repostingPost.repost_of || repostingPost).content && (
                  <p className="px-2.5 pb-2 text-xs text-muted-foreground line-clamp-3">
                    {(repostingPost.repost_of || repostingPost).content}
                  </p>
                )}
              </div>
            )}
            <Button
              onClick={handleRepost}
              disabled={submittingRepost}
              className={`w-full ${isDark ? "bg-green-600 hover:bg-green-700" : "bg-green-500 hover:bg-green-600"} text-white`}
            >
              {submittingRepost ? (
                <FancySpinner className="h-4 w-4 mr-2" />
              ) : (
                <Repeat2 className="h-4 w-4 mr-2" />
              )}
              Repost
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Edit Post Dialog */}
      <Dialog
        open={!!editingPost}
        onOpenChange={(open) => {
          if (!open) setEditingPost(null);
        }}
      >
        <DialogContent
          className={`max-w-lg ${isDark ? "bg-card border-border text-foreground" : "bg-card border-border"}`}
        >
          <DialogHeader>
            <DialogTitle className={isDark ? "text-foreground" : "text-foreground"}>
              <div className="flex items-center gap-2">
                <Pencil className="h-5 w-5 text-blue-400" />
                Chỉnh sửa bài viết
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className={`text-xs ${isDark ? "text-muted-foreground" : "text-foreground"}`}>Nội dung</Label>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Viết gì đó..."
                className={`mt-1 text-sm min-h-[100px] ${isDark ? "bg-muted border-border" : "border-border"}`}
                rows={4}
              />
            </div>
            <div>
              <Label className={`text-xs ${isDark ? "text-muted-foreground" : "text-foreground"}`}>Tags *</Label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {POST_TAGS.map((tag) => {
                  const isSelected = editTags.includes(tag.value);
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      onClick={() => {
                        setEditTags((prev) =>
                          isSelected ? prev.filter((t) => t !== tag.value) : [...prev, tag.value],
                        );
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                        isSelected
                          ? `${tag.color} ring-2 ring-offset-1 ${isDark ? "ring-offset-gray-900" : "ring-offset-white"} ring-current`
                          : isDark
                            ? "bg-muted text-muted-foreground hover:bg-muted"
                            : "bg-muted text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {editingPost?.media_urls && editingPost.media_urls.length > 0 && (
              <p className={`text-xs ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                📎 {editingPost.media_urls.length} media đính kèm (không thể thay đổi)
              </p>
            )}
            <Button
              onClick={handleSaveEdit}
              disabled={savingEdit || editTags.length === 0}
              className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
            >
              {savingEdit ? <FancySpinner className="h-4 w-4 mr-2" /> : <Check className="h-4 w-4 mr-2" />}
              Lưu thay đổi
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {user && (
        <SuggestTagDialog open={showSuggestTag} onOpenChange={setShowSuggestTag} isDark={isDark} userId={user.id} />
      )}
      <Dialog open={!!likersDialogPostId} onOpenChange={(o) => !o && setLikersDialogPostId(null)}>
        <DialogContent className={isDark ? "bg-card border-border text-foreground" : ""}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-4 w-4 fill-pink-500 text-primary-light" />
              Người đã thích bài viết
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto -mx-2">
            {(() => {
              const list = likersDialogPostId ? postLikers[likersDialogPostId] : undefined;
              if (!list) {
                return (
                  <div className="flex justify-center py-6">
                    <FancySpinner className={`h-5 w-5 ${isDark ? "text-primary-light" : "text-primary-light"}`} />
                  </div>
                );
              }
              if (list.length === 0) {
                return (
                  <p className={`text-sm text-center py-6 ${isDark ? "text-muted-foreground" : "text-muted-foreground"}`}>
                    Chưa có ai thích bài này
                  </p>
                );
              }
              return (
                <ul className="flex flex-col">
                  {list.map((u) => (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setLikersDialogPostId(null);
                          navigate(`/space/profile/${u.id}`);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${isDark ? "hover:bg-muted" : "hover:bg-muted"}`}
                      >
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={u.avatar_url || ""} />
                          <AvatarFallback className={isDark ? "bg-muted text-muted-foreground" : "bg-muted text-muted-foreground"}>
                            {u.full_name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium truncate">{u.full_name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MiraiSpace;
