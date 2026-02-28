import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, Loader2, MessageCircle, X, ArrowLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";

export interface ChatFriend {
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
  friend: ChatFriend;
  minimized: boolean;
}

interface SpaceChatDialogProps {
  userId: string;
  isDark: boolean;
  openChats: OpenChat[];
  onOpenChatsChange: (chats: OpenChat[]) => void;
}

/**
 * Renders active chat boxes + minimized bubbles at bottom-right.
 * The friends list dropdown is handled in MiraiSpace header.
 */
const SpaceChatDialog = ({ userId, isDark, openChats, onOpenChatsChange }: SpaceChatDialogProps) => {
  const isMobile = useIsMobile();

  const closeChatBubble = (friendId: string) => {
    onOpenChatsChange(openChats.filter(c => c.friend.id !== friendId));
  };

  const toggleBubble = (friendId: string) => {
    onOpenChatsChange(openChats.map(c => ({
      ...c,
      minimized: c.friend.id === friendId ? false : true,
    })));
  };

  const minimizeChat = (friendId: string) => {
    onOpenChatsChange(openChats.map(c =>
      c.friend.id === friendId ? { ...c, minimized: true } : c
    ));
  };

  if (openChats.length === 0) return null;

  // Mobile: show active chat full-screen
  if (isMobile) {
    const activeChat = openChats.find(c => !c.minimized);
    if (!activeChat) return null;
    return (
      <div className={`fixed inset-0 z-[60] flex flex-col ${isDark ? "bg-gray-900 text-gray-100" : "bg-white text-gray-900"}`}>
        <ChatHeader
          friend={activeChat.friend}
          isDark={isDark}
          onBack={() => minimizeChat(activeChat.friend.id)}
          onClose={() => closeChatBubble(activeChat.friend.id)}
        />
        <ChatBox userId={userId} friend={activeChat.friend} isDark={isDark} />
      </div>
    );
  }

  // Desktop
  const activeChat = openChats.find(c => !c.minimized);
  const minimizedChats = openChats.filter(c => c.minimized);

  const BASE_RIGHT = 16;
  const BUBBLE_SIZE = 56;
  const CHAT_WIDTH = 340;
  const GAP = 8;

  // Bubbles at far right, chat box to their left
  const bubbleCount = minimizedChats.length;
  const chatRight = bubbleCount > 0
    ? BASE_RIGHT + bubbleCount * BUBBLE_SIZE + GAP
    : BASE_RIGHT;

  return (
    <>
      {/* Minimized bubbles */}
      {minimizedChats.map((chat, idx) => (
        <div
          key={chat.friend.id}
          className="fixed z-[61] group"
          style={{ bottom: "80px", right: `${BASE_RIGHT + idx * BUBBLE_SIZE}px` }}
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

      {/* Active chat panel */}
      {activeChat && (
        <div
          className={`fixed bottom-20 z-[60] w-[340px] h-[480px] rounded-lg shadow-2xl flex flex-col overflow-hidden border ${
            isDark ? "bg-gray-900 border-gray-700" : "bg-white border-gray-200"
          }`}
          style={{ maxHeight: "calc(100vh - 100px)", right: `${chatRight}px` }}
        >
          <ChatHeader
            friend={activeChat.friend}
            isDark={isDark}
            onBack={() => minimizeChat(activeChat.friend.id)}
            onClose={() => closeChatBubble(activeChat.friend.id)}
          />
          <ChatBox userId={userId} friend={activeChat.friend} isDark={isDark} />
        </div>
      )}
    </>
  );
};

/* ─── Sub-components ─── */

const ChatHeader = ({ friend, isDark, onBack, onClose }: {
  friend: ChatFriend;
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

const ChatBox = ({ userId, friend, isDark }: { userId: string; friend: ChatFriend; isDark: boolean }) => {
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
