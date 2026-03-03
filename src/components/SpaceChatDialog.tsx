import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, Loader2, MessageCircle, X, ArrowLeft, Reply, Smile, ChevronDown, Check, CheckCheck } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import EmojiPicker, { EmojiClickData, Theme } from "emoji-picker-react";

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
  reply_to_id: string | null;
}

interface Reaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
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
        <ChatBox
          userId={userId}
          friend={activeChat.friend}
          isDark={isDark}
          onBack={() => minimizeChat(activeChat.friend.id)}
          onClose={() => closeChatBubble(activeChat.friend.id)}
        />
      </div>
    );
  }

  // Desktop
  const activeChat = openChats.find(c => !c.minimized);
  const minimizedChats = openChats.filter(c => c.minimized);

  const BASE_RIGHT = 16;
  const BASE_BOTTOM = 80;
  const BUBBLE_VERTICAL_GAP = 72;
  const BUBBLE_WIDTH = 56;
  const GAP = 8;

  const chatRight = minimizedChats.length > 0
    ? BASE_RIGHT + BUBBLE_WIDTH + GAP
    : BASE_RIGHT;

  return (
    <>
      {/* Minimized bubbles - stacked vertically */}
      {minimizedChats.map((chat, idx) => (
        <div
          key={chat.friend.id}
          className="fixed z-[61] group"
          style={{ bottom: `${BASE_BOTTOM + idx * BUBBLE_VERTICAL_GAP}px`, right: `${BASE_RIGHT}px` }}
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
          <ChatBox
            userId={userId}
            friend={activeChat.friend}
            isDark={isDark}
            onBack={() => minimizeChat(activeChat.friend.id)}
            onClose={() => closeChatBubble(activeChat.friend.id)}
          />
        </div>
      )}
    </>
  );
};

/* ─── Sub-components ─── */

const ChatHeader = ({ friend, isDark, onBack, onClose, quickEmoji, onQuickEmojiChange }: {
  friend: ChatFriend;
  isDark: boolean;
  onBack: () => void;
  onClose: () => void;
  quickEmoji: string;
  onQuickEmojiChange: (emoji: string) => void;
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
    <div className="flex items-center gap-0.5 flex-1 min-w-0">
      <p className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
        {friend.full_name || friend.email.split("@")[0]}
      </p>
      <Popover>
        <PopoverTrigger asChild>
          <button className={`p-0.5 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`} title="Chọn emoji nhanh">
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" className="w-auto p-0 border-none shadow-xl" sideOffset={4}>
          <EmojiPicker
            onEmojiClick={(emojiData: EmojiClickData) => onQuickEmojiChange(emojiData.emoji)}
            theme={isDark ? Theme.DARK : Theme.LIGHT}
            width={280}
            height={350}
            searchPlaceHolder="Tìm emoji..."
            previewConfig={{ showPreview: false }}
            lazyLoadEmojis
          />
        </PopoverContent>
      </Popover>
    </div>
    <button onClick={onClose} className={`p-1 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
      <X className="h-4 w-4" />
    </button>
  </div>
);

const ChatBox = ({ userId, friend, isDark, onBack, onClose }: {
  userId: string; friend: ChatFriend; isDark: boolean;
  onBack: () => void; onClose: () => void;
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [quickEmoji, setQuickEmoji] = useState("❤️");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [hoveredMsg, setHoveredMsg] = useState<string | null>(null);
  const [friendIsTyping, setFriendIsTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingBroadcast = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load saved quick emoji from DB
  useEffect(() => {
    const loadQuickEmoji = async () => {
      const { data } = await supabase
        .from("space_chat_settings")
        .select("quick_emoji")
        .eq("user_id", userId)
        .eq("friend_id", friend.id)
        .maybeSingle();
      if (data?.quick_emoji) setQuickEmoji(data.quick_emoji);
    };
    loadQuickEmoji();
  }, [userId, friend.id]);

  // Subscribe to chat settings changes (for the other side)
  useEffect(() => {
    const channel = supabase
      .channel(`chat-settings-${userId}-${friend.id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "space_chat_settings",
      }, (payload) => {
        const row = payload.new as any;
        if (row && row.user_id === friend.id && row.friend_id === userId) {
          setQuickEmoji(row.quick_emoji);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, friend.id]);

  const handleQuickEmojiChange = async (emoji: string) => {
    setQuickEmoji(emoji);
    // Upsert to DB
    await supabase
      .from("space_chat_settings")
      .upsert(
        { user_id: userId, friend_id: friend.id, quick_emoji: emoji, updated_at: new Date().toISOString() },
        { onConflict: "user_id,friend_id" }
      );
    // Send notification message
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .single();
    const name = profile?.full_name || "Bạn";
    await supabase.from("space_messages").insert({
      sender_id: userId,
      receiver_id: friend.id,
      content: `${name} đã đổi biểu tượng thành ${emoji}`,
    });
  };

  const fetchMessages = useCallback(async () => {
    const { data } = await supabase
      .from("space_messages")
      .select("*")
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${userId})`)
      .order("created_at", { ascending: true })
      .limit(100);
    setMessages((data as Message[]) || []);

    if (data && data.length > 0) {
      const msgIds = data.map(m => m.id);
      const { data: rxns } = await supabase
        .from("space_message_reactions")
        .select("*")
        .in("message_id", msgIds);
      setReactions((rxns as Reaction[]) || []);
    }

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
  }, [messages, friendIsTyping]);

  // Typing indicator channel
  useEffect(() => {
    const typingChannel = supabase
      .channel(`typing-${[userId, friend.id].sort().join("-")}`)
      .on("broadcast", { event: "typing" }, (payload) => {
        if (payload.payload?.user_id === friend.id) {
          setFriendIsTyping(true);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => setFriendIsTyping(false), 3000);
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(typingChannel);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [userId, friend.id]);

  const broadcastTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingBroadcast.current < 2000) return;
    lastTypingBroadcast.current = now;
    supabase.channel(`typing-${[userId, friend.id].sort().join("-")}`).send({
      type: "broadcast",
      event: "typing",
      payload: { user_id: userId },
    });
  }, [userId, friend.id]);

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
            setFriendIsTyping(false);
            supabase.from("space_messages").update({ is_read: true }).eq("id", msg.id);
          }
        }
      })
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "space_messages",
      }, (payload) => {
        const updated = payload.new as Message;
        setMessages(prev => prev.map(m => m.id === updated.id ? { ...m, is_read: updated.is_read } : m));
      })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "space_message_reactions",
      }, (payload) => {
        if (payload.eventType === "INSERT") {
          setReactions(prev => [...prev, payload.new as Reaction]);
        } else if (payload.eventType === "DELETE") {
          setReactions(prev => prev.filter(r => r.id !== (payload.old as Reaction).id));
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
    const insertData: any = {
      sender_id: userId,
      receiver_id: friend.id,
      content,
    };
    if (replyTo) insertData.reply_to_id = replyTo.id;
    setReplyTo(null);
    await supabase.from("space_messages").insert(insertData);
    setSending(false);
  };

  const handleReply = (msg: Message) => {
    setReplyTo(msg);
    inputRef.current?.focus();
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    const existing = reactions.find(r => r.message_id === messageId && r.user_id === userId && r.emoji === emoji);
    if (existing) {
      await supabase.from("space_message_reactions").delete().eq("id", existing.id);
    } else {
      await supabase.from("space_message_reactions").insert({
        message_id: messageId,
        user_id: userId,
        emoji,
      });
    }
  };

  const getReplyContent = (replyToId: string | null) => {
    if (!replyToId) return null;
    return messages.find(m => m.id === replyToId);
  };

  const getMsgReactions = (messageId: string) => {
    const msgReactions = reactions.filter(r => r.message_id === messageId);
    const grouped: Record<string, { emoji: string; count: number; byMe: boolean }> = {};
    msgReactions.forEach(r => {
      if (!grouped[r.emoji]) grouped[r.emoji] = { emoji: r.emoji, count: 0, byMe: false };
      grouped[r.emoji].count++;
      if (r.user_id === userId) grouped[r.emoji].byMe = true;
    });
    return Object.values(grouped);
  };

  const handleQuickEmojiSend = async () => {
    setSending(true);
    await supabase.from("space_messages").insert({
      sender_id: userId,
      receiver_id: friend.id,
      content: quickEmoji,
    });
    setSending(false);
  };

  return (
    <>
      <ChatHeader
        friend={friend}
        isDark={isDark}
        onBack={onBack}
        onClose={onClose}
        quickEmoji={quickEmoji}
        onQuickEmojiChange={handleQuickEmojiChange}
      />
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
        {messages.length === 0 && (
          <p className={`text-xs text-center py-8 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
            Hãy gửi tin nhắn đầu tiên!
          </p>
        )}
        {messages.map((msg) => {
          const isMine = msg.sender_id === userId;
          const repliedMsg = getReplyContent(msg.reply_to_id);
          const msgReactions = getMsgReactions(msg.id);
          const isHovered = hoveredMsg === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              onMouseEnter={() => setHoveredMsg(msg.id)}
              onMouseLeave={() => setHoveredMsg(null)}
            >
              <div className={`relative max-w-[75%] ${isMine ? "items-end" : "items-start"}`}>
                {/* Reply preview */}
                {repliedMsg && (
                  <div className={`text-[10px] rounded-t-lg px-2.5 py-1 mb-[-2px] ${
                    isDark ? "bg-gray-800/70 text-gray-400" : "bg-gray-200/70 text-gray-500"
                  }`}>
                    <span className="font-medium">
                      {repliedMsg.sender_id === userId ? "Bạn" : (friend.full_name?.split(" ").pop() || "?")}
                    </span>
                    <p className="truncate">{repliedMsg.content}</p>
                  </div>
                )}

                {/* Message bubble */}
                <div className={`rounded-2xl px-3 py-1.5 ${
                  isMine
                    ? (isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white")
                    : (isDark ? "bg-gray-800 text-gray-100" : "bg-gray-100 text-gray-900")
                } ${repliedMsg ? "rounded-t-md" : ""}`}>
                  <p className={`whitespace-pre-wrap break-words ${/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\u200d\uFE0F\s]+$/u.test(msg.content) ? "text-3xl leading-relaxed" : "text-sm"}`}>{msg.content}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className={`text-[9px] ${isMine ? "text-white/60" : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                      {new Date(msg.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    {isMine && (
                      msg.is_read
                        ? <CheckCheck className={`h-3 w-3 ${isDark ? "text-blue-400" : "text-blue-500"}`} />
                        : <Check className="h-3 w-3 text-white/50" />
                    )}
                  </div>
                </div>

                {/* Reactions display */}
                {msgReactions.length > 0 && (
                  <div className="flex gap-0.5 mt-[-4px] justify-end">
                    {msgReactions.map((r) => (
                      <button
                        key={r.emoji}
                        onClick={() => handleReaction(msg.id, r.emoji)}
                        className={`text-xs px-1 py-0.5 rounded-full border ${
                          r.byMe
                            ? (isDark ? "border-pink-500/50 bg-pink-900/30" : "border-pink-300 bg-pink-50")
                            : (isDark ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white")
                        }`}
                      >
                        {r.emoji}{r.count > 1 && <span className="text-[9px] ml-0.5">{r.count}</span>}
                      </button>
                    ))}
                  </div>
                )}

                {/* Hover actions */}
                {isHovered && (
                  <div className={`absolute top-0 flex gap-0.5 ${isMine ? "left-0 -translate-x-full pr-1" : "right-0 translate-x-full pl-1"}`}>
                    <button
                      onClick={() => handleReply(msg)}
                      className={`p-1 rounded-full transition-colors ${isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-200 text-gray-500"}`}
                      title="Trả lời"
                    >
                      <Reply className="h-3.5 w-3.5" />
                    </button>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className={`p-1 rounded-full transition-colors ${isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-200 text-gray-500"}`}
                          title="Thả cảm xúc"
                        >
                          <Smile className="h-3.5 w-3.5" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent side="top" className="w-auto p-0 border-none shadow-xl" sideOffset={4}>
                        <EmojiPicker
                          onEmojiClick={(emojiData: EmojiClickData) => handleReaction(msg.id, emojiData.emoji)}
                          theme={isDark ? Theme.DARK : Theme.LIGHT}
                          width={280}
                          height={350}
                          searchPlaceHolder="Tìm emoji..."
                          previewConfig={{ showPreview: false }}
                          lazyLoadEmojis
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {/* Typing indicator */}
        {friendIsTyping && (
          <div className="flex justify-start animate-fade-in">
            <div className={`rounded-2xl px-3 py-2 ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
              <div className="flex gap-1 items-center">
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${isDark ? "bg-gray-400" : "bg-gray-500"}`} style={{ animationDelay: "0ms" }} />
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${isDark ? "bg-gray-400" : "bg-gray-500"}`} style={{ animationDelay: "150ms" }} />
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${isDark ? "bg-gray-400" : "bg-gray-500"}`} style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Reply bar */}
      {replyTo && (
        <div className={`flex items-center gap-2 px-3 py-1.5 border-t ${isDark ? "border-gray-800 bg-gray-800/50" : "border-gray-100 bg-gray-50"}`}>
          <Reply className={`h-3.5 w-3.5 shrink-0 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
          <p className={`text-xs truncate flex-1 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Trả lời <span className="font-medium">{replyTo.sender_id === userId ? "chính mình" : (friend.full_name?.split(" ").pop() || "?")}</span>: {replyTo.content}
          </p>
          <button onClick={() => setReplyTo(null)} className={`shrink-0 ${isDark ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"}`}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className={`flex gap-2 items-center px-3 py-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
        <input
          ref={inputRef}
          className={`flex-1 rounded-full px-3 py-1.5 text-sm outline-none ${isDark ? "bg-gray-800 text-gray-100 placeholder:text-gray-500" : "bg-gray-100 text-gray-900 placeholder:text-gray-400"}`}
          placeholder="Aa"
          value={input}
          onChange={(e) => { setInput(e.target.value); broadcastTyping(); }}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
        />
        <Popover>
          <PopoverTrigger asChild>
            <button className={`p-1.5 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
              <Smile className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-auto p-0 border-none shadow-xl" sideOffset={4}>
            <EmojiPicker
              onEmojiClick={(emojiData: EmojiClickData) => setInput(prev => prev + emojiData.emoji)}
              theme={isDark ? Theme.DARK : Theme.LIGHT}
              width={280}
              height={350}
              searchPlaceHolder="Tìm emoji..."
              previewConfig={{ showPreview: false }}
              lazyLoadEmojis
            />
          </PopoverContent>
        </Popover>
        {input.trim() ? (
          <button
            className={`p-1.5 rounded-full transition-colors shrink-0 ${
              sending
                ? (isDark ? "text-gray-600" : "text-gray-300")
                : (isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-gray-100")
            }`}
            disabled={sending}
            onClick={handleSend}
          >
            <Send className="h-4 w-4" />
          </button>
        ) : (
          <button
            className={`p-1.5 rounded-full transition-colors shrink-0 text-xl leading-none ${sending ? "opacity-50" : "hover:scale-110"}`}
            disabled={sending}
            onClick={handleQuickEmojiSend}
          >
            {quickEmoji}
          </button>
        )}
      </div>
    </>
  );
};

export default SpaceChatDialog;
