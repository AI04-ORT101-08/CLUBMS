import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import FacebookMediaGrid from "@/components/FacebookMediaGrid";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import {
  ArrowLeft, Heart, MessageCircle, UserPlus, UserCheck, Clock, X,
  Settings, Camera, Pencil, Check, Loader2, EyeOff, Eye
} from "lucide-react";

interface ProfilePost {
  id: string;
  content: string | null;
  image_url: string | null;
  media_urls: string[] | null;
  is_ai_content?: boolean;
  is_sensitive?: boolean;
  created_at: string;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_member: boolean;
  is_moderator: boolean;
}

const SpaceProfile = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [spaceTheme] = useState<"light" | "dark">(() =>
    (localStorage.getItem("space-theme") as "light" | "dark") || "light"
  );
  const isDark = spaceTheme === "dark";

  const [profileUser, setProfileUser] = useState<{
    id: string; full_name: string | null; avatar_url: string | null; email: string; is_member: boolean;
  } | null>(null);
  const [friendship, setFriendship] = useState<{ status: string; direction: string } | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [loading, setLoading] = useState(true);

  // Settings (own profile)
  const [showSettings, setShowSettings] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [revealedSensitive, setRevealedSensitive] = useState<Set<string>>(new Set());

  const profileId = userId || user?.id;

  const fetchProfile = useCallback(async () => {
    if (!profileId) return;
    setLoading(true);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, avatar_url, email")
      .eq("id", profileId)
      .single();

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", profileId)
      .neq("role", "external" as any);

    setProfileUser({
      id: profileId,
      full_name: profileData?.full_name || null,
      avatar_url: profileData?.avatar_url || null,
      email: profileData?.email || "",
      is_member: (roleData && roleData.length > 0) || false,
    });

    // Friendship status
    if (user && profileId !== user.id) {
      const { data: friendData } = await supabase
        .from("friendships")
        .select("*")
        .or(`and(requester_id.eq.${user.id},addressee_id.eq.${profileId}),and(requester_id.eq.${profileId},addressee_id.eq.${user.id})`)
        .maybeSingle();
      if (friendData) {
        setFriendship({
          status: friendData.status,
          direction: friendData.requester_id === user.id ? "sent" : "received",
        });
      } else {
        setFriendship(null);
      }
    }

    // Fetch mod/superadmin IDs for badges
    const { data: modData } = await supabase.from("space_moderators").select("user_id");
    const { data: saData } = await supabase.from("user_roles").select("user_id").eq("role", "superadmin" as any);
    const modIds = new Set((modData || []).map((m: any) => m.user_id));
    const saIds = new Set((saData || []).map((s: any) => s.user_id));

    // Posts
    const { data: postsData } = await supabase
      .from("space_posts")
      .select("*")
      .eq("user_id", profileId)
      .order("created_at", { ascending: false });

    const enriched = await Promise.all(
      (postsData || []).map(async (post) => {
        const [likesRes, commentsRes, userLikeRes] = await Promise.all([
          supabase.from("space_likes").select("id", { count: "exact", head: true }).eq("post_id", post.id),
          supabase.from("space_comments").select("id", { count: "exact", head: true }).eq("post_id", post.id),
          user
            ? supabase.from("space_likes").select("id").eq("post_id", post.id).eq("user_id", user.id).maybeSingle()
            : Promise.resolve({ data: null }),
        ]);
        return {
          ...post,
          likes_count: likesRes.count || 0,
          comments_count: commentsRes.count || 0,
          is_liked: !!userLikeRes.data,
          is_member: (roleData && roleData.length > 0) || false,
          is_moderator: modIds.has(post.user_id) || saIds.has(post.user_id),
        } as ProfilePost;
      })
    );
    setPosts(enriched);
    setLoading(false);
  }, [profileId, user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleFriendAction = async () => {
    if (!user || !profileUser || profileUser.id === user.id) return;
    if (!friendship) {
      await supabase.from("friendships").insert({ requester_id: user.id, addressee_id: profileUser.id });
      setFriendship({ status: "pending", direction: "sent" });
      // Send notification
      const senderName = user.user_metadata?.full_name || user.email?.split("@")[0] || "Ai đó";
      await supabase.from("space_notifications").insert({
        user_id: profileUser.id,
        actor_id: user.id,
        type: "friend_request",
        title: "Lời mời kết bạn",
        content: `${senderName} đã gửi lời mời kết bạn cho bạn`,
      });
      toast({ title: "Đã gửi lời mời kết bạn" });
    } else if (friendship.status === "pending" && friendship.direction === "received") {
      await supabase.from("friendships").update({ status: "accepted" }).or(`and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
      setFriendship({ status: "accepted", direction: "received" });
      toast({ title: "Đã chấp nhận lời mời kết bạn" });
    } else if (friendship.status === "accepted") {
      await supabase.from("friendships").delete().or(`and(requester_id.eq.${user.id},addressee_id.eq.${profileUser.id}),and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
      setFriendship(null);
      toast({ title: "Đã hủy kết bạn" });
    }
  };

  const handleSaveName = async () => {
    if (!user || !newName.trim()) return;
    setSavingName(true);
    try {
      const { error } = await supabase.from("profiles").update({ full_name: newName.trim() }).eq("id", user.id);
      if (error) throw error;
      setProfileUser((prev) => prev ? { ...prev, full_name: newName.trim() } : prev);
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
      const { error: uploadError } = await supabase.storage.from("avatars").upload(fileName, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(fileName);
      const { error: updateError } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", user.id);
      if (updateError) throw updateError;
      setProfileUser((prev) => prev ? { ...prev, avatar_url: publicUrl } : prev);
      toast({ title: "Đã cập nhật ảnh đại diện" });
    } catch {
      toast({ title: "Lỗi", description: "Không thể tải lên ảnh", variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const isOwnProfile = user && profileUser && profileUser.id === user.id;

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
        <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-4 ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
        <p className="text-lg font-semibold">Không tìm thấy người dùng</p>
        <Button onClick={() => navigate("/space")} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
        </Button>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
      {/* Header */}
      <div className={`sticky top-0 z-40 border-b ${isDark ? "bg-gray-900/95 border-gray-800" : "bg-white/95 border-pink-100"} backdrop-blur-lg`}>
        <div className="max-w-2xl mx-auto flex items-center gap-3 px-4 py-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/space")}
            className={isDark ? "text-gray-300 hover:bg-gray-800" : "text-gray-600 hover:bg-pink-50"}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-base">Profile</h1>
        </div>
      </div>

      {/* Profile Content */}
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Profile Header */}
        <div className="flex flex-col items-center gap-3 pb-6">
          <div className="relative">
            <Avatar className="h-24 w-24">
              <AvatarImage src={profileUser.avatar_url || ""} />
              <AvatarFallback className={`text-3xl font-bold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                {(profileUser.full_name || profileUser.email || "?")[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {isOwnProfile && showSettings && (
              <label className={`absolute bottom-0 right-0 h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
                {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
              {profileUser.full_name || profileUser.email.split("@")[0]}
            </h2>
            {profileUser.is_member && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "bg-pink-100 text-pink-600 border border-pink-200"}`}>
                MiraiJC
              </span>
            )}
          </div>
          <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>{profileUser.email}</p>

          {/* Friendship actions */}
          {user && profileUser.id !== user.id && (
            <div className="flex items-center gap-2 mt-2">
              {friendship?.status === "pending" && friendship.direction === "received" ? (
                <>
                  <Button
                    size="sm"
                    onClick={handleFriendAction}
                    className={`${isDark ? "bg-green-600 hover:bg-green-700" : "bg-green-500 hover:bg-green-600"} text-white`}
                  >
                    <UserCheck className="h-4 w-4 mr-1.5" />Chấp nhận
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await supabase.from("friendships").delete().or(`and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
                      setFriendship(null);
                      toast({ title: "Đã từ chối lời mời kết bạn" });
                    }}
                    className={isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}
                  >
                    <X className="h-4 w-4 mr-1.5" />Từ chối
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={handleFriendAction}
                  variant={friendship?.status === "accepted" ? "outline" : "default"}
                  className={
                    !friendship
                      ? `${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`
                      : friendship.status === "pending" && friendship.direction === "sent"
                      ? `${isDark ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-500"} cursor-default`
                      : `${isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}`
                  }
                  disabled={friendship?.status === "pending" && friendship.direction === "sent"}
                >
                  {!friendship && <><UserPlus className="h-4 w-4 mr-1.5" />Kết bạn</>}
                  {friendship?.status === "pending" && friendship.direction === "sent" && <><Clock className="h-4 w-4 mr-1.5" />Đã gửi</>}
                  {friendship?.status === "accepted" && <><UserCheck className="h-4 w-4 mr-1.5" />Bạn bè</>}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Own profile settings */}
        {isOwnProfile && (
          <div className={`border-t pt-4 mb-4 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowSettings(!showSettings);
                if (!showSettings) {
                  setNewName(profileUser.full_name || "");
                  setEditingName(false);
                }
              }}
              className={`w-full justify-start gap-2 ${isDark ? "text-gray-300 hover:bg-gray-800" : "text-gray-600 hover:bg-pink-50"}`}
            >
              <Settings className="h-4 w-4" />
              Cài đặt tài khoản
            </Button>
            {showSettings && (
              <div className={`mt-3 space-y-4 rounded-lg p-3 ${isDark ? "bg-gray-900/50" : "bg-pink-50/50"}`}>
                <div className="space-y-2">
                  <Label className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>Tên hiển thị</Label>
                  {editingName ? (
                    <div className="flex gap-2">
                      <Input
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                        placeholder="Nhập tên mới"
                        disabled={savingName}
                      />
                      <Button size="sm" className={`h-8 px-2 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`} onClick={handleSaveName} disabled={savingName || !newName.trim()}>
                        {savingName ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditingName(false)} disabled={savingName}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className={`text-sm ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                        {profileUser.full_name || "Chưa đặt tên"}
                      </span>
                      <Button size="sm" variant="ghost" className={`h-7 px-2 ${isDark ? "text-pink-400 hover:bg-gray-700" : "text-pink-500 hover:bg-pink-100"}`} onClick={() => { setNewName(profileUser.full_name || ""); setEditingName(true); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>Ảnh đại diện</Label>
                  <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    Nhấn vào biểu tượng camera trên avatar để đổi ảnh (tối đa 2MB)
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Posts */}
        <div className={`border-t pt-4 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
          <h3 className={`text-sm font-semibold mb-3 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
            Bài viết ({posts.length})
          </h3>
          {posts.length === 0 ? (
            <p className={`text-sm text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có bài viết nào</p>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div key={post.id} className={`rounded-xl p-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
                  {post.content && (
                    <p className={`text-sm mb-2 whitespace-pre-wrap ${isDark ? "text-gray-200" : "text-gray-800"}`}>{post.content}</p>
                  )}
                  {post.is_ai_content && (
                    <p className={`text-xs italic mb-1.5 ${isDark ? "text-purple-400" : "text-purple-500"}`}>
                      (bài viết có nội dung tạo bởi AI)
                    </p>
                  )}
                  <div className="mb-2">
                    {post.is_sensitive && !revealedSensitive.has(post.id) ? (
                      <div className={`rounded-lg flex flex-col items-center justify-center gap-2 py-8 ${isDark ? "bg-gray-800/80" : "bg-gray-100"}`}>
                        <EyeOff className={`h-6 w-6 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
                        <p className={`text-xs font-semibold ${isDark ? "text-gray-300" : "text-gray-600"}`}>Nội dung nhạy cảm</p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRevealedSensitive(prev => { const n = new Set(prev); n.add(post.id); return n; })}
                          className={`text-xs rounded-full ${isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}`}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> Xem nội dung
                        </Button>
                      </div>
                    ) : (
                      <div className="relative">
                        <FacebookMediaGrid
                          urls={post.media_urls && post.media_urls.length > 0 ? post.media_urls : (post.image_url ? [post.image_url] : [])}
                          isDark={isDark}
                        />
                        {post.is_sensitive && revealedSensitive.has(post.id) && (
                          <button
                            onClick={() => setRevealedSensitive(prev => { const n = new Set(prev); n.delete(post.id); return n; })}
                            className={`absolute top-2 right-2 px-2 py-1 rounded-full text-[10px] font-medium ${isDark ? "bg-gray-900/80 text-gray-300 hover:bg-gray-900" : "bg-white/80 text-gray-600 hover:bg-white"}`}
                          >
                            <EyeOff className="h-3 w-3 inline mr-1" />Làm mờ
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className={`flex items-center gap-4 text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {post.likes_count}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {post.comments_count}</span>
                    <span>{formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: vi })}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SpaceProfile;
