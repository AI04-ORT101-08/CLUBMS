import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, Loader2, MessageCircle, X, ArrowLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";

interface Friend {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

interface OpenChat {
  friend: Friend;
  minimized: boolean;
}

interface SpaceChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  isDark: boolean;
  initialFriendId?: string | null;
}

const SpaceChatDialog = ({ open, onOpenChange, userId, isDark, initialFriendId }: SpaceChatDialogProps) => {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [openChats, setOpenChats] = useState<OpenChat[]>([]);
  const isMobile = useIsMobile();

  const fetchFriends = useCallback(async () => {
    setLoading(true);
    const { data: friendships } = await supabase
      .from("friendships")
      .select("id, requester_id, addressee_id")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
      .eq("status", "accepted");

    if (!friendships || friendships.length === 0) {
      setFriends([]);
      setLoading(false);
      return;
    }

    const friendIds = friendships.map(f =>
      f.requester_id === userId ? f.addressee_id : f.requester_id
    );

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, email")
      .in("id", friendIds);

    if (!profiles) {
      setFriends([]);
      setLoading(false);
      return;
    }

    const enrichedFriends: Friend[] = await Promise.all(
      profiles.map(async (p) => {
        const { data: lastMsg } = await supabase
          .from("space_messages")
          .select("content, created_at")
          .or(`and(sender_id.eq.${userId},receiver_id.eq.${p.id}),and(sender_id.eq.${p.id},receiver_id.eq.${userId})`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const { count: unread } = await supabase
          .from("space_messages")
          .select("id", { count: "exact", head: true })
          .eq("sender_id", p.id)
          .eq("receiver_id", userId)
          .eq("is_read", false);

        return {
          ...p,
          last_message: lastMsg?.content,
          last_message_at: lastMsg?.created_at,
          unread_count: unread || 0,
        };
      })
    );

    enrichedFriends.sort((a, b) => {
      if (!a.last_message_at && !b.last_message_at) return 0;
      if (!a.last_message_at) return 1;
      if (!b.last_message_at) return -1;
      return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
    });

    setFriends(enrichedFriends);
    setLoading(false);

    if (initialFriendId) {
      const friend = enrichedFriends.find(f => f.id === initialFriendId);
      if (friend) openChatWith(friend);
    }
  }, [userId, initialFriendId]);

  useEffect(() => {
    if (open) {
      fetchFriends();
    } else {
      setOpenChats([]);
    }
  }, [open, fetchFriends]);

  const openChatWith = (friend: Friend) => {
    setOpenChats(prev => {
      const existing = prev.find(c => c.friend.id === friend.id);
      if (existing) {
        // Un-minimize this one, minimize others
        return prev.map(c => ({
          ...c,
          minimized: c.friend.id !== friend.id,
        }));
      }
      // Add new chat, minimize all others
      const updated = prev.map(c => ({ ...c, minimized: true }));
      return [...updated, { friend, minimized: false }];
    });
  };

  const closeChatBubble = (friendId: string) => {
    setOpenChats(prev => prev.filter(c => c.friend.id !== friendId));
  };

  const toggleBubble = (friendId: string) => {
    setOpenChats(prev => prev.map(c => ({
      ...c,
      minimized: c.friend.id === friendId ? false : true,
    })));
  };

  if (!open) return null;

  // Mobile: full-screen
  if (isMobile) {
    const activeChat = openChats.find(c => !c.minimized);
    return (
      <div className={`fixed inset-0 z-[60] flex flex-col ${isDark ? "bg-gray-900 text-gray-100" : "bg-white text-gray-900"}`}>
        {!activeChat ? (
          <>
            <div className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
              <span className={`text-base font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Tin nhắn</span>
              <button onClick={() => onOpenChange(false)} className={isDark ? "text-gray-400" : "text-gray-500"}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <FriendsList friends={friends} loading={loading} isDark={isDark} onSelect={openChatWith} />
          </>
        ) : (
          <>
            <ChatHeader friend={activeChat.friend} isDark={isDark} onBack={() => setOpenChats(prev => prev.map(c => ({ ...c, minimized: true })))} onClose={() => closeChatBubble(activeChat.friend.id)} />
            <ChatBox userId={userId} friend={activeChat.friend} isDark={isDark} />
          </>
        )}
      </div>
    );
  }

  // Desktop
  const activeChat = openChats.find(c => !c.minimized);
  const minimizedChats = openChats.filter(c => c.minimized);

  // Calculate positions: friends list is rightmost at right-4 (340px wide)
  // Active chat panel sits to its left
  // Bubbles sit to the left of the active chat (or friends list if no active)
  const FRIENDS_WIDTH = 340;
  const CHAT_WIDTH = 340;
  const GAP = 8;
  const BASE_RIGHT = 16; // right-4

  const activeChatRight = BASE_RIGHT + FRIENDS_WIDTH + GAP;
  const bubblesStartRight = activeChat
    ? activeChatRight + CHAT_WIDTH + GAP
    : BASE_RIGHT + FRIENDS_WIDTH + GAP;

  return (
    <>
      {/* Minimized bubbles */}
      {minimizedChats.map((chat, idx) => (
        <div
          key={chat.friend.id}
          className="fixed z-[61] group"
          style={{ bottom: "80px", right: `${bubblesStartRight + idx * 56}px` }}
        >
          <button onClick={() => toggleBubble(chat.friend.id)} className="relative block">
            <Avatar className={`h-12 w-12 ring-2 shadow-lg cursor-pointer transition-transform hover:scale-110 ${isDark ? "ring-gray-700" : "ring-white"}`}>
              <AvatarImage src={chat.friend.avatar_url || ""} />
              <AvatarFallback className={`text-sm font-bold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                {(chat.friend.full_name || chat.friend.email || "?")[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span
              onClick={(e) => { e.stopPropagation(); closeChatBubble(chat.friend.id); }}
              className={`absolute -top-1 -right-1 h-5 w-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer ${isDark ? "bg-gray-700 text-gray-300 hover:bg-gray-600" : "bg-gray-200 text-gray-600 hover:bg-gray-300"}`}
            >
              <X className="h-3 w-3" />
            </span>
          </button>
          <p className={`text-[10px] text-center mt-1 max-w-[48px] truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            {chat.friend.full_name?.split(" ").pop() || chat.friend.email.split("@")[0]}
          </p>
        </div>
      ))}

      {/* Active chat panel - separate from friends list */}
      {activeChat && (
        <div
          className={`fixed bottom-20 z-[60] w-[340px] h-[480px] rounded-lg shadow-2xl flex flex-col overflow-hidden border ${
            isDark ? "bg-gray-900 border-gray-700" : "bg-white border-gray-200"
          }`}
          style={{ right: `${activeChatRight}px`, maxHeight: "calc(100vh - 100px)" }}
        >
          <ChatHeader
            friend={activeChat.friend}
            isDark={isDark}
            onBack={() => setOpenChats(prev => prev.map(c => c.friend.id === activeChat.friend.id ? { ...c, minimized: true } : c))}
            onClose={() => closeChatBubble(activeChat.friend.id)}
          />
          <ChatBox userId={userId} friend={activeChat.friend} isDark={isDark} />
        </div>
      )}

      {/* Friends list panel - always visible */}
      <div
        className={`fixed bottom-20 right-4 z-[60] w-[340px] h-[480px] rounded-lg shadow-2xl flex flex-col overflow-hidden border ${
          isDark ? "bg-gray-900 border-gray-700" : "bg-white border-gray-200"
        }`}
        style={{ maxHeight: "calc(100vh - 100px)" }}
      >
        <div className={`flex items-center justify-between px-4 py-2.5 border-b shrink-0 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
          <span className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Tin nhắn</span>
          <button onClick={() => onOpenChange(false)} className={`p-1 rounded-full transition-colors ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <FriendsList friends={friends} loading={loading} isDark={isDark} onSelect={openChatWith} />
      </div>
    </>
  );
};

/* ─── Sub-components ─── */

const FriendsList = ({ friends, loading, isDark, onSelect }: {
  friends: Friend[];
  loading: boolean;
  isDark: boolean;
  onSelect: (f: Friend) => void;
}) => (
  <div className="flex-1 overflow-y-auto">
    {loading ? (
      <div className="flex justify-center py-12">
        <Loader2 className={`h-6 w-6 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
      </div>
    ) : friends.length === 0 ? (
      <div className={`text-center py-12 px-4 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
        <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-50" />
        <p className="text-sm font-medium">Chưa có bạn bè nào</p>
        <p className="text-xs mt-1">Kết bạn để bắt đầu nhắn tin</p>
      </div>
    ) : (
      friends.map((friend) => (
        <button
          key={friend.id}
          onClick={() => onSelect(friend)}
          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isDark ? "hover:bg-gray-800/60" : "hover:bg-gray-50"}`}
        >
          <div className="relative">
            <Avatar className="h-10 w-10">
              <AvatarImage src={friend.avatar_url || ""} />
              <AvatarFallback className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                {(friend.full_name || friend.email || "?")[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {(friend.unread_count || 0) > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-pink-500 text-white text-[9px] font-bold flex items-center justify-center">
                {friend.unread_count}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
              {friend.full_name || friend.email.split("@")[0]}
            </p>
            {friend.last_message && (
              <p className={`text-xs truncate mt-0.5 ${(friend.unread_count || 0) > 0 ? (isDark ? "text-gray-200 font-medium" : "text-gray-700 font-medium") : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                {friend.last_message}
              </p>
            )}
          </div>
          {friend.last_message_at && (
            <span className={`text-[10px] shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
              {formatDistanceToNow(new Date(friend.last_message_at), { addSuffix: false, locale: vi })}
            </span>
          )}
        </button>
      ))
    )}
  </div>
);

const ChatHeader = ({ friend, isDark, onBack, onClose }: {
  friend: Friend;
  isDark: boolean;
  onBack: () => void;
  onClose: () => void;
}) => (
  <div className={`flex items-center gap-2 px-3 py-2 border-b shrink-0 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
    <button onClick={onBack} className={`p-1 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
      <ArrowLeft className="h-4 w-4" />
    </button>
    <Avatar className="h-7 w-7 shrink-0">
      <AvatarImage src={friend.avatar_url || ""} />
      <AvatarFallback className={`text-xs ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
        {(friend.full_name || "?")[0]?.toUpperCase()}
      </AvatarFallback>
    </Avatar>
    <p className={`text-sm font-semibold truncate flex-1 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
      {friend.full_name || friend.email.split("@")[0]}
    </p>
    <button onClick={onClose} className={`p-1 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
      <X className="h-4 w-4" />
    </button>
  </div>
);

const ChatBox = ({ userId, friend, isDark }: { userId: string; friend: Friend; isDark: boolean }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    const { data } = await supabase
      .from("space_messages")
      .select("*")
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${userId})`)
      .order("created_at", { ascending: true })
      .limit(100);
    setMessages(data || []);

    await supabase
      .from("space_messages")
      .update({ is_read: true })
      .eq("sender_id", friend.id)
      .eq("receiver_id", userId)
      .eq("is_read", false);
  }, [userId, friend.id]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const channel = supabase
      .channel(`chat-${friend.id}-${userId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "space_messages",
      }, (payload) => {
        const msg = payload.new as Message;
        if (
          (msg.sender_id === userId && msg.receiver_id === friend.id) ||
          (msg.sender_id === friend.id && msg.receiver_id === userId)
        ) {
          setMessages(prev => [...prev, msg]);
          if (msg.sender_id === friend.id) {
            supabase.from("space_messages").update({ is_read: true }).eq("id", msg.id);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, friend.id]);

  const handleSend = async () => {
    if (!input.trim()) return;
    setSending(true);
    const content = input.trim();
    setInput("");
    await supabase.from("space_messages").insert({
      sender_id: userId,
      receiver_id: friend.id,
      content,
    });
    setSending(false);
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
        {messages.length === 0 && (
          <p className={`text-xs text-center py-8 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
            Hãy gửi tin nhắn đầu tiên!
          </p>
        )}
        {messages.map((msg) => {
          const isMine = msg.sender_id === userId;
          return (
            <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-3 py-1.5 ${
                isMine
                  ? (isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white")
                  : (isDark ? "bg-gray-800 text-gray-100" : "bg-gray-100 text-gray-900")
              }`}>
                <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                <p className={`text-[9px] mt-0.5 ${isMine ? "text-white/60" : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                  {new Date(msg.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
      <div className={`flex gap-2 items-center px-3 py-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
        <input
          className={`flex-1 rounded-full px-3 py-1.5 text-sm outline-none ${isDark ? "bg-gray-800 text-gray-100 placeholder:text-gray-500" : "bg-gray-100 text-gray-900 placeholder:text-gray-400"}`}
          placeholder="Aa"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
        />
        <button
          className={`p-1.5 rounded-full transition-colors shrink-0 ${
            !input.trim() || sending
              ? (isDark ? "text-gray-600" : "text-gray-300")
              : (isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-gray-100")
          }`}
          disabled={sending || !input.trim()}
          onClick={handleSend}
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </>
  );
};

export default SpaceChatDialog;
