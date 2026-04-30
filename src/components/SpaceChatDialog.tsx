import { useState, useEffect, useCallback, useRef, DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Send, MessageCircle, X, ArrowLeft, Reply, Smile, ChevronDown, Check, CheckCheck, Heart, PenLine, ImagePlus, Play, User } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi, enUS, ja } from "date-fns/locale";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import EmojiPicker, { EmojiClickData, Theme } from "emoji-picker-react";

import { FancySpinner } from "@/components/FancySpinner";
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
  media_urls: string[] | null;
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
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  // Track presence using Supabase Realtime
  useEffect(() => {
    const channel = supabase.channel('space-presence', {
      config: { presence: { key: userId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const online = new Set<string>(Object.keys(state));
        setOnlineUsers(online);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: userId, online_at: new Date().toISOString() });
        }
      });

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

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
          isOnline={onlineUsers.has(activeChat.friend.id)}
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
            <div className="relative">
              <Avatar className={`h-12 w-12 ring-2 shadow-lg cursor-pointer transition-transform hover:scale-110 ${isDark ? "ring-gray-700" : "ring-white"}`}>
                <AvatarImage src={chat.friend.avatar_url || ""} />
                <AvatarFallback className={`text-sm font-bold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                  {(chat.friend.full_name || chat.friend.email || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${isDark ? "border-gray-900" : "border-white"} ${onlineUsers.has(chat.friend.id) ? "bg-green-500" : "bg-gray-400"}`} />
            </div>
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
            isOnline={onlineUsers.has(activeChat.friend.id)}
          />
        </div>
      )}
    </>
  );
};

/* ─── Sub-components ─── */

const ChatHeader = ({ friend, isDark, onBack, onClose, quickEmoji, onQuickEmojiChange, displayName, onOpenNicknameDialog, isOnline, onViewProfile }: {
  friend: ChatFriend;
  isDark: boolean;
  onBack: () => void;
  onClose: () => void;
  quickEmoji: string;
  onQuickEmojiChange: (emoji: string) => void;
  displayName: string;
  onOpenNicknameDialog: () => void;
  isOnline: boolean;
  onViewProfile?: () => void;
}) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);

  return (
    <div className={`flex items-center gap-2 px-3 py-2 border-b shrink-0 sticky top-0 z-10 ${isDark ? "border-gray-800 bg-gray-900" : "border-gray-100 bg-white"}`}>
      <button onClick={onBack} className={`p-1 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
        <ArrowLeft className="h-4 w-4" />
      </button>
      <div className="relative shrink-0">
        <Avatar className="h-7 w-7">
          <AvatarImage src={friend.avatar_url || ""} />
          <AvatarFallback className={`text-xs ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
            {(displayName || "?")[0]?.toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 ${isDark ? "border-gray-900" : "border-white"} ${isOnline ? "bg-green-500" : "bg-gray-400"}`} />
      </div>
      <div className="flex items-center gap-0.5 flex-1 min-w-0">
        <p className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
          {displayName}
        </p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={`p-0.5 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="start" className={`min-w-[180px] ${isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
            {onViewProfile && (
              <DropdownMenuItem
                onClick={onViewProfile}
                className={`cursor-pointer gap-2 ${isDark ? "text-gray-100 focus:bg-gray-700" : "text-gray-900 focus:bg-gray-100"}`}
              >
               <User className="h-4 w-4" />
                {T("chat.viewProfile")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => setShowEmojiPicker(true)}
              className={`cursor-pointer gap-2 ${isDark ? "text-gray-100 focus:bg-gray-700" : "text-gray-900 focus:bg-gray-100"}`}
            >
              <Heart className="h-4 w-4" />
              {T("chat.changeEmoji")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onOpenNicknameDialog}
              className={`cursor-pointer gap-2 ${isDark ? "text-gray-100 focus:bg-gray-700" : "text-gray-900 focus:bg-gray-100"}`}
            >
              <PenLine className="h-4 w-4" />
              {T("chat.changeNickname")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <button onClick={onClose} className={`p-1 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}>
        <X className="h-4 w-4" />
      </button>

      {/* Emoji picker dialog */}
      <Dialog open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
        <DialogContent className={`p-0 w-auto max-w-[320px] border-none ${isDark ? "bg-gray-900" : "bg-white"}`}>
          <DialogHeader className="sr-only">
            <DialogTitle>{T("chat.selectEmoji")}</DialogTitle>
          </DialogHeader>
          <EmojiPicker
            onEmojiClick={(emojiData: EmojiClickData) => {
              onQuickEmojiChange(emojiData.emoji);
              setShowEmojiPicker(false);
            }}
            theme={isDark ? Theme.DARK : Theme.LIGHT}
            width={300}
            height={380}
             searchPlaceHolder={T("chat.searchEmoji")}
            previewConfig={{ showPreview: false }}
            lazyLoadEmojis
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

const ChatBox = ({ userId, friend, isDark, onBack, onClose, isOnline }: {
  userId: string; friend: ChatFriend; isDark: boolean;
  onBack: () => void; onClose: () => void;
  isOnline: boolean;
}) => {
  const navigate = useNavigate();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [quickEmoji, setQuickEmoji] = useState("❤️");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [hoveredMsg, setHoveredMsg] = useState<string | null>(null);
  const [friendIsTyping, setFriendIsTyping] = useState(false);
  const [nicknameDialogOpen, setNicknameDialogOpen] = useState(false);
  const [myNickname, setMyNickname] = useState("");
  const [friendNickname, setFriendNickname] = useState("");
  const [savingNickname, setSavingNickname] = useState(false);
  const [editingNicknameFor, setEditingNicknameFor] = useState<"me" | "friend" | null>(null);
  const [editingNicknameValue, setEditingNicknameValue] = useState("");
  const [myProfile, setMyProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<{ url: string; type: "image" | "video" }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingBroadcast = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nicknameInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load saved settings from DB (quick emoji + nicknames)
  // Load profile + settings - fetch both sides to sync quick_emoji
  useEffect(() => {
    const loadSettings = async () => {
      const [{ data: profile }, { data: mySettings }, { data: friendSettings }] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url").eq("id", userId).single(),
        supabase.from("space_chat_settings").select("quick_emoji, nickname_for_user, nickname_for_friend, updated_at").eq("user_id", userId).eq("friend_id", friend.id).maybeSingle(),
        supabase.from("space_chat_settings").select("quick_emoji, updated_at").eq("user_id", friend.id).eq("friend_id", userId).maybeSingle(),
      ]);
      if (profile) setMyProfile(profile);
      // Use the most recently updated quick_emoji from either side
      if (mySettings && friendSettings) {
        const myDate = new Date(mySettings.updated_at).getTime();
        const friendDate = new Date(friendSettings.updated_at).getTime();
        setQuickEmoji(friendDate > myDate ? friendSettings.quick_emoji : mySettings.quick_emoji);
      } else if (friendSettings?.quick_emoji) {
        setQuickEmoji(friendSettings.quick_emoji);
      } else if (mySettings?.quick_emoji) {
        setQuickEmoji(mySettings.quick_emoji);
      }
      if (mySettings?.nickname_for_user) setMyNickname(mySettings.nickname_for_user);
      if (mySettings?.nickname_for_friend) setFriendNickname(mySettings.nickname_for_friend);
    };
    loadSettings();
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
          // If friend changed nickname for me or for themselves
          if (row.nickname_for_friend !== undefined) {
            // friend's nickname_for_friend = what friend calls me (the current user)
            // We don't need to update display here since we show our own settings
          }
        }
        // If it's our own row being updated (e.g. from another tab)
        if (row && row.user_id === userId && row.friend_id === friend.id) {
          if (row.quick_emoji) setQuickEmoji(row.quick_emoji);
          if (row.nickname_for_user !== undefined) setMyNickname(row.nickname_for_user || "");
          if (row.nickname_for_friend !== undefined) setFriendNickname(row.nickname_for_friend || "");
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, friend.id]);

  const handleSaveNickname = async (target: "me" | "friend") => {
    setSavingNickname(true);
    const newValue = editingNicknameValue.trim();
    if (target === "friend") {
      setFriendNickname(newValue);
    } else {
      setMyNickname(newValue);
    }
    await supabase
      .from("space_chat_settings")
      .upsert(
        {
          user_id: userId,
          friend_id: friend.id,
          ...(target === "friend" ? { nickname_for_friend: newValue || null } : { nickname_for_user: newValue || null }),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,friend_id" }
      );
    const name = myProfile?.full_name || T("chat.you");
    const targetName = target === "friend"
      ? (friend.full_name?.split(" ").pop() || T("chat.friend"))
      : T("chat.me");
    if (newValue) {
      await supabase.from("space_messages").insert({
        sender_id: userId,
        receiver_id: friend.id,
        content: `__SYSTEM__ ${name} ${T("chat.setNickname")} ${targetName} ${T("chat.to")} ${newValue}.`,
      });
    }
    setSavingNickname(false);
    setEditingNicknameFor(null);
    setEditingNicknameValue("");
  };

  const displayName = friendNickname || friend.full_name || friend.email.split("@")[0];

  const isSystemMessage = (content: string) => content.startsWith("__SYSTEM__");
  const getSystemText = (content: string) => content.replace("__SYSTEM__ ", "");

  const handleQuickEmojiChange = async (emoji: string) => {
    setQuickEmoji(emoji);
    await supabase
      .from("space_chat_settings")
      .upsert(
        { user_id: userId, friend_id: friend.id, quick_emoji: emoji, updated_at: new Date().toISOString() },
        { onConflict: "user_id,friend_id" }
      );
    const name = myProfile?.full_name || T("chat.you");
    await supabase.from("space_messages").insert({
      sender_id: userId,
      receiver_id: friend.id,
      content: `__SYSTEM__ ${name} ${T("chat.changedEmoji")} ${emoji}`,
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
    if (!input.trim() && mediaFiles.length === 0) return;
    setSending(true);
    const content = input.trim();
    setInput("");

    let uploadedUrls: string[] = [];
    if (mediaFiles.length > 0) {
      setUploading(true);
      for (const file of mediaFiles) {
        const ext = file.name.split(".").pop();
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error } = await supabase.storage.from("chat-media").upload(path, file);
        if (!error) {
          const { data: urlData } = supabase.storage.from("chat-media").getPublicUrl(path);
          uploadedUrls.push(urlData.publicUrl);
        }
      }
      setUploading(false);
      clearMedia();
    }

    const insertData: any = {
      sender_id: userId,
      receiver_id: friend.id,
      content: content || (uploadedUrls.length > 0 ? "" : ""),
      ...(uploadedUrls.length > 0 ? { media_urls: uploadedUrls } : {}),
    };
    if (replyTo) insertData.reply_to_id = replyTo.id;
    setReplyTo(null);
    if (content || uploadedUrls.length > 0) {
      await supabase.from("space_messages").insert(insertData);
    }
    setSending(false);
  };

  const handleReply = (msg: Message) => {
    setReplyTo(msg);
    inputRef.current?.focus();
  };

  const addFiles = (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter(f =>
      f.type.startsWith("image/") || f.type.startsWith("video/")
    );
    if (validFiles.length === 0) return;
    setMediaFiles(prev => [...prev, ...validFiles]);
    const newPreviews = validFiles.map(f => ({
      url: URL.createObjectURL(f),
      type: (f.type.startsWith("video/") ? "video" : "image") as "image" | "video",
    }));
    setMediaPreviews(prev => [...prev, ...newPreviews]);
  };

  const removeMedia = (index: number) => {
    URL.revokeObjectURL(mediaPreviews[index].url);
    setMediaFiles(prev => prev.filter((_, i) => i !== index));
    setMediaPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const clearMedia = () => {
    mediaPreviews.forEach(p => URL.revokeObjectURL(p.url));
    setMediaFiles([]);
    setMediaPreviews([]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  };

  const isMediaUrl = (url: string) => {
    const lower = url.toLowerCase();
    if (lower.match(/\.(mp4|webm|mov|avi|mkv)(\?|$)/)) return "video";
    return "image";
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
    <div className="flex flex-col flex-1 relative overflow-hidden" onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
      {isDragging && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm rounded-lg border-2 border-dashed border-pink-400">
          <div className="text-center">
            <ImagePlus className="h-8 w-8 mx-auto text-pink-400 mb-1" />
            <p className="text-sm text-white font-medium">{T("chat.dropMedia")}</p>
          </div>
        </div>
      )}
      <ChatHeader
        friend={friend}
        isDark={isDark}
        onBack={onBack}
        onClose={onClose}
        quickEmoji={quickEmoji}
        onQuickEmojiChange={handleQuickEmojiChange}
        displayName={displayName}
        onOpenNicknameDialog={() => setNicknameDialogOpen(true)}
        isOnline={isOnline}
        onViewProfile={() => navigate(`/space/profile/${friend.id}`)}
      />

      {/* Nickname Dialog */}
      <Dialog open={nicknameDialogOpen} onOpenChange={(open) => { setNicknameDialogOpen(open); if (!open) { setEditingNicknameFor(null); setEditingNicknameValue(""); } }}>
        <DialogContent className={`max-w-[340px] p-0 ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}>
          <DialogHeader className="px-4 pt-4 pb-2">
            <DialogTitle className="text-center text-base font-bold">{T("chat.nickname")}</DialogTitle>
          </DialogHeader>
          <div className="pb-3">
            {/* Friend row */}
            <div className={`flex items-center gap-3 px-4 py-2.5 ${isDark ? "hover:bg-gray-800/50" : "hover:bg-gray-50"}`}>
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarImage src={friend.avatar_url || ""} />
                <AvatarFallback className={`text-sm ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                  {(friend.full_name || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                {editingNicknameFor === "friend" ? (
                  <input
                    ref={nicknameInputRef}
                    autoFocus
                    className={`w-full text-sm font-semibold outline-none border-b pb-0.5 bg-transparent ${isDark ? "border-pink-500 text-gray-100" : "border-pink-400 text-gray-900"}`}
                    value={editingNicknameValue}
                    onChange={(e) => setEditingNicknameValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSaveNickname("friend")}
                    onBlur={() => handleSaveNickname("friend")}
                    placeholder={friend.full_name || friend.email.split("@")[0]}
                  />
                ) : (
                  <>
                    <p className="text-sm font-semibold truncate">{friendNickname || friend.full_name || friend.email.split("@")[0]}</p>
                    {friendNickname && <p className={`text-xs truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{friend.full_name || friend.email.split("@")[0]}</p>}
                  </>
                )}
              </div>
              {editingNicknameFor !== "friend" && (
                <button
                  onClick={() => { setEditingNicknameFor("friend"); setEditingNicknameValue(friendNickname); }}
                  className={`p-1.5 rounded-full shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-700" : "text-gray-400 hover:bg-gray-200"}`}
                >
                  <PenLine className="h-4 w-4" />
                </button>
              )}
            </div>
            {/* Me row */}
            <div className={`flex items-center gap-3 px-4 py-2.5 ${isDark ? "hover:bg-gray-800/50" : "hover:bg-gray-50"}`}>
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarImage src={myProfile?.avatar_url || ""} />
                <AvatarFallback className={`text-sm ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                  {(myProfile?.full_name || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                {editingNicknameFor === "me" ? (
                  <input
                    ref={nicknameInputRef}
                    autoFocus
                    className={`w-full text-sm font-semibold outline-none border-b pb-0.5 bg-transparent ${isDark ? "border-pink-500 text-gray-100" : "border-pink-400 text-gray-900"}`}
                    value={editingNicknameValue}
                    onChange={(e) => setEditingNicknameValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSaveNickname("me")}
                    onBlur={() => handleSaveNickname("me")}
                    placeholder={myProfile?.full_name || T("chat.you")}
                  />
                ) : (
                  <>
                     <p className="text-sm font-semibold truncate">{myNickname || myProfile?.full_name || T("chat.you")}</p>
                     {myNickname && <p className={`text-xs truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{myProfile?.full_name || T("chat.you")}</p>}
                   </>
                )}
              </div>
              {editingNicknameFor !== "me" && (
                <button
                  onClick={() => { setEditingNicknameFor("me"); setEditingNicknameValue(myNickname); }}
                  className={`p-1.5 rounded-full shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-700" : "text-gray-400 hover:bg-gray-200"}`}
                >
                  <PenLine className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5 min-h-0">
        {messages.length === 0 && (
           <p className={`text-xs text-center py-8 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
             {T("chat.sendFirst")}
           </p>
        )}
        {messages.map((msg) => {
          // System messages (nickname/emoji changes) → centered notice
          if (isSystemMessage(msg.content)) {
            return (
              <div key={msg.id} className="flex justify-center py-1">
                <p className={`text-[11px] text-center ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {getSystemText(msg.content)}
                </p>
              </div>
            );
          }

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
                       {repliedMsg.sender_id === userId ? T("chat.you") : (friend.full_name?.split(" ").pop() || "?")}
                     </span>
                    <p className="truncate">{repliedMsg.content}</p>
                  </div>
                )}

                {/* Media attachments */}
                {msg.media_urls && msg.media_urls.length > 0 && (
                  <div className={`grid gap-1 mb-0.5 ${msg.media_urls.length === 1 ? "grid-cols-1" : "grid-cols-2"} max-w-[220px]`}>
                    {msg.media_urls.map((url, i) => (
                      isMediaUrl(url) === "video" ? (
                        <video key={i} src={url} controls className="rounded-lg w-full max-h-[200px] object-cover" preload="metadata" />
                      ) : (
                        <img key={i} src={url} alt="" className="rounded-lg w-full max-h-[200px] object-cover cursor-pointer" loading="lazy" onClick={() => window.open(url, "_blank")} />
                      )
                    ))}
                  </div>
                )}

                {/* Message bubble */}
                {(() => {
                  const isEmojiOnly = msg.content && /^[\p{Emoji_Presentation}\p{Extended_Pictographic}\u200d\uFE0F\s]+$/u.test(msg.content);
                  const hasMedia = msg.media_urls && msg.media_urls.length > 0;
                  return (
                    <div className={`rounded-2xl ${
                      isEmojiOnly && !hasMedia && !repliedMsg
                        ? "px-1 py-0"
                        : `px-3 py-1.5 ${
                            isMine
                              ? (isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white")
                              : (isDark ? "bg-gray-800 text-gray-100" : "bg-gray-100 text-gray-900")
                          } ${repliedMsg ? "rounded-t-md" : ""} ${hasMedia && !msg.content ? "px-1 py-1" : ""}`
                    }`}>
                      {msg.content && <p className={`whitespace-pre-wrap break-words ${isEmojiOnly ? "text-3xl leading-relaxed" : "text-sm"}`}>{msg.content}</p>}
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className={`text-[9px] ${isMine ? "text-white/60" : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                      {new Date(msg.created_at).toLocaleTimeString(lang === "ja" ? "ja-JP" : lang === "en" ? "en-US" : "vi-VN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    {isMine && (
                      msg.is_read
                        ? <CheckCheck className={`h-3 w-3 ${isDark ? "text-blue-400" : "text-blue-500"}`} />
                        : <Check className="h-3 w-3 text-white/50" />
                    )}
                  </div>
                    </div>
                  );
                })()}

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
                       title={T("chat.reply")}
                     >
                      <Reply className="h-3.5 w-3.5" />
                    </button>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className={`p-1 rounded-full transition-colors ${isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-200 text-gray-500"}`}
                           title={T("chat.react")}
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
                           searchPlaceHolder={T("chat.searchEmoji")}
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
             {T("chat.replying")} <span className="font-medium">{replyTo.sender_id === userId ? T("chat.yourself") : (friend.full_name?.split(" ").pop() || "?")}</span>: {replyTo.content}
           </p>
          <button onClick={() => setReplyTo(null)} className={`shrink-0 ${isDark ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"}`}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Media previews */}
      {mediaPreviews.length > 0 && (
        <div className={`flex gap-1.5 px-3 py-2 border-t overflow-x-auto ${isDark ? "border-gray-800 bg-gray-800/30" : "border-gray-100 bg-gray-50"}`}>
          {mediaPreviews.map((p, i) => (
            <div key={i} className="relative shrink-0">
              {p.type === "video" ? (
                <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-black">
                  <video src={p.url} className="w-full h-full object-cover" />
                  <Play className="absolute inset-0 m-auto h-5 w-5 text-white/80" />
                </div>
              ) : (
                <img src={p.url} alt="" className="w-16 h-16 rounded-lg object-cover" />
              )}
              <button
                onClick={() => removeMedia(i)}
                className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white flex items-center justify-center text-[10px]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={`flex gap-1.5 items-center px-3 py-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className={`p-1.5 rounded-full transition-colors shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}
           title={T("chat.sendMedia")}
         >
          <ImagePlus className="h-4 w-4" />
        </button>
        <input
          ref={inputRef}
          className={`flex-1 rounded-full px-3 py-1.5 text-sm outline-none ${isDark ? "bg-gray-800 text-gray-100 placeholder:text-gray-500" : "bg-gray-100 text-gray-900 placeholder:text-gray-400"}`}
          placeholder={T("chat.placeholder")}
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
              searchPlaceHolder={T("chat.searchEmoji")}
              previewConfig={{ showPreview: false }}
              lazyLoadEmojis
            />
          </PopoverContent>
        </Popover>
        {(input.trim() || mediaFiles.length > 0) ? (
          <button
            className={`p-1.5 rounded-full transition-colors shrink-0 ${
              (sending || uploading)
                ? (isDark ? "text-gray-600" : "text-gray-300")
                : (isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-gray-100")
            }`}
            disabled={sending || uploading}
            onClick={handleSend}
          >
            {uploading ? <FancySpinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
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
    </div>
  );
};

export default SpaceChatDialog;
