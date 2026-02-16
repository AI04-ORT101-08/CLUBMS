import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageCircle, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface GameChatProps {
  userId: string;
  userName: string;
  roomId?: string;
  isCollapsed?: boolean;
}

interface ChatMessage {
  id: string;
  user_id: string;
  user_name: string;
  message: string;
  created_at: string;
}

const GameChat = ({ userId, userName, roomId, isCollapsed: initialCollapsed = true }: GameChatProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isOpen, setIsOpen] = useState(!initialCollapsed);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const fetchMessages = async () => {
      let query = supabase
        .from('game_chat_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(100);
      if (roomId) query = query.eq('room_id', roomId);
      else query = query.is('room_id', null);
      const { data } = await query;
      if (data) setMessages(data);
    };
    fetchMessages();

    const channel = supabase
      .channel('game-chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_chat_messages' }, (payload: any) => {
        setMessages(prev => [...prev.slice(-99), payload.new]);
        if (!isOpen) setUnread(prev => prev + 1);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnread(0);
    }
  }, [messages, isOpen]);

  const sendMessage = async () => {
    if (!newMessage.trim() || sending) return;
    setSending(true);
    const { error } = await supabase.from('game_chat_messages').insert({
      user_id: userId,
      user_name: userName,
      message: newMessage.trim(),
      room_id: roomId || null,
    });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      setNewMessage("");
    }
    setSending(false);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-50 h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg hover:opacity-90 transition"
      >
        <MessageCircle className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-72 h-80 bg-background border rounded-lg shadow-xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b shrink-0">
        <span className="text-sm font-bold">💬 Chat</span>
        <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">Chưa có tin nhắn</p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`text-xs ${msg.user_id === userId ? 'text-right' : ''}`}>
            <span className="font-semibold text-primary">{msg.user_id === userId ? 'Bạn' : msg.user_name}</span>
            <p className={`inline-block mt-0.5 px-2 py-1 rounded-lg max-w-[85%] break-words ${
              msg.user_id === userId 
                ? 'bg-primary text-primary-foreground ml-auto' 
                : 'bg-muted text-foreground'
            }`}>
              {msg.message}
            </p>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-1.5 px-2 py-2 border-t shrink-0">
        <Input
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Nhắn gì đó..."
          className="h-8 text-xs"
          maxLength={200}
        />
        <Button size="icon" className="h-8 w-8 shrink-0" onClick={sendMessage} disabled={sending || !newMessage.trim()}>
          <Send className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
};

export default GameChat;
