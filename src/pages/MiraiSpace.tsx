import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Heart, MessageCircle, Send, Image as ImageIcon, X, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

interface Post {
  id: string;
  user_id: string;
  content: string | null;
  image_url: string | null;
  created_at: string;
  profiles?: { full_name: string | null; avatar_url: string | null; email: string } | null;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
}

interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: { full_name: string | null; avatar_url: string | null } | null;
}

const MiraiSpace = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContent, setNewContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentLoading, setCommentLoading] = useState<Record<string, boolean>>({});

  const fetchPosts = useCallback(async () => {
    const { data: postsData, error } = await supabase
      .from("space_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("Error fetching posts:", error);
      return;
    }

    // Fetch profiles, likes count, comments count for each post
    const enrichedPosts = await Promise.all(
      (postsData || []).map(async (post) => {
        const [profileRes, likesRes, commentsRes, userLikeRes] = await Promise.all([
          supabase.from("profiles").select("full_name, avatar_url, email").eq("id", post.user_id).single(),
          supabase.from("space_likes").select("id", { count: "exact", head: true }).eq("post_id", post.id),
          supabase.from("space_comments").select("id", { count: "exact", head: true }).eq("post_id", post.id),
          user
            ? supabase.from("space_likes").select("id").eq("post_id", post.id).eq("user_id", user.id).maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

        return {
          ...post,
          profiles: profileRes.data,
          likes_count: likesRes.count || 0,
          comments_count: commentsRes.count || 0,
          is_liked: !!userLikeRes.data,
        };
      })
    );

    setPosts(enrichedPosts);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchPosts();

    const channel = supabase
      .channel("space-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "space_posts" }, () => fetchPosts())
      .on("postgres_changes", { event: "*", schema: "public", table: "space_likes" }, () => fetchPosts())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchPosts]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handlePost = async () => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập để đăng bài", variant: "destructive" });
      return;
    }
    if (!newContent.trim() && !imageFile) return;

    setPosting(true);
    let imageUrl: string | null = null;

    try {
      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("space-images").upload(path, imageFile);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("space-images").getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }

      const { error } = await supabase.from("space_posts").insert({
        user_id: user.id,
        content: newContent.trim() || null,
        image_url: imageUrl,
      });

      if (error) throw error;

      setNewContent("");
      setImageFile(null);
      setImagePreview(null);
      toast({ title: "Đã đăng bài thành công!" });
    } catch (err: any) {
      toast({ title: "Lỗi khi đăng bài", description: err.message, variant: "destructive" });
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!user) {
      toast({ title: "Vui lòng đăng nhập để thích bài viết", variant: "destructive" });
      return;
    }

    if (isLiked) {
      await supabase.from("space_likes").delete().eq("post_id", postId).eq("user_id", user.id);
    } else {
      await supabase.from("space_likes").insert({ post_id: postId, user_id: user.id });
    }
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, is_liked: !isLiked, likes_count: isLiked ? p.likes_count - 1 : p.likes_count + 1 }
          : p
      )
    );
  };

  const handleDeletePost = async (postId: string) => {
    const { error } = await supabase.from("space_posts").delete().eq("id", postId);
    if (error) {
      toast({ title: "Lỗi khi xóa bài", variant: "destructive" });
    }
  };

  const toggleComments = async (postId: string) => {
    const next = new Set(expandedComments);
    if (next.has(postId)) {
      next.delete(postId);
    } else {
      next.add(postId);
      if (!comments[postId]) {
        await fetchComments(postId);
      }
    }
    setExpandedComments(next);
  };

  const fetchComments = async (postId: string) => {
    const { data } = await supabase
      .from("space_comments")
      .select("*")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    if (data) {
      const enriched = await Promise.all(
        data.map(async (c) => {
          const { data: profile } = await supabase.from("profiles").select("full_name, avatar_url").eq("id", c.user_id).single();
          return { ...c, profiles: profile };
        })
      );
      setComments((prev) => ({ ...prev, [postId]: enriched }));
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
    const { error } = await supabase.from("space_comments").insert({
      post_id: postId,
      user_id: user.id,
      content,
    });

    if (!error) {
      setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
      await fetchComments(postId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p)));
    }
    setCommentLoading((prev) => ({ ...prev, [postId]: false }));
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-2xl mx-auto flex items-center gap-3 px-4 py-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-purple-500 bg-clip-text text-transparent">
            MiraiSpace
          </h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {/* Create Post */}
        {user && (
          <Card className="p-4 space-y-3">
            <Textarea
              placeholder="Bạn đang nghĩ gì?"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              className="resize-none border-0 focus-visible:ring-0 text-base min-h-[60px]"
            />
            {imagePreview && (
              <div className="relative">
                <img src={imagePreview} alt="Preview" className="rounded-lg max-h-60 object-cover w-full" />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7"
                  onClick={() => { setImageFile(null); setImagePreview(null); }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
            <div className="flex items-center justify-between">
              <label className="cursor-pointer text-muted-foreground hover:text-foreground transition-colors">
                <ImageIcon className="h-5 w-5" />
                <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
              </label>
              <Button onClick={handlePost} disabled={posting || (!newContent.trim() && !imageFile)} size="sm">
                {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Đăng"}
              </Button>
            </div>
          </Card>
        )}

        {/* Posts */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-lg font-medium">Chưa có bài viết nào</p>
            <p className="text-sm">Hãy là người đầu tiên chia sẻ!</p>
          </div>
        ) : (
          posts.map((post) => (
            <Card key={post.id} className="overflow-hidden">
              {/* Post Header */}
              <div className="flex items-center gap-3 p-4 pb-2">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={post.profiles?.avatar_url || ""} />
                  <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                    {(post.profiles?.full_name || "?")[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{post.profiles?.full_name || "Người dùng"}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: vi })}
                  </p>
                </div>
                {user && (user.id === post.user_id) && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => handleDeletePost(post.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {/* Post Content */}
              {post.content && <p className="px-4 pb-2 text-sm whitespace-pre-wrap">{post.content}</p>}
              {post.image_url && (
                <img src={post.image_url} alt="" className="w-full max-h-[500px] object-cover" loading="lazy" />
              )}

              {/* Actions */}
              <div className="flex items-center gap-1 px-4 py-2 border-t border-border">
                <Button
                  variant="ghost"
                  size="sm"
                  className={`gap-1.5 ${post.is_liked ? "text-red-500" : "text-muted-foreground"}`}
                  onClick={() => handleLike(post.id, post.is_liked)}
                >
                  <Heart className={`h-4 w-4 ${post.is_liked ? "fill-red-500" : ""}`} />
                  <span className="text-xs">{post.likes_count || ""}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground"
                  onClick={() => toggleComments(post.id)}
                >
                  <MessageCircle className="h-4 w-4" />
                  <span className="text-xs">{post.comments_count || ""}</span>
                </Button>
              </div>

              {/* Comments Section */}
              {expandedComments.has(post.id) && (
                <div className="border-t border-border px-4 py-3 space-y-3">
                  {(comments[post.id] || []).map((c) => (
                    <div key={c.id} className="flex gap-2">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={c.profiles?.avatar_url || ""} />
                        <AvatarFallback className="text-[10px] bg-muted">
                          {(c.profiles?.full_name || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="bg-muted rounded-xl px-3 py-1.5 max-w-[85%]">
                        <p className="text-xs font-semibold">{c.profiles?.full_name || "Người dùng"}</p>
                        <p className="text-sm">{c.content}</p>
                      </div>
                    </div>
                  ))}

                  {user && (
                    <div className="flex gap-2 items-center">
                      <input
                        className="flex-1 bg-muted rounded-full px-3 py-1.5 text-sm outline-none border-0"
                        placeholder="Viết bình luận..."
                        value={commentInputs[post.id] || ""}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleComment(post.id)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={commentLoading[post.id] || !commentInputs[post.id]?.trim()}
                        onClick={() => handleComment(post.id)}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default MiraiSpace;
