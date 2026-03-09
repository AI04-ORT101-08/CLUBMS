import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageCircle, X, Mic, Square, Pin, PinOff, Play, Pause } from "lucide-react";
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
  audio_url?: string | null;
  is_pinned?: boolean;
}

const VoiceMessage = ({ audioUrl }: { audioUrl: string }) => {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.addEventListener('loadedmetadata', () => setDuration(audio.duration));
    audio.addEventListener('ended', () => { setPlaying(false); setProgress(0); });
    return () => { audio.pause(); audio.src = ''; clearInterval(intervalRef.current); };
  }, [audioUrl]);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      clearInterval(intervalRef.current);
    } else {
      audioRef.current.play();
      intervalRef.current = setInterval(() => {
        if (audioRef.current) setProgress(audioRef.current.currentTime / audioRef.current.duration * 100);
      }, 100);
    }
    setPlaying(!playing);
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-1.5 min-w-[120px]">
      <button onClick={toggle} className="shrink-0 h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center">
        {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      </button>
      <div className="flex-1">
        <div className="h-1 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-[10px] text-muted-foreground">{duration > 0 ? fmt(duration) : '0:00'}</span>
      </div>
    </div>
  );
};

const GameChat = ({ userId, userName, roomId, isCollapsed: initialCollapsed = true }: GameChatProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isOpen, setIsOpen] = useState(!initialCollapsed);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval>>();
  const { toast } = useToast();

  const pinnedMessages = messages.filter(m => m.is_pinned);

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
      if (data) setMessages(data as ChatMessage[]);
    };
    fetchMessages();

    const channel = supabase
      .channel('game-chat')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_chat_messages' }, (payload: any) => {
        if (payload.eventType === 'INSERT') {
          setMessages(prev => [...prev.slice(-99), payload.new]);
          if (!isOpen) setUnread(prev => prev + 1);
        } else if (payload.eventType === 'UPDATE') {
          setMessages(prev => prev.map(m => m.id === payload.new.id ? { ...m, ...payload.new } : m));
        } else if (payload.eventType === 'DELETE') {
          setMessages(prev => prev.filter(m => m.id !== payload.old.id));
        }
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
    } as any);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      setNewMessage("");
    }
    setSending(false);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await uploadAndSendAudio(blob);
      };

      mediaRecorder.start();
      setRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
    } catch {
      toast({ title: "Lỗi", description: "Không thể truy cập microphone", variant: "destructive" });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    clearInterval(timerRef.current);
  };

  const uploadAndSendAudio = async (blob: Blob) => {
    setSending(true);
    try {
      const fileName = `chat-audio/${roomId || 'global'}/${Date.now()}_${userId}.webm`;
      const { error: uploadError } = await supabase.storage.from('chat-media').upload(fileName, blob, { contentType: 'audio/webm' });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('chat-media').getPublicUrl(fileName);

      const { error } = await supabase.from('game_chat_messages').insert({
        user_id: userId,
        user_name: userName,
        message: '🎤 Tin nhắn thoại',
        room_id: roomId || null,
        audio_url: urlData.publicUrl,
      } as any);
      if (error) throw error;
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message || "Không thể gửi tin nhắn thoại", variant: "destructive" });
    }
    setSending(false);
  };

  const togglePin = async (msg: ChatMessage) => {
    const { error } = await supabase.from('game_chat_messages')
      .update({ is_pinned: !msg.is_pinned } as any)
      .eq('id', msg.id);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    }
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
    <div className="fixed bottom-4 right-4 z-50 w-72 h-96 bg-background border rounded-lg shadow-xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b shrink-0">
        <span className="text-sm font-bold">💬 Chat</span>
        <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Pinned Messages */}
      {pinnedMessages.length > 0 && (
        <div className="border-b bg-accent/30 px-3 py-1.5 space-y-1 max-h-20 overflow-y-auto shrink-0">
          {pinnedMessages.map((pm) => (
            <div key={pm.id} className="flex items-center gap-1.5 text-[10px]">
              <Pin className="h-3 w-3 text-primary shrink-0" />
              <span className="font-semibold text-primary">{pm.user_name}:</span>
              <span className="truncate flex-1">{pm.audio_url ? '🎤 Tin nhắn thoại' : pm.message}</span>
              <button onClick={() => togglePin(pm)} className="shrink-0 text-muted-foreground hover:text-foreground">
                <PinOff className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">Chưa có tin nhắn</p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`group text-xs ${msg.user_id === userId ? 'text-right' : ''}`}>
            <div className="flex items-center gap-1 mb-0.5">
              {msg.user_id === userId && (
                <button onClick={() => togglePin(msg)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary" title={msg.is_pinned ? 'Bỏ ghim' : 'Ghim'}>
                  {msg.is_pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                </button>
              )}
              <span className="font-semibold text-primary">{msg.user_id === userId ? 'Bạn' : msg.user_name}</span>
              {msg.user_id !== userId && (
                <button onClick={() => togglePin(msg)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary" title={msg.is_pinned ? 'Bỏ ghim' : 'Ghim'}>
                  {msg.is_pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                </button>
              )}
              {msg.is_pinned && <Pin className="h-2.5 w-2.5 text-primary" />}
            </div>
            <div className={`inline-block mt-0.5 px-2 py-1 rounded-lg max-w-[85%] break-words ${
              msg.user_id === userId
                ? 'bg-primary text-primary-foreground ml-auto'
                : 'bg-muted text-foreground'
            }`}>
              {msg.audio_url ? <VoiceMessage audioUrl={msg.audio_url} /> : msg.message}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-1.5 px-2 py-2 border-t shrink-0">
        {recording ? (
          <div className="flex items-center gap-2 flex-1">
            <span className="text-xs text-red-500 animate-pulse">● {recordingTime}s</span>
            <Button size="icon" variant="destructive" className="h-8 w-8 shrink-0" onClick={stopRecording}>
              <Square className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <>
            <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={startRecording} disabled={sending}>
              <Mic className="h-3.5 w-3.5" />
            </Button>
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
          </>
        )}
      </div>
    </div>
  );
};

export default GameChat;
