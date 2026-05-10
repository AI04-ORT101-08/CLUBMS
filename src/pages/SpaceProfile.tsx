import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import FacebookMediaGrid from "@/components/FacebookMediaGrid";
import LinkPreviewCard from "@/components/LinkPreviewCard";
import PolaroidPostDisplay from "@/components/PolaroidPostDisplay";
import AvatarWithFrame from "@/components/AvatarWithFrame";
import AvatarFrameSelector from "@/components/AvatarFrameSelector";
import { formatDistanceToNow, format } from "date-fns";
import { vi, enUS, ja } from "date-fns/locale";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { ArrowLeft, Heart, MessageCircle, UserPlus, UserCheck, Clock, X, Camera, Pencil, Check, EyeOff, Eye, Cake, MapPin, GraduationCap, Briefcase, HeartHandshake, User2, Sparkles, Mail, Phone } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
interface ProfilePost {
  id: string;
  user_id?: string;
  content: string | null;
  image_url: string | null;
  media_urls: string[] | null;
  is_ai_content?: boolean;
  is_sensitive?: boolean;
  is_polaroid?: boolean;
  created_at: string;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_member: boolean;
  is_moderator: boolean;
  repost_of?: {
    id: string;
    user_id: string;
    content: string | null;
    image_url: string | null;
    media_urls: string[] | null;
    is_polaroid?: boolean;
    is_sensitive?: boolean;
  } | null;
  repost_polaroid_item_id?: string | null;
}

interface ProfileInfo {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  avatar_frame: string | null;
  email: string;
  is_member: boolean;
  date_of_birth: string | null;
  gender: string | null;
  relationship_status: string | null;
  workplace: string | null;
  education: string | null;
  bio: string | null;
  hometown: string | null;
  phone: string | null;
}

// Gender and relationship options will use i18n keys
const GENDER_KEYS: { value: string; key: string }[] = [
  { value: "male", key: "gender.male" },
  { value: "female", key: "gender.female" },
  { value: "other", key: "gender.other" },
  { value: "prefer_not_to_say", key: "gender.preferNot" },
];

const RELATIONSHIP_KEYS: { value: string; key: string }[] = [
  { value: "single", key: "rel.single" },
  { value: "in_relationship", key: "rel.inRelationship" },
  { value: "engaged", key: "rel.engaged" },
  { value: "married", key: "rel.married" },
  { value: "complicated", key: "rel.complicated" },
  { value: "prefer_not_to_say", key: "rel.preferNot" },
];

const SpaceProfile = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const dateLocale = lang === "en" ? enUS : lang === "ja" ? ja : vi;

  const [spaceTheme] = useState<"light" | "dark">(() =>
    (localStorage.getItem("space-theme") as "light" | "dark") || "light"
  );
  const isDark = spaceTheme === "dark";

  const [profileUser, setProfileUser] = useState<ProfileInfo | null>(null);
  const [friendship, setFriendship] = useState<{ status: string; direction: string } | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [loading, setLoading] = useState(true);

  // Own profile editing
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [revealedSensitive, setRevealedSensitive] = useState<Set<string>>(new Set());
  const [expandedPosts, setExpandedPosts] = useState<Set<string>>(new Set());
  const [showFrameSelector, setShowFrameSelector] = useState(false);

  // Personal info editing
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState({
    date_of_birth: "",
    gender: "",
    relationship_status: "",
    workplace: "",
    education: "",
    bio: "",
    hometown: "",
  });
  const [savingInfo, setSavingInfo] = useState(false);

  const profileId = userId || user?.id;

  const fetchProfile = useCallback(async () => {
    if (!profileId) return;
    setLoading(true);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, avatar_url, email, date_of_birth, gender, relationship_status, workplace, education, bio, hometown, avatar_frame")
      .eq("id", profileId)
      .single();

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", profileId)
      .neq("role", "external" as any);

    // Fetch phone from members table by email
    let phone: string | null = null;
    if (profileData?.email) {
      const { data: memberData } = await supabase
        .from("members")
        .select("phone")
        .eq("email", profileData.email)
        .maybeSingle();
      phone = memberData?.phone || null;
    }

    const profile: ProfileInfo = {
      id: profileId,
      full_name: profileData?.full_name || null,
      avatar_url: profileData?.avatar_url || null,
      avatar_frame: (profileData as any)?.avatar_frame || null,
      email: profileData?.email || "",
      is_member: (roleData && roleData.length > 0) || false,
      date_of_birth: (profileData as any)?.date_of_birth || null,
      gender: (profileData as any)?.gender || null,
      relationship_status: (profileData as any)?.relationship_status || null,
      workplace: (profileData as any)?.workplace || null,
      education: (profileData as any)?.education || null,
      bio: (profileData as any)?.bio || null,
      hometown: (profileData as any)?.hometown || null,
      phone,
    };
    setProfileUser(profile);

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

    // Reposts the user did
    const { data: repostsData } = await supabase
      .from("space_reposts")
      .select("*")
      .eq("user_id", profileId)
      .order("created_at", { ascending: false });

    let repostItems: ProfilePost[] = [];
    if (repostsData && repostsData.length > 0) {
      const originalIds = Array.from(new Set(repostsData.map((r: any) => r.original_post_id)));
      const { data: originals } = await supabase
        .from("space_posts")
        .select("*")
        .in("id", originalIds);
      const originalMap = new Map<string, any>((originals || []).map((p: any) => [p.id, p]));
      repostItems = repostsData
        .map((repost: any) => {
          const orig = originalMap.get(repost.original_post_id);
          if (!orig) return null;
          return {
            id: repost.id,
            user_id: repost.user_id,
            content: null,
            image_url: null,
            media_urls: null,
            created_at: repost.created_at,
            likes_count: 0,
            comments_count: 0,
            is_liked: false,
            is_member: (roleData && roleData.length > 0) || false,
            is_moderator: modIds.has(repost.user_id) || saIds.has(repost.user_id),
            repost_of: {
              id: orig.id,
              user_id: orig.user_id,
              content: orig.content,
              image_url: orig.image_url,
              media_urls: orig.media_urls,
              is_polaroid: orig.is_polaroid,
              is_sensitive: orig.is_sensitive,
            },
            repost_polaroid_item_id: repost.polaroid_item_id || null,
          } as ProfilePost;
        })
        .filter(Boolean) as ProfilePost[];
    }

    const merged = [...enriched, ...repostItems].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    setPosts(merged);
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
      const senderName = user.user_metadata?.full_name || user.email?.split("@")[0] || "?";
      await supabase.from("space_notifications").insert({
        user_id: profileUser.id,
        actor_id: user.id,
        type: "friend_request",
        title: T("profile.friendRequest"),
        content: `${senderName} ${lang === "en" ? "sent you a friend request" : lang === "ja" ? "があなたに友達リクエストを送りました" : "đã gửi lời mời kết bạn cho bạn"}`,
      });
      toast({ title: T("profile.sentRequest") });
    } else if (friendship.status === "pending" && friendship.direction === "received") {
      await supabase.from("friendships").update({ status: "accepted" }).or(`and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
      setFriendship({ status: "accepted", direction: "received" });
      toast({ title: T("profile.acceptedRequest") });
    } else if (friendship.status === "accepted") {
      await supabase.from("friendships").delete().or(`and(requester_id.eq.${user.id},addressee_id.eq.${profileUser.id}),and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
      setFriendship(null);
      toast({ title: T("profile.unfriended") });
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
      toast({ title: T("profile.nameUpdated") });
    } catch {
      toast({ title: T("misc.error"), description: T("profile.nameUpdateError"), variant: "destructive" });
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: T("profile.fileTooLarge"), description: T("profile.fileTooLargeDesc"), variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ title: T("profile.invalidFile"), description: T("profile.invalidFileDesc"), variant: "destructive" });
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
      toast({ title: T("profile.avatarUpdated") });
    } catch {
      toast({ title: T("misc.error"), description: T("profile.avatarUploadError"), variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleStartEditInfo = () => {
    if (!profileUser) return;
    setInfoForm({
      date_of_birth: profileUser.date_of_birth || "",
      gender: profileUser.gender || "",
      relationship_status: profileUser.relationship_status || "",
      workplace: profileUser.workplace || "",
      education: profileUser.education || "",
      bio: profileUser.bio || "",
      hometown: profileUser.hometown || "",
    });
    setEditingInfo(true);
  };

  const handleSaveInfo = async () => {
    if (!user) return;
    setSavingInfo(true);
    try {
      const updateData: Record<string, any> = {
        gender: infoForm.gender || null,
        relationship_status: infoForm.relationship_status || null,
        workplace: infoForm.workplace.trim() || null,
        education: infoForm.education.trim() || null,
        bio: infoForm.bio.trim() || null,
        hometown: infoForm.hometown.trim() || null,
        date_of_birth: infoForm.date_of_birth || null,
      };
      const { error } = await supabase.from("profiles").update(updateData).eq("id", user.id);
      if (error) throw error;
      setProfileUser((prev) => prev ? { ...prev, ...updateData } : prev);
      setEditingInfo(false);
      toast({ title: T("profile.infoUpdated") });
    } catch {
      toast({ title: T("misc.error"), description: T("profile.infoUpdateError"), variant: "destructive" });
    } finally {
      setSavingInfo(false);
    }
  };

  const isOwnProfile = user && profileUser && profileUser.id === user.id;

  const getGenderLabel = (v: string | null) => { const k = GENDER_KEYS.find(o => o.value === v); return k ? T(k.key) : v; };
  const getRelationshipLabel = (v: string | null) => { const k = RELATIONSHIP_KEYS.find(o => o.value === v); return k ? T(k.key) : v; };

  const maskEmail = (email: string) => {
    if (!email) return "";
    const [local, domain] = email.split("@");
    if (!local) return email;
    if (local.length <= 2) return `${local[0]}*@${domain || ""}`;
    const stars = "*".repeat(Math.max(3, local.length - 2));
    return `${local[0]}${stars}${local[local.length - 1]}@${domain || ""}`;
  };
  const maskPhone = (phone: string) => {
    if (!phone) return "";
    if (phone.length <= 4) return "*".repeat(phone.length);
    const stars = "*".repeat(phone.length - 4);
    return `${phone.slice(0, 2)}${stars}${phone.slice(-2)}`;
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? "bg-gray-950 text-gray-100" : "space-light bg-gray-50 text-gray-900"}`}>
        <FancySpinner className="h-8 w-8 text-pink-500" />
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-4 ${isDark ? "bg-gray-950 text-gray-100" : "space-light bg-gray-50 text-gray-900"}`}>
        <p className="text-lg font-semibold">{T("profile.notFound")}</p>
        <Button onClick={() => navigate("/space")} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" /> {T("misc.goBack")}
        </Button>
      </div>
    );
  }

  const hasAnyInfo = profileUser.bio || profileUser.date_of_birth || profileUser.gender || profileUser.relationship_status || profileUser.workplace || profileUser.education || profileUser.hometown;

  return (
    <div className={`min-h-screen ${isDark ? "bg-gray-950 text-gray-100" : "space-light bg-gray-50 text-gray-900"}`}>
      {/* Header */}
      <div className={`sticky top-0 z-40 border-b ${isDark ? "bg-gray-900/95 border-gray-800" : "bg-white/95 border-pink-100"} backdrop-blur-lg`}>
        <div className="max-w-2xl mx-auto flex items-center gap-3 px-4 py-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/space")}
            className={isDark ? "text-gray-300 hover:bg-gray-800" : "text-black hover:bg-pink-50"}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-base">{T("profile.title")}</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Profile Header */}
        <div className="flex flex-col items-center gap-3 pb-4">
          <div className="relative">
            <AvatarWithFrame
              src={profileUser.avatar_url}
              fallback={(profileUser.full_name || profileUser.email || "?")[0]?.toUpperCase()}
              frame={profileUser.avatar_frame}
              size={96}
              isDark={isDark}
            />
            {isOwnProfile && (
              <div className="absolute -bottom-1 right-0 flex gap-1 z-30">
                <label className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer transition-colors ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
                  {uploadingAvatar ? <FancySpinner className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                </label>
                <button
                  onClick={() => setShowFrameSelector(true)}
                  className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${isDark ? "bg-purple-600 hover:bg-purple-700" : "bg-purple-500 hover:bg-purple-600"} text-white`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isOwnProfile && editingName ? (
              <div className="flex gap-2 items-center">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                  placeholder={T("profile.namePlaceholder")}
                  disabled={savingName}
                />
                <Button size="sm" className={`h-8 px-2 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`} onClick={handleSaveName} disabled={savingName || !newName.trim()}>
                  {savingName ? <FancySpinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                </Button>
                <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditingName(false)} disabled={savingName}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <>
                <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                  {profileUser.full_name || profileUser.email.split("@")[0]}
                </h2>
                {profileUser.is_member && (
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "bg-pink-100 text-pink-600 border border-pink-200"}`}>
                    MiraiJC
                  </span>
                )}
                {isOwnProfile && (
                  <Button
                    size="sm" variant="ghost"
                    className={`h-7 w-7 p-0 ${isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-pink-50"}`}
                    onClick={() => { setNewName(profileUser.full_name || ""); setEditingName(true); }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>

          {profileUser.bio && (
            <p className={`text-sm text-center max-w-md ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              {profileUser.bio}
            </p>
          )}

          <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            {isOwnProfile ? profileUser.email : maskEmail(profileUser.email)}
          </p>

          {/* Friendship actions */}
          {user && profileUser.id !== user.id && (
            <div className="flex items-center gap-2 mt-1">
              {friendship?.status === "pending" && friendship.direction === "received" ? (
                <>
                  <Button size="sm" onClick={handleFriendAction} className={`${isDark ? "bg-green-600 hover:bg-green-700" : "bg-green-500 hover:bg-green-600"} text-white`}>
                    <UserCheck className="h-4 w-4 mr-1.5" />{T("profile.accept")}
                  </Button>
                  <Button
                    size="sm" variant="outline"
                    onClick={async () => {
                      await supabase.from("friendships").delete().or(`and(requester_id.eq.${profileUser.id},addressee_id.eq.${user.id})`);
                      setFriendship(null);
                       toast({ title: T("profile.declinedRequest") });
                    }}
                    className={isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}
                  >
                    <X className="h-4 w-4 mr-1.5" />{T("profile.decline")}
                  </Button>
                </>
              ) : (
                <Button
                  size="sm" onClick={handleFriendAction}
                  variant={friendship?.status === "accepted" ? "outline" : "default"}
                  className={
                    !friendship
                      ? `${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`
                      : friendship.status === "pending" && friendship.direction === "sent"
                      ? `${isDark ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-500"} cursor-default`
                      : `${isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : "border-gray-300 text-black hover:bg-gray-50 bg-white"}`
                  }
                  disabled={friendship?.status === "pending" && friendship.direction === "sent"}
                >
                   {!friendship && <><UserPlus className="h-4 w-4 mr-1.5" />{T("profile.addFriend")}</>}
                   {friendship?.status === "pending" && friendship.direction === "sent" && <><Clock className="h-4 w-4 mr-1.5" />{T("profile.requestSent")}</>}
                   {friendship?.status === "accepted" && <><UserCheck className="h-4 w-4 mr-1.5" />{T("profile.friends")}</>}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Personal Info Section */}
        <div className={`border-t pt-4 mb-4 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
          <div className="flex items-center justify-between mb-3">
             <h3 className={`text-sm font-semibold ${isDark ? "text-gray-300" : "text-gray-700"}`}>
               {T("profile.personalInfo")}
            </h3>
            {isOwnProfile && !editingInfo && (
              <Button size="sm" variant="ghost" onClick={handleStartEditInfo}
                className={`h-7 px-2 ${isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-pink-50"}`}>
                <Pencil className="h-3.5 w-3.5 mr-1" /> {T("profile.edit")}
              </Button>
            )}
          </div>

          {editingInfo && isOwnProfile ? (
            <div className={`rounded-lg p-3 space-y-3 ${isDark ? "bg-gray-900/50" : "bg-pink-50/50"}`}>
              <div className="space-y-1.5">
                 <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.bio")}</Label>
                 <Textarea
                   value={infoForm.bio}
                   onChange={(e) => setInfoForm(f => ({ ...f, bio: e.target.value }))}
                   placeholder={T("profile.bioPlaceholder")}
                   maxLength={200}
                   rows={2}
                   className={`text-sm resize-none ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                 />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.dob")}</Label>
                  <Input
                    type="date"
                    value={infoForm.date_of_birth}
                    onChange={(e) => setInfoForm(f => ({ ...f, date_of_birth: e.target.value }))}
                    className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.gender")}</Label>
                  <Select value={infoForm.gender} onValueChange={(v) => setInfoForm(f => ({ ...f, gender: v }))}>
                    <SelectTrigger className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}>
                       <SelectValue placeholder={T("profile.select")} />
                     </SelectTrigger>
                     <SelectContent className={isDark ? "" : "bg-white border-pink-200 text-gray-900"}>
                       {GENDER_KEYS.map(o => <SelectItem key={o.value} value={o.value} className={isDark ? "" : "text-gray-900 focus:bg-pink-50 focus:text-gray-900"}>{T(o.key)}</SelectItem>)}
                     </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                 <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.relationship")}</Label>
                 <Select value={infoForm.relationship_status} onValueChange={(v) => setInfoForm(f => ({ ...f, relationship_status: v }))}>
                   <SelectTrigger className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}>
                     <SelectValue placeholder={T("profile.select")} />
                   </SelectTrigger>
                     <SelectContent className={isDark ? "" : "bg-white border-pink-200 text-gray-900"}>
                       {RELATIONSHIP_KEYS.map(o => <SelectItem key={o.value} value={o.value} className={isDark ? "" : "text-gray-900 focus:bg-pink-50 focus:text-gray-900"}>{T(o.key)}</SelectItem>)}
                     </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                 <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.hometown")}</Label>
                 <Input
                   value={infoForm.hometown}
                   onChange={(e) => setInfoForm(f => ({ ...f, hometown: e.target.value }))}
                   placeholder={T("profile.hometownPlaceholder")}
                   maxLength={100}
                   className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                 />
              </div>
              <div className="space-y-1.5">
                 <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.education")}</Label>
                 <Input
                   value={infoForm.education}
                   onChange={(e) => setInfoForm(f => ({ ...f, education: e.target.value }))}
                   placeholder={T("profile.educationPlaceholder")}
                   maxLength={100}
                   className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                 />
              </div>
              <div className="space-y-1.5">
                 <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("profile.workplace")}</Label>
                 <Input
                   value={infoForm.workplace}
                   onChange={(e) => setInfoForm(f => ({ ...f, workplace: e.target.value }))}
                   placeholder={T("profile.workplacePlaceholder")}
                   maxLength={100}
                   className={`h-8 text-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200 text-gray-900"}`}
                 />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={handleSaveInfo} disabled={savingInfo}
                  className={`${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
                  {savingInfo ? <FancySpinner className="h-3.5 w-3.5 mr-1" /> : <Check className="h-3.5 w-3.5 mr-1" />}
                   {T("misc.save")}
                 </Button>
                 <Button size="sm" variant="ghost" onClick={() => setEditingInfo(false)} disabled={savingInfo}>
                   {T("misc.cancel")}
                 </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {!hasAnyInfo && isOwnProfile && (
                 <p className={`text-sm py-2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                   {T("profile.noInfo")}
                </p>
              )}
              {profileUser.date_of_birth && (
                <InfoRow icon={<Cake className="h-4 w-4" />} label={T("profile.dob")} value={format(new Date(profileUser.date_of_birth), "dd/MM/yyyy")} isDark={isDark} />
              )}
              {profileUser.gender && profileUser.gender !== "prefer_not_to_say" && (
                <InfoRow icon={<User2 className="h-4 w-4" />} label={T("profile.gender")} value={getGenderLabel(profileUser.gender) || ""} isDark={isDark} />
              )}
              {profileUser.relationship_status && profileUser.relationship_status !== "prefer_not_to_say" && (
                <InfoRow icon={<HeartHandshake className="h-4 w-4" />} label={T("profile.relationship")} value={getRelationshipLabel(profileUser.relationship_status) || ""} isDark={isDark} />
              )}
              {profileUser.hometown && (
                <InfoRow icon={<MapPin className="h-4 w-4" />} label={T("profile.hometown")} value={profileUser.hometown} isDark={isDark} />
              )}
              {profileUser.education && (
                <InfoRow icon={<GraduationCap className="h-4 w-4" />} label={T("profile.education")} value={profileUser.education} isDark={isDark} />
              )}
              {profileUser.workplace && (
                <InfoRow icon={<Briefcase className="h-4 w-4" />} label={T("profile.worksAt")} value={profileUser.workplace} isDark={isDark} />
              )}
              <InfoRow
                icon={<Mail className="h-4 w-4" />}
                label="Email"
                value={isOwnProfile ? profileUser.email : maskEmail(profileUser.email)}
                isDark={isDark}
              />
              {profileUser.phone && (
                <InfoRow
                  icon={<Phone className="h-4 w-4" />}
                  label={lang === "en" ? "Phone" : lang === "ja" ? "電話" : "Số điện thoại"}
                  value={isOwnProfile ? profileUser.phone : maskPhone(profileUser.phone)}
                  isDark={isDark}
                />
              )}
            </div>
          )}
        </div>

        {/* Posts */}
        <div className={`border-t pt-4 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
           <h3 className={`text-sm font-semibold mb-3 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
             {T("profile.posts")} ({posts.length})
           </h3>
           {posts.length === 0 ? (
             <p className={`text-sm text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>{T("post.noPostsYet")}</p>
           ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div key={post.id} className={`rounded-xl p-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
                  {post.content && (
                    <div className={`text-sm mb-2 whitespace-pre-wrap ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                      {post.content.length > 300 && !expandedPosts.has(post.id) ? (
                        <>
                          {post.content.slice(0, 300)}...
                          <button
                            onClick={() => setExpandedPosts(prev => { const n = new Set(prev); n.add(post.id); return n; })}
                            className={`ml-1 font-semibold ${isDark ? "text-pink-400" : "text-pink-500"}`}
                          >
                            {T("post.expandMore")}
                          </button>
                        </>
                      ) : (
                        <>
                          {post.content}
                          {post.content.length > 300 && (
                            <button
                              onClick={() => setExpandedPosts(prev => { const n = new Set(prev); n.delete(post.id); return n; })}
                              className={`ml-1 font-semibold ${isDark ? "text-pink-400" : "text-pink-500"}`}
                            >
                              {T("post.collapse")}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  {post.content && <LinkPreviewCard content={post.content} isDark={isDark} />}
                  {post.is_ai_content && (
                     <p className={`text-xs italic mb-1.5 ${isDark ? "text-purple-400" : "text-purple-500"}`}>
                       {T("post.aiContent")}
                     </p>
                  )}
                  <div className="mb-2">
                    {post.is_sensitive && !revealedSensitive.has(post.id) ? (
                      <div className={`rounded-lg flex flex-col items-center justify-center gap-2 py-8 ${isDark ? "bg-gray-800/80" : "bg-gray-100"}`}>
                        <EyeOff className={`h-6 w-6 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
                         <p className={`text-xs font-semibold ${isDark ? "text-gray-300" : "text-gray-600"}`}>{T("sensitive.title")}</p>
                         <Button size="sm" variant="outline"
                           onClick={() => setRevealedSensitive(prev => { const n = new Set(prev); n.add(post.id); return n; })}
                           className={`text-xs rounded-full ${isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}`}>
                           <Eye className="h-3.5 w-3.5 mr-1" /> {T("sensitive.view")}
                         </Button>
                      </div>
                    ) : (
                      <div className="relative">
                        {post.repost_of?.is_polaroid ? (
                          <PolaroidPostDisplay
                            postId={post.repost_of.id}
                            userId={user?.id || null}
                            postAuthorId={post.repost_of.user_id}
                            isDark={isDark}
                            singleItemId={post.repost_polaroid_item_id || undefined}
                            originalPostId={post.repost_of.id}
                          />
                        ) : post.is_polaroid ? (
                          <PolaroidPostDisplay
                            postId={post.id}
                            userId={user?.id || null}
                            postAuthorId={post.user_id || profileId!}
                            isDark={isDark}
                          />
                        ) : post.repost_of ? (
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
                        ) : (
                          <FacebookMediaGrid
                            urls={post.media_urls && post.media_urls.length > 0 ? post.media_urls : (post.image_url ? [post.image_url] : [])}
                            isDark={isDark}
                          />
                        )}
                        {post.is_sensitive && revealedSensitive.has(post.id) && (
                          <button
                            onClick={() => setRevealedSensitive(prev => { const n = new Set(prev); n.delete(post.id); return n; })}
                            className={`absolute top-2 right-2 px-2 py-1 rounded-full text-[10px] font-medium ${isDark ? "bg-gray-900/80 text-gray-300 hover:bg-gray-900" : "bg-white/80 text-black hover:bg-white"}`}
                          >
                             <EyeOff className="h-3 w-3 inline mr-1" />{T("sensitive.blur")}
                           </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className={`flex items-center gap-4 text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {post.likes_count}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {post.comments_count}</span>
                    <span>{formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: dateLocale })}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Avatar Frame Selector */}
      {isOwnProfile && (
        <AvatarFrameSelector
          open={showFrameSelector}
          onOpenChange={setShowFrameSelector}
          userId={user!.id}
          currentFrame={profileUser.avatar_frame}
          avatarUrl={profileUser.avatar_url}
          avatarFallback={(profileUser.full_name || profileUser.email || "?")[0]?.toUpperCase()}
          isDark={isDark}
          onFrameChanged={(frame) => setProfileUser(prev => prev ? { ...prev, avatar_frame: frame } : prev)}
        />
      )}
    </div>
  );
};

const InfoRow = ({ icon, label, value, isDark }: { icon: React.ReactNode; label: string; value: string; isDark: boolean }) => (
  <div className="flex items-center gap-2.5">
    <span className={isDark ? "text-gray-500" : "text-gray-400"}>{icon}</span>
    <span className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>{label}:</span>
    <span className={`text-sm font-medium ${isDark ? "text-gray-200" : "text-gray-800"}`}>{value}</span>
  </div>
);

export default SpaceProfile;
