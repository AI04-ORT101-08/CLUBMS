import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, UserPlus, Check, Clock, UserMinus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";

import { FancySpinner } from "@/components/FancySpinner";
interface FriendSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  isDark: boolean;
}

interface SearchResult {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string;
  is_member: boolean;
  friendship_status: "none" | "pending_sent" | "pending_received" | "accepted";
  friendship_id?: string;
}

const FriendSearchDialog = ({ open, onOpenChange, userId, isDark }: FriendSearchDialogProps) => {
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const searchUsers = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, email")
      .neq("id", userId)
      .or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`)
      .limit(20);

    if (!profiles || profiles.length === 0) {
      setResults([]);
      setLoading(false);
      return;
    }

    // Fetch friendship statuses and member roles in parallel
    const userIds = profiles.map(p => p.id);
    const [friendshipsRes, rolesRes] = await Promise.all([
      supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
        .in("requester_id", [...userIds, userId])
        .in("addressee_id", [...userIds, userId]),
      supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .neq("role", "external" as any),
    ]);

    const friendships = friendshipsRes.data || [];
    const memberUserIds = new Set((rolesRes.data || []).map(r => r.user_id));

    const enriched: SearchResult[] = profiles.map(p => {
      const friendship = friendships.find(
        f => (f.requester_id === userId && f.addressee_id === p.id) ||
             (f.addressee_id === userId && f.requester_id === p.id)
      );

      let friendship_status: SearchResult["friendship_status"] = "none";
      if (friendship) {
        if (friendship.status === "accepted") {
          friendship_status = "accepted";
        } else if (friendship.status === "pending") {
          friendship_status = friendship.requester_id === userId ? "pending_sent" : "pending_received";
        }
      }

      return {
        ...p,
        is_member: memberUserIds.has(p.id),
        friendship_status,
        friendship_id: friendship?.id,
      };
    });

    setResults(enriched);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const timer = setTimeout(() => searchUsers(query), 300);
    return () => clearTimeout(timer);
  }, [query, searchUsers]);

  // Load friend suggestions: friends-of-friends, fallback to recent members
  const loadSuggestions = useCallback(async () => {
    setSuggestionsLoading(true);
    try {
      // 1. Get current user's friends
      const { data: myFriendships } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

      const myFriendIds = new Set<string>();
      const excludeIds = new Set<string>([userId]);
      const existingFriendshipMap = new Map<string, { id: string; status: string; requester_id: string }>();

      (myFriendships || []).forEach((f: any) => {
        const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
        if (f.status === "accepted") {
          myFriendIds.add(otherId);
          excludeIds.add(otherId);
        }
      });

      // 2. Get friends-of-friends
      let candidateIds: string[] = [];
      if (myFriendIds.size > 0) {
        const friendIdsArr = Array.from(myFriendIds);
        const { data: fof } = await supabase
          .from("friendships")
          .select("requester_id, addressee_id")
          .eq("status", "accepted")
          .or(`requester_id.in.(${friendIdsArr.join(",")}),addressee_id.in.(${friendIdsArr.join(",")})`);

        const counts = new Map<string, number>();
        (fof || []).forEach((f: any) => {
          [f.requester_id, f.addressee_id].forEach((id) => {
            if (!excludeIds.has(id) && !myFriendIds.has(id)) {
              counts.set(id, (counts.get(id) || 0) + 1);
            }
          });
        });
        candidateIds = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([id]) => id);
      }

      // 3. Fallback / fill: recent profiles
      if (candidateIds.length < 10) {
        const { data: recent } = await supabase
          .from("profiles")
          .select("id")
          .neq("id", userId)
          .order("created_at", { ascending: false })
          .limit(30);
        (recent || []).forEach((p: any) => {
          if (!excludeIds.has(p.id) && !candidateIds.includes(p.id) && candidateIds.length < 10) {
            candidateIds.push(p.id);
          }
        });
      }

      if (candidateIds.length === 0) {
        setSuggestions([]);
        setSuggestionsLoading(false);
        return;
      }

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, email")
        .in("id", candidateIds);

      // Friendship status for these candidates (could be pending)
      const { data: existing } = await supabase
        .from("friendships")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

      (existing || []).forEach((f: any) => {
        const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
        existingFriendshipMap.set(otherId, f);
      });

      const { data: rolesRes } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", candidateIds)
        .neq("role", "external" as any);
      const memberSet = new Set((rolesRes || []).map((r: any) => r.user_id));

      const enriched: SearchResult[] = (profiles || [])
        .map((p) => {
          const f = existingFriendshipMap.get(p.id);
          let friendship_status: SearchResult["friendship_status"] = "none";
          if (f) {
            if (f.status === "accepted") friendship_status = "accepted";
            else if (f.status === "pending")
              friendship_status = f.requester_id === userId ? "pending_sent" : "pending_received";
          }
          return {
            ...p,
            is_member: memberSet.has(p.id),
            friendship_status,
            friendship_id: f?.id,
          };
        })
        .filter((p) => p.friendship_status !== "accepted")
        .sort((a, b) => candidateIds.indexOf(a.id) - candidateIds.indexOf(b.id));

      setSuggestions(enriched);
    } catch {
      setSuggestions([]);
    }
    setSuggestionsLoading(false);
  }, [userId]);

  useEffect(() => {
    if (open) loadSuggestions();
  }, [open, loadSuggestions]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
    }
  }, [open]);

  const sendFriendRequest = async (addresseeId: string) => {
    setActionLoading(addresseeId);
    try {
      const { error } = await supabase.from("friendships").insert({
        requester_id: userId,
        addressee_id: addresseeId,
        status: "pending",
      });
      if (error) throw error;

      // Get requester name for notification
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .single();

      // Create notification for the addressee
      await supabase.from("space_notifications").insert({
        title: T("friendSearch.requestTitle"),
        content: `${profile?.full_name || "?"} ${lang === "en" ? "sent you a friend request." : lang === "ja" ? "があなたに友達リクエストを送りました。" : "đã gửi lời mời kết bạn cho bạn."}`,
        user_id: addresseeId,
        actor_id: userId,
        type: "friend_request",
      });

      setResults(prev => prev.map(r =>
        r.id === addresseeId ? { ...r, friendship_status: "pending_sent" as const } : r
      ));
      setSuggestions(prev => prev.map(r =>
        r.id === addresseeId ? { ...r, friendship_status: "pending_sent" as const } : r
      ));
      toast({ title: T("friendSearch.requestSent") });
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setActionLoading(null);
  };

  const acceptFriendRequest = async (friendshipId: string, requesterId: string) => {
    setActionLoading(requesterId);
    try {
      const { error } = await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .eq("id", friendshipId);
      if (error) throw error;

      // Notify the requester
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .single();

      await supabase.from("space_notifications").insert({
        title: T("friendSearch.requestAcceptedTitle"),
        content: `${profile?.full_name || "?"} ${lang === "en" ? "accepted your friend request." : lang === "ja" ? "があなたの友達リクエストを承認しました。" : "đã chấp nhận lời mời kết bạn của bạn."}`,
        user_id: requesterId,
        actor_id: userId,
        type: "friend_accepted",
      });

      setResults(prev => prev.map(r =>
        r.id === requesterId ? { ...r, friendship_status: "accepted" as const } : r
      ));
      setSuggestions(prev => prev.filter(r => r.id !== requesterId));
      toast({ title: T("friendSearch.requestAccepted") });
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setActionLoading(null);
  };

  const removeFriendship = async (friendshipId: string, targetId: string) => {
    setActionLoading(targetId);
    try {
      const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
      if (error) throw error;
      setResults(prev => prev.map(r =>
        r.id === targetId ? { ...r, friendship_status: "none" as const, friendship_id: undefined } : r
      ));
      setSuggestions(prev => prev.map(r =>
        r.id === targetId ? { ...r, friendship_status: "none" as const, friendship_id: undefined } : r
      ));
      toast({ title: T("friendSearch.unfriended") });
    } catch (err: any) {
      toast({ title: T("misc.error"), description: err.message, variant: "destructive" });
    }
    setActionLoading(null);
  };

  const renderActionButton = (result: SearchResult) => {
    const isLoading = actionLoading === result.id;

    if (isLoading) {
      return <FancySpinner className="h-4 w-4 text-pink-500" />;
    }

    switch (result.friendship_status) {
      case "none":
        return (
          <Button size="sm" onClick={() => sendFriendRequest(result.id)}
            className={`h-8 text-xs ${isDark ? "bg-pink-600 hover:bg-pink-700 text-white" : "bg-pink-500 hover:bg-pink-600 text-white"}`}>
            <UserPlus className="h-3.5 w-3.5 mr-1" /> {T("friendSearch.addFriend")}
          </Button>
        );
      case "pending_sent":
        return (
          <Button size="sm" variant="outline" disabled
            className={`h-8 text-xs ${isDark ? "border-gray-700 text-gray-400" : "border-pink-200 text-gray-500"}`}>
            <Clock className="h-3.5 w-3.5 mr-1" /> {T("friendSearch.sent")}
          </Button>
        );
      case "pending_received":
        return (
          <Button size="sm" onClick={() => acceptFriendRequest(result.friendship_id!, result.id)}
            className={`h-8 text-xs ${isDark ? "bg-green-600 hover:bg-green-700 text-white" : "bg-green-500 hover:bg-green-600 text-white"}`}>
            <Check className="h-3.5 w-3.5 mr-1" /> {T("friendSearch.accept")}
          </Button>
        );
      case "accepted":
        return (
          <Button size="sm" variant="outline" onClick={() => removeFriendship(result.friendship_id!, result.id)}
            className={`h-8 text-xs ${isDark ? "border-gray-700 text-gray-400 hover:text-red-400 hover:border-red-500/50" : "border-pink-200 text-gray-500 hover:text-red-500 hover:border-red-300"}`}>
            <UserMinus className="h-3.5 w-3.5 mr-1" /> {T("friendSearch.unfriend")}
          </Button>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-md max-h-[70vh] flex flex-col ${isDark ? "bg-gray-900 border-gray-800 text-gray-100" : "bg-white border-pink-100"}`}>
        <DialogHeader>
          <DialogTitle className={isDark ? "text-gray-100" : "text-gray-900"}>{T("friendSearch.title")}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
          <Input
            placeholder={T("friendSearch.placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`pl-9 ${isDark ? "bg-gray-800 border-gray-700 text-gray-100 placeholder:text-gray-500" : "bg-pink-50/50 border-pink-100 text-gray-900 placeholder:text-gray-400"}`}
          />
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 mt-2">
          {(() => {
            const showSuggestions = !query.trim();
            const list = showSuggestions ? suggestions : results;
            const isLoading = showSuggestions ? suggestionsLoading : loading;

            if (isLoading) {
              return (
                <div className="flex justify-center py-8">
                  <FancySpinner className={`h-6 w-6 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
                </div>
              );
            }

            if (list.length === 0) {
              return (
                <p className={`text-sm text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {showSuggestions
                    ? (lang === "en"
                        ? "No suggestions yet — try searching by name or email."
                        : lang === "ja"
                          ? "おすすめはまだありません — 名前またはメールで検索してください。"
                          : "Chưa có gợi ý — hãy thử tìm theo tên hoặc email.")
                    : T("friendSearch.noResults")}
                </p>
              );
            }

            return (
              <>
                {showSuggestions && (
                  <p className={`text-[11px] font-semibold uppercase tracking-wide px-1 pb-1 ${isDark ? "text-gray-500" : "text-gray-500"}`}>
                    {lang === "en" ? "Suggested for you" : lang === "ja" ? "おすすめの友達" : "Gợi ý cho bạn"}
                  </p>
                )}
                {list.map((r) => (
                  <div key={r.id} className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800/60" : "hover:bg-pink-50/50"}`}>
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarImage src={r.avatar_url || ""} />
                      <AvatarFallback className={`text-xs font-semibold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                        {(r.full_name || r.email || "?")[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium truncate flex items-center gap-1.5 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                        {r.full_name || r.email.split("@")[0]}
                        {r.is_member && (
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold leading-none ${isDark ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "bg-pink-100 text-pink-600 border border-pink-200"}`}>
                            MiraiJC
                          </span>
                        )}
                      </p>
                      <p className={`text-xs truncate ${isDark ? "text-gray-500" : "text-gray-500"}`}>{r.email}</p>
                    </div>
                    {renderActionButton(r)}
                  </div>
                ))}
              </>
            );
          })()}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FriendSearchDialog;
