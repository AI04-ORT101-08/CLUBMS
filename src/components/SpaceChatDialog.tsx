import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Send, Loader2, MessageCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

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

interface SpaceChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  isDark: boolean;
  initialFriendId?: string | null;
}

const SpaceChatDialog = ({ open, onOpenChange, userId, isDark, initialFriendId }: SpaceChatDialogProps) => {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchFriends = useCallback(async () => {
    setLoading(true);
    // Get accepted friendships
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

    // Fetch profiles
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, email")
      .in("id", friendIds);

    if (!profiles) {
      setFriends([]);
      setLoading(false);
      return;
    }

    // Fetch last message and unread count for each friend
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

    // Sort by last message time
    enrichedFriends.sort((a, b) => {
      if (!a.last_message_at && !b.last_message_at) return 0;
      if (!a.last_message_at) return 1;
      if (!b.last_message_at) return -1;
      return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
    });

    setFriends(enrichedFriends);
    setLoading(false);

    // Auto-select friend if initialFriendId provided
    if (initialFriendId) {
      const friend = enrichedFriends.find(f => f.id === initialFriendId);
      if (friend) setSelectedFriend(friend);
    }
  }, [userId, initialFriendId]);

  const fetchMessages = useCallback(async (friendId: string) => {
    const { data } = await supabase
      .from("space_messages")
      .select("*")
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${userId})`)
      .order("created_at", { ascending: true })
      .limit(100);

    setMessages(data || []);

    // Mark unread messages as read
    await supabase
      .from("space_messages")
      .update({ is_read: true })
      .eq("sender_id", friendId)
      .eq("receiver_id", userId)
      .eq("is_read", false);
  }, [userId]);

  useEffect(() => {
    if (open) {
      fetchFriends();
    } else {
      setSelectedFriend(null);
      setMessages([]);
      setInput("");
    }
  }, [open, fetchFriends]);

  useEffect(() => {
    if (selectedFriend) {
      fetchMessages(selectedFriend.id);
    }
  }, [selectedFriend, fetchMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Realtime subscription for new messages
  useEffect(() => {
    if (!open || !selectedFriend) return;

    const channel = supabase
      .channel(`chat-${selectedFriend.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "space_messages",
      }, (payload) => {
        const msg = payload.new as Message;
        if (
          (msg.sender_id === userId && msg.receiver_id === selectedFriend.id) ||
          (msg.sender_id === selectedFriend.id && msg.receiver_id === userId)
        ) {
          setMessages(prev => [...prev, msg]);
          // Mark as read if we received it
          if (msg.sender_id === selectedFriend.id) {
            supabase.from("space_messages").update({ is_read: true }).eq("id", msg.id);
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [open, selectedFriend, userId]);

  const handleSend = async () => {
    if (!input.trim() || !selectedFriend) return;
    setSendingMessage(true);
    const content = input.trim();
    setInput("");

    await supabase.from("space_messages").insert({
      sender_id: userId,
      receiver_id: selectedFriend.id,
      content,
    });

    setSendingMessage(false);
  };

  const bgClass = isDark ? "bg-gray-900 border-gray-800 text-gray-100" : "bg-white border-pink-100";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-md h-[75vh] flex flex-col p-0 ${bgClass}`}>
        {!selectedFriend ? (
          <>
            {/* Friends list view */}
            <DialogHeader className={`px-4 pt-4 pb-3 border-b shrink-0 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
              <DialogTitle className={isDark ? "text-gray-100" : "text-gray-900"}>Tin nhắn</DialogTitle>
            </DialogHeader>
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
                    onClick={() => setSelectedFriend(friend)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${isDark ? "hover:bg-gray-800/60" : "hover:bg-pink-50/50"}`}
                  >
                    <div className="relative">
                      <Avatar className="h-11 w-11">
                        <AvatarImage src={friend.avatar_url || ""} />
                        <AvatarFallback className={`text-sm font-semibold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                          {(friend.full_name || friend.email || "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {(friend.unread_count || 0) > 0 && (
                        <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center">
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
          </>
        ) : (
          <>
            {/* Chat view */}
            <div className={`flex items-center gap-3 px-4 py-3 border-b shrink-0 ${isDark ? "border-gray-800" : "border-pink-100"}`}>
              <Button variant="ghost" size="icon" className={`h-8 w-8 shrink-0 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-pink-50"}`}
                onClick={() => { setSelectedFriend(null); fetchFriends(); }}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Avatar className="h-8 w-8">
                <AvatarImage src={selectedFriend.avatar_url || ""} />
                <AvatarFallback className={`text-xs ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                  {(selectedFriend.full_name || "?")[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <p className={`text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                {selectedFriend.full_name || selectedFriend.email.split("@")[0]}
              </p>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {messages.length === 0 && (
                <p className={`text-xs text-center py-8 ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                  Hãy gửi tin nhắn đầu tiên!
                </p>
              )}
              {messages.map((msg) => {
                const isMine = msg.sender_id === userId;
                return (
                  <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 ${
                      isMine
                        ? (isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white")
                        : (isDark ? "bg-gray-800 text-gray-100" : "bg-pink-50 text-gray-900")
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

            {/* Input */}
            <div className={`flex gap-2 items-center px-4 py-3 border-t ${isDark ? "border-gray-800" : "border-pink-100"}`}>
              <input
                className={`flex-1 rounded-full px-4 py-2 text-sm outline-none ${isDark ? "bg-gray-800 text-gray-100 placeholder:text-gray-500" : "bg-pink-50 text-gray-900 placeholder:text-gray-400"}`}
                placeholder="Nhập tin nhắn..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              />
              <Button
                variant="ghost"
                size="icon"
                className={`h-9 w-9 shrink-0 ${isDark ? "text-pink-400 hover:bg-gray-800" : "text-pink-500 hover:bg-pink-50"}`}
                disabled={sendingMessage || !input.trim()}
                onClick={handleSend}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SpaceChatDialog;
