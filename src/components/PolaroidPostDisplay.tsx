import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, X, Heart, Repeat2, Share2, MessageCircle, Send, Pencil, Check, Reply, ExternalLink, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useDeviceInfo } from "@/hooks/useDeviceInfo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

import { useNavigate } from "react-router-dom";

interface PolaroidItem {
  id: string;
  image_url: string;
  caption: string | null;
  display_order: number;
  likes_count: number;
  reposts_count: number;
  shares_count: number;
  is_liked: boolean;
  is_reposted: boolean;
  comments_count: number;
}

interface PolaroidComment {
  id: string;
  item_id: string;
  user_id: string;
  content: string;
  parent_id: string | null;
  created_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
}

interface PolaroidPostDisplayProps {
  postId: string;
  userId: string | null;
  postAuthorId?: string | null;
  isDark: boolean;
  onRepostItem?: (itemId: string) => void;
  singleItemId?: string;
  originalPostId?: string;
}

const PolaroidPostDisplay = ({ postId, userId, postAuthorId, isDark, onRepostItem, singleItemId, originalPostId }: PolaroidPostDisplayProps) => {
  const { toast } = useToast();
  const deviceInfo = useDeviceInfo();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [items, setItems] = useState<PolaroidItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [comments, setComments] = useState<PolaroidComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [editingCaption, setEditingCaption] = useState(false);
  const [editCaptionText, setEditCaptionText] = useState("");
  const [savingCaption, setSavingCaption] = useState(false);
  const [gridEditingItemId, setGridEditingItemId] = useState<string | null>(null);
  const [gridEditText, setGridEditText] = useState("");
  const [gridSaving, setGridSaving] = useState(false);
  const [mobileDetailExpanded, setMobileDetailExpanded] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const isAuthor = userId && postAuthorId && userId === postAuthorId;

  const handleSaveCaption = async () => {
    if (selectedIndex === null) return;
    const item = items[selectedIndex];
    setSavingCaption(true);
    const newCaption = editCaptionText.trim() || null;
    await (supabase.from("polaroid_items") as any).update({ caption: newCaption }).eq("id", item.id);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, caption: newCaption } : i));
    setEditingCaption(false);
    setSavingCaption(false);
    toast({ title: "Đã cập nhật caption!" });
  };

  const handleGridSaveCaption = async (itemId: string) => {
    setGridSaving(true);
    const newCaption = gridEditText.trim() || null;
    await (supabase.from("polaroid_items") as any).update({ caption: newCaption }).eq("id", itemId);
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, caption: newCaption } : i));
    setGridEditingItemId(null);
    setGridSaving(false);
    toast({ title: "Đã cập nhật caption!" });
  };

  const fetchItems = useCallback(async () => {
    const { data: rawItems } = await supabase
      .from("polaroid_items")
      .select("id, image_url, caption, display_order")
      .eq("post_id", postId)
      .order("display_order");

    if (!rawItems || rawItems.length === 0) { setItems([]); setLoading(false); return; }

    const itemIds = rawItems.map(i => i.id);

    const [likesRes, repostsRes, sharesRes, commentsRes, userLikesRes, userRepostsRes] = await Promise.all([
      supabase.from("polaroid_item_likes").select("item_id").in("item_id", itemIds),
      supabase.from("polaroid_item_reposts").select("item_id").in("item_id", itemIds),
      supabase.from("polaroid_item_shares").select("item_id").in("item_id", itemIds),
      supabase.from("polaroid_item_comments").select("item_id").in("item_id", itemIds),
      userId ? supabase.from("polaroid_item_likes").select("item_id").in("item_id", itemIds).eq("user_id", userId) : Promise.resolve({ data: [] }),
      userId ? supabase.from("polaroid_item_reposts").select("item_id").in("item_id", itemIds).eq("user_id", userId) : Promise.resolve({ data: [] }),
    ]);

    const countBy = (arr: any[] | null, key: string) => {
      const m: Record<string, number> = {};
      (arr || []).forEach(r => { m[r[key]] = (m[r[key]] || 0) + 1; });
      return m;
    };
    const likesCounts = countBy(likesRes.data, "item_id");
    const repostsCounts = countBy(repostsRes.data, "item_id");
    const sharesCounts = countBy(sharesRes.data, "item_id");
    const commentsCounts = countBy(commentsRes.data, "item_id");
    const userLikedSet = new Set((userLikesRes.data || []).map((r: any) => r.item_id));
    const userRepostedSet = new Set((userRepostsRes.data || []).map((r: any) => r.item_id));

    setItems(rawItems.map(item => ({
      ...item,
      likes_count: likesCounts[item.id] || 0,
      reposts_count: repostsCounts[item.id] || 0,
      shares_count: sharesCounts[item.id] || 0,
      comments_count: commentsCounts[item.id] || 0,
      is_liked: userLikedSet.has(item.id),
      is_reposted: userRepostedSet.has(item.id),
    })));
    setLoading(false);
  }, [postId, userId]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const handleItemLike = async (itemId: string, isLiked: boolean) => {
    if (!userId) { toast({ title: "Vui lòng đăng nhập", variant: "destructive" }); return; }
    if (isLiked) {
      await (supabase.from("polaroid_item_likes") as any).delete().eq("item_id", itemId).eq("user_id", userId);
    } else {
      await (supabase.from("polaroid_item_likes") as any).insert({
        item_id: itemId, user_id: userId,
        ip_address: deviceInfo.ip !== "..." ? deviceInfo.ip : null,
        device_id: `${deviceInfo.browser}_${deviceInfo.deviceType}`,
      });
    }
    setItems(prev => prev.map(i => i.id === itemId ? {
      ...i, is_liked: !isLiked, likes_count: i.likes_count + (isLiked ? -1 : 1),
    } : i));
  };

  const handleItemRepost = async (itemId: string, isReposted: boolean) => {
    if (!userId) { toast({ title: "Vui lòng đăng nhập", variant: "destructive" }); return; }
    if (isReposted) {
      await (supabase.from("polaroid_item_reposts") as any).delete().eq("item_id", itemId).eq("user_id", userId);
    } else {
      await (supabase.from("polaroid_item_reposts") as any).insert({
        item_id: itemId, user_id: userId,
        ip_address: deviceInfo.ip !== "..." ? deviceInfo.ip : null,
        device_id: `${deviceInfo.browser}_${deviceInfo.deviceType}`,
      });
    }
    setItems(prev => prev.map(i => i.id === itemId ? {
      ...i, is_reposted: !isReposted, reposts_count: i.reposts_count + (isReposted ? -1 : 1),
    } : i));
  };

  const handleItemShare = async (item: PolaroidItem) => {
    if (!userId) { toast({ title: "Vui lòng đăng nhập", variant: "destructive" }); return; }
    await supabase.from("polaroid_item_shares").insert({
      item_id: item.id, user_id: userId,
      ip_address: deviceInfo.ip !== "..." ? deviceInfo.ip : null,
      device_id: `${deviceInfo.browser}_${deviceInfo.deviceType}`,
    } as any);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, shares_count: i.shares_count + 1 } : i));
    // Copy link tới bài viết kèm id ảnh
    const sharePostId = originalPostId || postId;
    const shareUrl = `https://miraijc.id.vn/space?post=${sharePostId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "Đã sao chép link ảnh!" });
    } catch {
      toast({ title: "Đã chia sẻ ảnh!" });
    }
  };

  const fetchComments = useCallback(async (itemId: string) => {
    setCommentsLoading(true);
    const { data } = await supabase
      .from("polaroid_item_comments")
      .select("*")
      .eq("item_id", itemId)
      .order("created_at", { ascending: true });
    
    if (data && data.length > 0) {
      const userIds = [...new Set(data.map(c => c.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);
      const profileMap = new Map((profiles || []).map(p => [p.id, p]));
      setComments(data.map(c => ({
        ...c,
        profile: profileMap.get(c.user_id) || { full_name: null, avatar_url: null },
      })));
    } else {
      setComments([]);
    }
    setCommentsLoading(false);
  }, []);

  const handleSubmitComment = async () => {
    if (!userId || !commentText.trim() || selectedIndex === null) return;
    const item = items[selectedIndex];
    setSubmittingComment(true);
    await supabase.from("polaroid_item_comments").insert({
      item_id: item.id,
      user_id: userId,
      content: commentText.trim(),
      parent_id: replyingTo || null,
      ip_address: deviceInfo.ip !== "..." ? deviceInfo.ip : null,
      device_id: `${deviceInfo.browser}_${deviceInfo.deviceType}`,
    } as any);
    setCommentText("");
    setSubmittingComment(false);
    setReplyingTo(null);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, comments_count: i.comments_count + 1 } : i));
    fetchComments(item.id);
  };

  // Load comments when selecting an image
  useEffect(() => {
    if (selectedIndex !== null) {
      fetchComments(items[selectedIndex].id);
    }
  }, [selectedIndex, fetchComments, items]);

  useEffect(() => {
    if (selectedIndex === null) {
      setComments([]);
      setCommentText("");
      setCaptionExpanded(false);
      setEditingCaption(false);
      setMobileDetailExpanded(false);
    }
  }, [selectedIndex]);

  if (loading || items.length === 0) return null;

  // If singleItemId is set, only show that one image (for polaroid item reposts)
  const displayItems = singleItemId ? items.filter(i => i.id === singleItemId) : items;
  
  if (displayItems.length === 0) return null;

  // Single item repost mode
  if (singleItemId && displayItems.length === 1) {
    const item = displayItems[0];
    return (
      <div className="rounded-lg overflow-hidden">
        <div
          className="relative group cursor-pointer"
          onClick={() => {
            if (originalPostId) {
              navigate(`/space?post=${originalPostId}`);
            } else {
              setSelectedIndex(items.findIndex(i => i.id === singleItemId));
            }
          }}
        >
          <img src={item.image_url} alt="" className="w-full max-h-[500px] object-cover" loading="lazy" />
          {item.caption && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent px-3 py-2 pointer-events-none">
              <p className="text-white text-xs font-semibold drop-shadow-lg line-clamp-2 whitespace-pre-wrap break-all">{item.caption}</p>
            </div>
          )}
        </div>
        {/* Action bar */}
        <div className="flex items-center gap-1 px-2 py-1.5">
          <Button variant="ghost" size="sm" className={`gap-1 ${item.is_liked ? "text-pink-500" : "text-gray-400 hover:text-pink-400"}`} onClick={() => handleItemLike(item.id, item.is_liked)}>
            <Heart className={`h-4 w-4 ${item.is_liked ? "fill-pink-500" : ""}`} />
            <span className="text-xs">{item.likes_count || ""}</span>
          </Button>
          <Button variant="ghost" size="sm" className="gap-1 text-gray-400 hover:text-blue-400">
            <MessageCircle className="h-4 w-4" />
            <span className="text-xs">{item.comments_count || ""}</span>
          </Button>
          <Button variant="ghost" size="sm" className="gap-1 text-gray-400 hover:text-blue-400" onClick={() => handleItemShare(item)}>
            <Share2 className="h-4 w-4" />
          </Button>
        </div>
        {/* View original post link */}
        {originalPostId && (
          <button
            onClick={() => navigate(`/space?post=${originalPostId}`)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-blue-400 hover:text-blue-300 w-full border-t border-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Xem bài viết gốc
          </button>
        )}
      </div>
    );
  }

  const urls = displayItems.map(i => i.image_url);
  const count = urls.length;

  const renderNestedComments = (roots: PolaroidComment[], depth = 0) => {
    return roots.map(c => {
      const children = comments.filter(ch => ch.parent_id === c.id);
      const canDelete = !!userId && (isAdmin || c.user_id === userId);
      return (
        <div key={c.id} style={{ marginLeft: depth > 0 ? Math.min(depth * 16, 48) : 0 }}>
          <div className="flex gap-2">
            <Avatar className="h-7 w-7 shrink-0 mt-0.5">
              <AvatarImage src={c.profile?.avatar_url || ""} />
              <AvatarFallback className="text-[10px] bg-gray-700 text-white">
                {(c.profile?.full_name || "?")[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="bg-white/10 rounded-xl px-2.5 py-1.5">
                <p className="text-[11px] font-semibold text-white/90">{c.profile?.full_name || "Ẩn danh"}</p>
                <p className="text-xs text-white/80 break-words">{c.content}</p>
              </div>
              <div className="flex items-center gap-2 mt-0.5 ml-1">
                <p className="text-[10px] text-gray-500">
                  {formatDistanceToNow(new Date(c.created_at), { addSuffix: true, locale: vi })}
                </p>
                {userId && (
                  <button
                    className="text-[10px] text-gray-500 hover:text-blue-400 flex items-center gap-0.5"
                    onClick={() => { setReplyingTo(c.id); }}
                  >
                    <Reply className="h-3 w-3" /> Trả lời
                  </button>
                )}
                {canDelete && (
                  <button
                    className="text-[10px] text-gray-500 hover:text-red-400 flex items-center gap-0.5"
                    onClick={async () => {
                      if (!confirm("Xoá bình luận này?")) return;
                      const { error } = await supabase.from("polaroid_item_comments").delete().eq("id", c.id);
                      if (error) {
                        toast({ title: "Không thể xoá", description: error.message, variant: "destructive" });
                      } else {
                        setComments(prev => prev.filter(x => x.id !== c.id && x.parent_id !== c.id));
                        toast({ title: "Đã xoá bình luận" });
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> Xoá
                  </button>
                )}
              </div>
            </div>
          </div>
          {children.length > 0 && (
            <div className="mt-2 space-y-2">
              {renderNestedComments(children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const maxVisible = 5;
  const remaining = count - maxVisible;
  const cellClass = "overflow-hidden cursor-pointer rounded-sm";
  const mediaClass = "w-full h-full object-cover transition-transform hover:scale-[1.02]";

  const openDetail = (i: number) => setSelectedIndex(i);
  const closeDetail = () => setSelectedIndex(null);
  const goPrev = () => { setSelectedIndex(prev => (prev !== null && prev > 0 ? prev - 1 : items.length - 1)); setCaptionExpanded(false); setEditingCaption(false); setMobileDetailExpanded(false); };
  const goNext = () => { setSelectedIndex(prev => (prev !== null && prev < items.length - 1 ? prev + 1 : 0)); setCaptionExpanded(false); setEditingCaption(false); setMobileDetailExpanded(false); };

  const selectedItem = selectedIndex !== null ? items[selectedIndex] : null;

  const CAPTION_MAX_LENGTH = 100;

  const renderCaptionOverlay = (item: PolaroidItem) => {
    return (
      <>
        {item.caption && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent px-3 py-2 pointer-events-none">
            <p className="text-white text-xs font-semibold drop-shadow-lg line-clamp-2 whitespace-pre-wrap break-all">{item.caption}</p>
          </div>
        )}
        {isAuthor && (
          <button
            className="absolute top-1.5 right-1.5 z-10 h-6 w-6 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white/70 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => { e.stopPropagation(); setGridEditText(item.caption || ""); setGridEditingItemId(item.id); }}
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </>
    );
  };

  const renderGrid = () => {
    if (count === 1) {
      return (
        <div className={`${cellClass} relative group`} onClick={() => openDetail(0)}>
          <img src={urls[0]} alt="" className="w-full max-h-[500px] object-cover cursor-pointer" loading="lazy" />
          {renderCaptionOverlay(items[0])}
        </div>
      );
    }
    if (count === 2) {
      return (
        <div className="grid grid-cols-2 gap-[2px]">
          {items.slice(0, 2).map((item, i) => (
            <div key={i} className={`${cellClass} aspect-[4/5] relative group`} onClick={() => openDetail(i)}>
              <img src={item.image_url} alt="" className={mediaClass} loading="lazy" />
              {renderCaptionOverlay(item)}
            </div>
          ))}
        </div>
      );
    }
    if (count === 3) {
      return (
        <div className="grid grid-cols-2 gap-[2px]" style={{ gridTemplateRows: "1fr 1fr" }}>
          <div className={`${cellClass} row-span-2 relative group`} onClick={() => openDetail(0)}>
            <img src={urls[0]} alt="" className={`${mediaClass} h-full`} loading="lazy" />
            {renderCaptionOverlay(items[0])}
          </div>
          <div className={`${cellClass} relative group`} onClick={() => openDetail(1)}>
            <img src={urls[1]} alt="" className={mediaClass} loading="lazy" />
            {renderCaptionOverlay(items[1])}
          </div>
          <div className={`${cellClass} relative group`} onClick={() => openDetail(2)}>
            <img src={urls[2]} alt="" className={mediaClass} loading="lazy" />
            {renderCaptionOverlay(items[2])}
          </div>
        </div>
      );
    }
    if (count === 4) {
      return (
        <div className="grid grid-cols-2 gap-[2px]">
          <div className={`${cellClass} col-span-2 aspect-video relative group`} onClick={() => openDetail(0)}>
            <img src={urls[0]} alt="" className={mediaClass} loading="lazy" />
            {renderCaptionOverlay(items[0])}
          </div>
          {items.slice(1, 4).map((item, i) => (
            <div key={i + 1} className={`${cellClass} aspect-square relative group`} onClick={() => openDetail(i + 1)}>
              <img src={item.image_url} alt="" className={mediaClass} loading="lazy" />
              {renderCaptionOverlay(item)}
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-2 gap-[2px]">
        <div className={`${cellClass} aspect-[4/3] relative group`} onClick={() => openDetail(0)}>
          <img src={urls[0]} alt="" className={mediaClass} loading="lazy" />
          {renderCaptionOverlay(items[0])}
        </div>
        <div className={`${cellClass} aspect-[4/3] relative group`} onClick={() => openDetail(1)}>
          <img src={urls[1]} alt="" className={mediaClass} loading="lazy" />
          {renderCaptionOverlay(items[1])}
        </div>
        <div className="col-span-2 grid grid-cols-3 gap-[2px]">
          {items.slice(2, 5).map((item, i) => {
            const isLast = i === 2 && remaining > 0;
            return (
              <div key={i + 2} className={`${cellClass} aspect-square relative group`} onClick={() => openDetail(i + 2)}>
                <img src={item.image_url} alt="" className={mediaClass} loading="lazy" />
                {!isLast && renderCaptionOverlay(item)}
                {isLast && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center cursor-pointer">
                    <span className="text-white text-2xl font-bold">+{remaining}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="rounded-lg overflow-hidden">
        {renderGrid()}
      </div>

      {/* Grid Caption Edit Dialog */}
      <Dialog open={gridEditingItemId !== null} onOpenChange={() => setGridEditingItemId(null)}>
        <DialogContent className="max-w-sm bg-gray-900 border-white/10 [&>button]:text-white">
          <div className="space-y-3">
            <p className="text-white text-sm font-medium">Chỉnh sửa caption</p>
            <Textarea
              value={gridEditText}
              onChange={e => setGridEditText(e.target.value)}
              rows={4}
              className="text-sm bg-white/10 border-white/10 text-white placeholder:text-gray-500 resize-none"
              placeholder="Nhập caption..."
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="ghost" className="text-gray-400" onClick={() => setGridEditingItemId(null)}>
                Huỷ
              </Button>
              <Button size="sm" className="gap-1" onClick={() => gridEditingItemId && handleGridSaveCaption(gridEditingItemId)} disabled={gridSaving}>
                <Check className="h-3 w-3" /> Lưu
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={selectedIndex !== null} onOpenChange={() => closeDetail()}>
        <DialogContent className="max-w-[95vw] md:max-w-[90vw] max-h-[95vh] p-0 border-0 bg-black/95 overflow-hidden [&>button]:hidden rounded-xl">
          <div className="relative flex flex-col md:flex-row w-full h-[90vh]">
            {/* Close */}
            <button
              onClick={closeDetail}
              className="absolute top-3 left-3 z-50 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Left: Image area (70%) */}
            <div className={`relative md:w-[70%] md:flex-none flex items-center justify-center bg-black min-h-0 ${mobileDetailExpanded ? 'hidden md:flex' : 'flex-1'}`}>
              {/* Nav arrows */}
              {items.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); goPrev(); }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-50 h-10 w-10 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); goNext(); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-50 h-10 w-10 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}
              {selectedItem && (
                <img key={selectedItem.id} src={selectedItem.image_url} alt="" className="max-w-full max-h-full object-contain" />
              )}
              {/* Counter overlay */}
              <div className={`absolute ${mobileDetailExpanded ? 'hidden md:block' : ''} bottom-3 left-1/2 -translate-x-1/2 text-white/60 text-xs bg-black/50 px-2 py-0.5 rounded-full`}>
                {(selectedIndex ?? 0) + 1} / {items.length}
              </div>

              {/* Mobile "Xem thêm" button */}
              {!mobileDetailExpanded && selectedItem && (
                <button
                  onClick={() => setMobileDetailExpanded(true)}
                  className="md:hidden absolute bottom-10 left-1/2 -translate-x-1/2 z-50 bg-white/20 backdrop-blur-md text-white text-xs font-medium px-4 py-2 rounded-full flex items-center gap-1.5 hover:bg-white/30 transition-colors"
                >
                  <Heart className="h-3.5 w-3.5 text-pink-400" />
                  {selectedItem.likes_count || 0}
                  <MessageCircle className="h-3.5 w-3.5 ml-1 text-blue-400" />
                  {selectedItem.comments_count || 0}
                  <span className="ml-1">• Xem thêm</span>
                </button>
              )}
            </div>

            {/* Right: Interactions panel (30%) */}
            {selectedItem && (
              <div className={`md:w-[30%] md:min-w-[280px] md:max-w-[380px] w-full flex flex-col border-l border-white/10 bg-black/80 ${mobileDetailExpanded ? 'flex-1' : 'hidden md:flex'} h-full`}>
                {/* Mobile back to image button */}
                <button
                  onClick={() => setMobileDetailExpanded(false)}
                  className="md:hidden flex items-center gap-2 px-4 py-2.5 border-b border-white/10 text-white/70 hover:text-white text-sm"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Quay lại ảnh
                </button>
                {/* Caption */}
                <div className="px-4 py-3 border-b border-white/10 max-h-[35vh] overflow-y-auto">
                  {/* Caption section with scroll for long text */}
                  {editingCaption ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editCaptionText}
                        onChange={e => setEditCaptionText(e.target.value)}
                        rows={3}
                        className="text-sm bg-white/10 border-white/10 text-white placeholder:text-gray-500 resize-none"
                        placeholder="Nhập caption..."
                        autoFocus
                      />
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="ghost" className="text-gray-400 h-7 text-xs" onClick={() => setEditingCaption(false)}>
                          Huỷ
                        </Button>
                        <Button size="sm" className="h-7 text-xs gap-1" onClick={handleSaveCaption} disabled={savingCaption}>
                          <Check className="h-3 w-3" /> Lưu
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {selectedItem.caption ? (
                        <div className="relative group">
                          <p className="text-white text-sm whitespace-pre-wrap break-all" style={{ overflowWrap: 'anywhere' }}>
                            {captionExpanded || selectedItem.caption.length <= CAPTION_MAX_LENGTH
                              ? selectedItem.caption
                              : selectedItem.caption.slice(0, CAPTION_MAX_LENGTH) + "..."}
                          </p>
                          {selectedItem.caption.length > CAPTION_MAX_LENGTH && !captionExpanded && (
                            <button className="text-blue-400 hover:text-blue-300 text-sm font-medium mt-1" onClick={() => setCaptionExpanded(true)}>
                              Xem thêm
                            </button>
                          )}
                          {captionExpanded && selectedItem.caption.length > CAPTION_MAX_LENGTH && (
                            <button className="text-blue-400 hover:text-blue-300 text-sm font-medium mt-1" onClick={() => setCaptionExpanded(false)}>
                              Thu gọn
                            </button>
                          )}
                          {isAuthor && (
                            <button
                              className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-white p-1"
                              onClick={() => { setEditCaptionText(selectedItem.caption || ""); setEditingCaption(true); }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : isAuthor ? (
                        <button
                          className="text-gray-500 hover:text-gray-300 text-sm flex items-center gap-1"
                          onClick={() => { setEditCaptionText(""); setEditingCaption(true); }}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Thêm caption
                        </button>
                      ) : null}
                    </>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-1 px-2 py-2 border-b border-white/10">
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`gap-1 ${selectedItem.is_liked ? "text-pink-500" : "text-gray-400 hover:text-pink-400"}`}
                    onClick={() => handleItemLike(selectedItem.id, selectedItem.is_liked)}
                  >
                    <Heart className={`h-5 w-5 ${selectedItem.is_liked ? "fill-pink-500" : ""}`} />
                    <span className="text-xs">{selectedItem.likes_count || ""}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`gap-1 ${selectedItem.is_reposted ? "text-green-500" : "text-gray-400 hover:text-green-400"}`}
                    onClick={() => {
                      if (onRepostItem) {
                        onRepostItem(selectedItem.id);
                      } else {
                        handleItemRepost(selectedItem.id, selectedItem.is_reposted);
                      }
                    }}
                  >
                    <Repeat2 className="h-5 w-5" />
                    <span className="text-xs">{selectedItem.reposts_count || ""}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-gray-400 hover:text-blue-400"
                    onClick={() => handleItemShare(selectedItem)}
                  >
                    <Share2 className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-gray-400 hover:text-blue-400"
                  >
                    <MessageCircle className="h-5 w-5" />
                    <span className="text-xs">{selectedItem.comments_count || ""}</span>
                  </Button>
                </div>

                {/* Comments section - always visible */}
                <ScrollArea className="flex-1 min-h-0 px-4 py-2">
                  {commentsLoading ? (
                    <p className="text-center text-gray-500 text-xs py-3">Đang tải...</p>
                  ) : comments.length === 0 ? (
                    <p className="text-center text-gray-500 text-xs py-6">Chưa có bình luận</p>
                  ) : (
                    <div className="space-y-3">
                      {renderNestedComments(comments.filter(c => !c.parent_id))}
                    </div>
                  )}
                </ScrollArea>

                {/* Comment input - always visible */}
                {userId && (
                  <div className="flex gap-2 items-center px-4 py-3 border-t border-white/10">
                    {replyingTo && (
                      <button onClick={() => setReplyingTo(null)} className="text-[10px] text-blue-400 hover:text-blue-300 shrink-0">
                        ✕
                      </button>
                    )}
                    <Input
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                      placeholder={replyingTo ? "Trả lời..." : "Viết bình luận..."}
                      className="flex-1 h-9 text-xs bg-white/10 border-white/10 text-white placeholder:text-gray-500"
                      onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmitComment(); } }}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 w-9 p-0 text-blue-400 hover:text-blue-300"
                      onClick={handleSubmitComment}
                      disabled={submittingComment || !commentText.trim()}
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PolaroidPostDisplay;