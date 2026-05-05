import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ImageIcon, Video, X, Film, UserPlus, Check, Hash, Plus } from "lucide-react";
import { Camera } from "lucide-react";
import { processMediaFile, getMediaType, compressImageForPolaroid } from "@/lib/mediaCompression";
import { useToast } from "@/hooks/use-toast";
import { type PostTag } from "@/lib/postTags";
import { usePostTags } from "@/hooks/usePostTags";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import SuggestTagDialog from "@/components/SuggestTagDialog";
import LinkPreviewCard from "@/components/LinkPreviewCard";

import { FancySpinner } from "@/components/FancySpinner";
interface TaggableFriend {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string;
}

interface CreatePostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  userProfile: { full_name: string | null; avatar_url: string | null } | null;
  isDark: boolean;
  onPostCreated: () => void;
}

const CreatePostDialog = ({ open, onOpenChange, userId, userProfile, isDark, onPostCreated }: CreatePostDialogProps) => {
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const { isSuperAdmin } = useAuth();
  const T = (key: string) => t(key, lang);
  const [content, setContent] = useState("");
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<{ url: string; type: 'image' | 'video' }[]>([]);
  const [posting, setPosting] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState<number | null>(null);
  const [isPolaroidMode, setIsPolaroidMode] = useState(false);
  const [polaroidCaptions, setPolaroidCaptions] = useState<Record<number, string>>({});

  // Tagging
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const [friends, setFriends] = useState<TaggableFriend[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [taggedFriends, setTaggedFriends] = useState<TaggableFriend[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const { tags: POST_TAGS } = usePostTags();
  const [showSuggestTagInCreate, setShowSuggestTagInCreate] = useState(false);

  // Fetch friends for tagging
  const fetchFriends = useCallback(async () => {
    setFriendsLoading(true);
    const { data: friendships } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
      .eq("status", "accepted");

    if (!friendships || friendships.length === 0) {
      setFriends([]);
      setFriendsLoading(false);
      return;
    }

    const friendIds = friendships.map(f =>
      f.requester_id === userId ? f.addressee_id : f.requester_id
    );

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, email")
      .in("id", friendIds);

    setFriends(profiles || []);
    setFriendsLoading(false);
  }, [userId]);

  useEffect(() => {
    if (open) fetchFriends();
    if (!open) {
      setContent("");
      setMediaFiles([]);
      setMediaPreviews([]);
      setTaggedFriends([]);
      setSelectedTags([]);
      setShowTagPicker(false);
      setTagSearch("");
      setCompressionProgress(null);
      setIsPolaroidMode(false);
      setPolaroidCaptions({});
    }
  }, [open, fetchFriends]);

  const handleMediaSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 10 - mediaFiles.length;
    const toAdd = files.slice(0, remaining);
    const newPreviews = toAdd.map(f => ({
      url: URL.createObjectURL(f),
      type: getMediaType(f) as 'image' | 'video',
    }));
    setMediaFiles(prev => [...prev, ...toAdd]);
    setMediaPreviews(prev => [...prev, ...newPreviews]);
    e.target.value = '';
  };

  const removeMedia = (index: number) => {
    URL.revokeObjectURL(mediaPreviews[index].url);
    setMediaFiles(prev => prev.filter((_, i) => i !== index));
    setMediaPreviews(prev => prev.filter((_, i) => i !== index));
    setPolaroidCaptions(prev => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const ki = parseInt(k);
        if (ki < index) next[ki] = v;
        else if (ki > index) next[ki - 1] = v;
      });
      return next;
    });
  };

  const toggleTag = (friend: TaggableFriend) => {
    setTaggedFriends(prev =>
      prev.some(f => f.id === friend.id)
        ? prev.filter(f => f.id !== friend.id)
        : [...prev, friend]
    );
  };

  const togglePostTag = (tagValue: string) => {
    setSelectedTags(prev =>
      prev.includes(tagValue)
        ? prev.filter(t => t !== tagValue)
        : [...prev, tagValue]
    );
  };

  const handlePost = async () => {
    if (!content.trim() && mediaFiles.length === 0) return;
    if (selectedTags.length === 0) {
      toast({ title: "Vui lòng chọn ít nhất 1 tag!", variant: "destructive" });
      return;
    }

    // Check for active post ban
    const { data: postBans } = await supabase
      .from("space_post_bans" as any)
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true);
    const activeBan = (postBans as any[] || []).find((b: any) =>
      !b.banned_until || new Date(b.banned_until) > new Date()
    );
    if (activeBan) {
      const until = activeBan.banned_until
        ? `đến ${new Date(activeBan.banned_until).toLocaleDateString('vi-VN')}`
        : "vĩnh viễn";
      toast({
        title: "Bạn đang bị cấm đăng bài",
        description: `Lý do: ${activeBan.reason}. Thời hạn: ${until}`,
        variant: "destructive",
      });
      return;
    }

    setPosting(true);
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < mediaFiles.length; i++) {
        const file = mediaFiles[i];
        setCompressionProgress(null);
        let fileToUpload: File;
        if (isPolaroidMode && file.type.startsWith('image/')) {
          setCompressionProgress(50);
          fileToUpload = await compressImageForPolaroid(file);
          setCompressionProgress(100);
        } else {
          const result = await processMediaFile(file, (p) => {
            setCompressionProgress(Math.round(p * 100));
          });
          fileToUpload = result.file;
        }
        const ext = fileToUpload.name.split(".").pop() || 'bin';
        const path = `${userId}/${Date.now()}_${i}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("space-images").upload(path, fileToUpload);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("space-images").getPublicUrl(path);
        uploadedUrls.push(urlData.publicUrl);
      }

      const firstImageUrl = uploadedUrls.length > 0 ? uploadedUrls[0] : null;

      const { data: newPost, error } = await supabase.from("space_posts").insert({
        user_id: userId,
        content: content.trim() || null,
        image_url: firstImageUrl,
        media_urls: uploadedUrls.length > 0 ? uploadedUrls : null,
        tags: selectedTags,
        is_polaroid: isPolaroidMode,
      } as any).select("id").single();

      if (error) throw error;

      // Insert polaroid items if in polaroid mode
      if (isPolaroidMode && newPost && uploadedUrls.length > 0) {
        const polaroidInserts = uploadedUrls.map((url, idx) => ({
          post_id: newPost.id,
          image_url: url,
          caption: polaroidCaptions[idx]?.trim() || null,
          display_order: idx,
        }));
        await supabase.from("polaroid_items").insert(polaroidInserts);
      }

      // Insert tags
      if (newPost && taggedFriends.length > 0) {
        const tagInserts = taggedFriends.map(f => ({
          post_id: newPost.id,
          tagged_user_id: f.id,
        }));
        await supabase.from("space_post_tags").insert(tagInserts);

        // Send notifications to tagged friends
        const senderName = userProfile?.full_name || "Ai đó";
        const notifications = taggedFriends.map(f => ({
          user_id: f.id,
          actor_id: userId,
          reference_id: newPost.id,
          type: "post_tag",
          title: "Được gắn thẻ",
          content: `${senderName} đã gắn thẻ bạn trong một bài viết`,
        }));
        await supabase.from("space_notifications").insert(notifications);
      }

      onOpenChange(false);
      onPostCreated();
      toast({ title: "Đã đăng bài thành công!" });
    } catch (err: any) {
      toast({ title: "Lỗi khi đăng bài", description: err.message, variant: "destructive" });
    } finally {
      setPosting(false);
      setCompressionProgress(null);
    }
  };

  const filteredFriends = friends.filter(f => {
    if (tagSearch.trim()) {
      const q = tagSearch.toLowerCase();
      return (f.full_name?.toLowerCase().includes(q) || f.email.toLowerCase().includes(q));
    }
    return true;
  });

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-lg max-h-[85vh] flex flex-col p-0 gap-0 ${isDark ? "bg-gray-900 border-gray-800 text-gray-100" : "bg-white border-pink-100"}`}>
        <DialogHeader className={`px-4 py-3 border-b ${isDark ? "border-gray-800" : "border-gray-100"}`}>
          <DialogTitle className={`text-center text-base ${isDark ? "text-gray-100" : "text-gray-900"}`}>Tạo bài viết</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {/* Polaroid toggle - superadmin only */}
          {isSuperAdmin && (
            <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${isDark ? "bg-amber-900/20 border border-amber-800/40" : "bg-amber-50 border border-amber-200"}`}>
              <div className="flex items-center gap-2">
                <Camera className={`h-4 w-4 ${isDark ? "text-amber-400" : "text-amber-600"}`} />
                <Label className={`text-xs font-medium cursor-pointer ${isDark ? "text-amber-300" : "text-amber-700"}`}>
                  Chế độ Giám sát / Polaroid
                </Label>
              </div>
              <Switch
                checked={isPolaroidMode}
                onCheckedChange={setIsPolaroidMode}
                className="data-[state=checked]:bg-amber-500"
              />
            </div>
          )}

          {/* User info */}
          <div className="flex items-center gap-2.5">
            <Avatar className="h-10 w-10">
              <AvatarImage src={userProfile?.avatar_url || ""} />
              <AvatarFallback className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                {(userProfile?.full_name || "?")[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className={`text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                {userProfile?.full_name || "Người dùng"}
              </p>
              {taggedFriends.length > 0 && (
                <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  cùng với{" "}
                  <span className="font-medium">
                    {taggedFriends.length <= 2
                      ? taggedFriends.map(f => f.full_name || "Người dùng").join(" và ")
                      : `${taggedFriends[0].full_name || "Người dùng"} và ${taggedFriends.length - 1} người khác`
                    }
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Tag picker */}
          <div className="space-y-1.5">
            <p className={`text-xs font-semibold ${isDark ? "text-gray-300" : "text-gray-600"}`}>
              <Hash className="h-3.5 w-3.5 inline mr-1" />
              Chọn tag <span className={`font-normal ${isDark ? "text-gray-500" : "text-gray-400"}`}>(bắt buộc)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {POST_TAGS.map(tag => {
                const isSelected = selectedTags.includes(tag.value);
                return (
                  <button
                    key={tag.value}
                    type="button"
                    onClick={() => togglePostTag(tag.value)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                      isSelected
                        ? `${isDark ? tag.darkColor : tag.color} ${isDark ? tag.darkTextColor : tag.textColor} ring-1 ring-current`
                        : `${isDark ? "bg-gray-800 text-gray-400 hover:bg-gray-700" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setShowSuggestTagInCreate(true)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isDark ? "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-pink-400" : "bg-gray-100 text-gray-400 hover:bg-gray-200 hover:text-pink-500"
                      }`}
                    >
                      +
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">Đề xuất tag</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>

          {/* Content input */}
          <Textarea
            placeholder={`${userProfile?.full_name || "Bạn"} đang nghĩ gì?`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className={`resize-none border-0 focus-visible:ring-0 text-base min-h-[120px] p-0 ${isDark ? "bg-transparent text-gray-100 placeholder:text-gray-500" : "bg-transparent text-gray-900 placeholder:text-gray-400"}`}
          />

          {/* Link previews */}
          {content.trim() && <LinkPreviewCard content={content} isDark={isDark} />}

          {/* Media previews */}
          {mediaPreviews.length > 0 && (
            <div className={`grid ${isPolaroidMode ? "grid-cols-2" : "grid-cols-3"} gap-2`}>
              {mediaPreviews.map((preview, idx) => (
                <div key={idx} className={`relative rounded-lg overflow-hidden ${isPolaroidMode ? "" : "aspect-square"}`}>
                  {preview.type === 'video' ? (
                    <video src={preview.url} className="w-full h-full object-cover" muted />
                  ) : (
                    <img src={preview.url} alt="Preview" className={`w-full object-cover ${isPolaroidMode ? "aspect-[3/4] rounded-lg" : "h-full"}`} />
                  )}
                  <Button variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={() => removeMedia(idx)}>
                    <X className="h-3 w-3" />
                  </Button>
                  {isPolaroidMode && preview.type === 'image' && (
                    <div className="mt-1">
                      <Textarea
                        placeholder={`Caption ảnh ${idx + 1}...`}
                        value={polaroidCaptions[idx] || ""}
                        onChange={(e) => setPolaroidCaptions(prev => ({ ...prev, [idx]: e.target.value }))}
                        rows={2}
                        className={`text-[11px] resize-none ${isDark ? "bg-gray-800 border-gray-700 text-gray-200" : "bg-gray-50 border-gray-200 text-gray-700"}`}
                      />
                    </div>
                  )}
                  {preview.type === 'video' && (
                    <div className="absolute bottom-1 left-1"><Film className="h-4 w-4 text-white drop-shadow" /></div>
                  )}
                </div>
              ))}
            </div>
          )}

          {compressionProgress !== null && (
            <div className="space-y-1">
              <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{T("createPost.compressing")}... {compressionProgress}%</p>
              <Progress value={compressionProgress} className="h-1.5" />
            </div>
          )}

          {/* Tag picker */}
          {showTagPicker && (
            <div className={`rounded-lg border p-2 space-y-2 ${isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"}`}>
              <div className="flex items-center justify-between">
                <p className={`text-xs font-semibold ${isDark ? "text-gray-300" : "text-gray-600"}`}>{T("createPost.tagFriends")}</p>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowTagPicker(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              <Input
                placeholder={T("createPost.searchFriends")}
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                className={`h-8 text-xs ${isDark ? "bg-gray-900 border-gray-700" : "bg-white border-gray-200"}`}
              />
              <ScrollArea className="max-h-[150px]">
                {friendsLoading ? (
                  <div className="flex justify-center py-3"><FancySpinner className="h-4 w-4" /></div>
                ) : filteredFriends.length === 0 ? (
                  <p className={`text-xs text-center py-3 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    {friends.length === 0 ? T("createPost.noFriends") : T("createPost.notFound")}
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {filteredFriends.map(f => {
                      const isTagged = taggedFriends.some(t => t.id === f.id);
                      return (
                        <button
                          key={f.id}
                          onClick={() => toggleTag(f)}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
                            isTagged
                              ? isDark ? "bg-pink-900/30" : "bg-pink-50"
                              : isDark ? "hover:bg-gray-700" : "hover:bg-gray-100"
                          }`}
                        >
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={f.avatar_url || ""} />
                            <AvatarFallback className={`text-[10px] ${isDark ? "bg-gray-700 text-gray-400" : "bg-pink-50 text-pink-500"}`}>
                              {(f.full_name || f.email)[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className={`text-xs font-medium flex-1 truncate ${isDark ? "text-gray-200" : "text-gray-700"}`}>
                            {f.full_name || f.email.split("@")[0]}
                          </span>
                          {isTagged && <Check className={`h-3.5 w-3.5 shrink-0 ${isDark ? "text-pink-400" : "text-pink-500"}`} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>
          )}
        </div>

        {/* Bottom actions */}
        <div className={`px-4 py-3 border-t space-y-2.5 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
          <div className={`flex items-center justify-between rounded-lg border px-3 py-2 ${isDark ? "border-gray-700" : "border-gray-200"}`}>
            <span className={`text-xs font-medium ${isDark ? "text-gray-300" : "text-gray-600"}`}>Thêm vào bài viết</span>
            <div className="flex items-center gap-1.5">
              <label className={`cursor-pointer p-1 rounded transition-colors ${isDark ? "text-green-400 hover:bg-gray-800" : "text-green-500 hover:bg-gray-100"}`}>
                <ImageIcon className="h-5 w-5" />
                <input type="file" accept="image/*" multiple className="hidden" onChange={handleMediaSelect} />
              </label>
              <label className={`cursor-pointer p-1 rounded transition-colors ${isDark ? "text-red-400 hover:bg-gray-800" : "text-red-500 hover:bg-gray-100"}`}>
                <Video className="h-5 w-5" />
                <input type="file" accept="video/*" multiple className="hidden" onChange={handleMediaSelect} />
              </label>
              <button
                onClick={() => setShowTagPicker(!showTagPicker)}
                className={`p-1 rounded transition-colors ${
                  taggedFriends.length > 0
                    ? isDark ? "text-blue-400 bg-blue-900/30" : "text-blue-500 bg-blue-50"
                    : isDark ? "text-blue-400 hover:bg-gray-800" : "text-blue-500 hover:bg-gray-100"
                }`}
              >
                <UserPlus className="h-5 w-5" />
              </button>
            </div>
          </div>

          <Button
            onClick={handlePost}
            disabled={posting || (!content.trim() && mediaFiles.length === 0) || selectedTags.length === 0}
            className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700 text-white disabled:bg-gray-800 disabled:text-gray-600" : "bg-pink-500 hover:bg-pink-600 text-white disabled:bg-gray-200 disabled:text-gray-400"}`}
          >
            {posting ? <FancySpinner className="h-4 w-4 mr-2" /> : null}
            Đăng
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    <SuggestTagDialog open={showSuggestTagInCreate} onOpenChange={setShowSuggestTagInCreate} isDark={isDark} userId={userId} />
    </>
  );
};

export default CreatePostDialog;
