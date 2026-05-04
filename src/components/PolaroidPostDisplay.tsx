import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Heart, Repeat2, Share2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useDeviceInfo } from "@/hooks/useDeviceInfo";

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
}

interface PolaroidPostDisplayProps {
  postId: string;
  userId: string | null;
  isDark: boolean;
}

const PolaroidPostDisplay = ({ postId, userId, isDark }: PolaroidPostDisplayProps) => {
  const { toast } = useToast();
  const deviceInfo = useDeviceInfo();
  const [items, setItems] = useState<PolaroidItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchItems = useCallback(async () => {
    const { data: rawItems } = await supabase
      .from("polaroid_items")
      .select("id, image_url, caption, display_order")
      .eq("post_id", postId)
      .order("display_order");

    if (!rawItems || rawItems.length === 0) { setItems([]); setLoading(false); return; }

    const itemIds = rawItems.map(i => i.id);

    const [likesRes, repostsRes, sharesRes, userLikesRes, userRepostsRes] = await Promise.all([
      supabase.from("polaroid_item_likes").select("item_id").in("item_id", itemIds),
      supabase.from("polaroid_item_reposts").select("item_id").in("item_id", itemIds),
      supabase.from("polaroid_item_shares").select("item_id").in("item_id", itemIds),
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
    const userLikedSet = new Set((userLikesRes.data || []).map((r: any) => r.item_id));
    const userRepostedSet = new Set((userRepostsRes.data || []).map((r: any) => r.item_id));

    setItems(rawItems.map(item => ({
      ...item,
      likes_count: likesCounts[item.id] || 0,
      reposts_count: repostsCounts[item.id] || 0,
      shares_count: sharesCounts[item.id] || 0,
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
    // Copy link
    try {
      await navigator.clipboard.writeText(item.image_url);
      toast({ title: "Đã sao chép link ảnh!" });
    } catch {
      toast({ title: "Đã chia sẻ ảnh!" });
    }
  };

  if (loading || items.length === 0) return null;

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.id} className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-800/50" : "bg-gray-50"}`}>
          <img
            src={item.image_url}
            alt={item.caption || "Polaroid"}
            className="w-full object-contain max-h-[500px]"
            loading="lazy"
          />
          {item.caption && (
            <p className={`px-3 py-1.5 text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
              {item.caption}
            </p>
          )}
          <div className={`flex items-center gap-1 px-3 py-1 border-t ${isDark ? "border-gray-700" : "border-gray-200"}`}>
            <Button
              variant="ghost"
              size="sm"
              className={`gap-1 ${item.is_liked ? "text-pink-500" : isDark ? "text-gray-500 hover:text-pink-400" : "text-gray-400 hover:text-pink-500"}`}
              onClick={() => handleItemLike(item.id, item.is_liked)}
            >
              <Heart className={`h-3.5 w-3.5 ${item.is_liked ? "fill-pink-500" : ""}`} />
              <span className="text-[11px]">{item.likes_count || ""}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={`gap-1 ${item.is_reposted ? "text-green-500" : isDark ? "text-gray-500 hover:text-green-400" : "text-gray-400 hover:text-green-600"}`}
              onClick={() => handleItemRepost(item.id, item.is_reposted)}
            >
              <Repeat2 className={`h-3.5 w-3.5`} />
              <span className="text-[11px]">{item.reposts_count || ""}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={`gap-1 ${isDark ? "text-gray-500 hover:text-blue-400" : "text-gray-400 hover:text-blue-600"}`}
              onClick={() => handleItemShare(item)}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="text-[11px]">{item.shares_count || ""}</span>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default PolaroidPostDisplay;