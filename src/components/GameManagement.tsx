import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Users, Wifi, Plus, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Trash2, Eye, Trophy, Settings2, Pencil, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import GameChat from "@/components/GameChat";

interface OnlinePlayer {
  userId: string;
  fullName: string;
  email: string;
  joinedAt: string;
}

const diceIcons = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

// Panel to show spin results for a finished event room
const SpinResultsPanel = ({ roomId }: { roomId: string }) => {
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadResults = async () => {
      const { data } = await supabase
        .from('game_spin_results')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });
      if (data && data.length > 0) {
        const userIds = data.map(r => r.user_id);
        const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
        const map = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        setResults(data.map(r => ({ ...r, full_name: map.get(r.user_id) || 'Unknown' })));
      } else {
        setResults([]);
      }
      setLoading(false);
    };
    loadResults();
    const channel = supabase
      .channel('spin-results-' + roomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_spin_results', filter: `room_id=eq.${roomId}` }, () => loadResults())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    return () => { supabase.removeChannel(channel); };
  }, [roomId]);

  if (loading) return <p className="text-xs text-muted-foreground text-center py-2">Đang tải kết quả quay...</p>;
  if (results.length === 0) return <p className="text-xs text-muted-foreground text-center py-2">Chưa có ai quay</p>;

  return (
    <div className="mt-3 space-y-1.5 border-t pt-3">
      <p className="text-xs font-bold text-muted-foreground">🎡 Kết quả vòng quay ({results.length} người)</p>
      {results.map(r => (
        <div key={r.id} className="flex items-center justify-between text-sm px-2 py-1.5 rounded-lg bg-muted/30">
          <span className="truncate font-medium">{r.full_name}</span>
          <span className={`font-bold shrink-0 ${r.prize_value === 500000 ? 'text-red-500' : r.prize_value === -1 ? 'text-emerald-500' : 'text-primary'}`}>
            {r.prize_label}
          </span>
        </div>
      ))}
    </div>
  );
};

// Admin leaderboard - fixed sidebar on the left
const AdminLeaderboard = ({ roomId, isEvent }: { roomId: string; isEvent: boolean }) => {
  const [leaderboard, setLeaderboard] = useState<{ user_id: string; balance: number; full_name: string }[]>([]);

  useEffect(() => {
    const fetch = async () => {
      let wallets: { user_id: string; balance: number }[] | null = null;
      if (isEvent) {
        const { data } = await supabase.from('game_event_balances').select('user_id, balance').eq('room_id', roomId).order('balance', { ascending: false });
        wallets = data;
      } else {
        const { data } = await supabase.from('game_wallets').select('user_id, balance').order('balance', { ascending: false });
        wallets = data;
      }
      if (wallets && wallets.length > 0) {
        const userIds = wallets.map((w: any) => w.user_id);
        const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
        const map = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        setLeaderboard(wallets.map((w: any) => ({ user_id: w.user_id, balance: w.balance, full_name: map.get(w.user_id) || 'Unknown' })));
      } else {
        setLeaderboard([]);
      }
    };
    fetch();
    const channel = supabase
      .channel('admin-leaderboard-' + roomId)
      .on('postgres_changes', { event: '*', schema: 'public', table: isEvent ? 'game_event_balances' : 'game_wallets' }, () => fetch())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [roomId, isEvent]);

  return (
    <div className="hidden lg:flex fixed left-0 top-16 bottom-0 w-72 z-40 flex-col border-r bg-background/95 backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-3 border-b shrink-0">
        <Trophy className="h-4 w-4 text-amber-500" />
        <span className="text-sm font-bold">Bảng xếp hạng {isEvent ? '(Event)' : ''}</span>
        <span className="ml-auto text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{leaderboard.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {leaderboard.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">Chưa có dữ liệu</p>
        ) : (
          leaderboard.map((entry, index) => (
            <div
              key={entry.user_id}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs ${
                index === 0 ? 'bg-amber-500/10 border border-amber-500/30' :
                index === 1 ? 'bg-slate-300/10 border border-slate-400/30' :
                index === 2 ? 'bg-orange-400/10 border border-orange-400/30' :
                'bg-muted/30'
              }`}
            >
              <span className="w-5 text-center font-bold shrink-0">
                {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`}
              </span>
              <span className="flex-1 truncate font-medium">{entry.full_name}</span>
              <span className="font-bold text-primary shrink-0">{entry.balance.toLocaleString()}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// Player management dialog - view/edit all players' wallet balances
const PlayerManagementDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) => {
  const [players, setPlayers] = useState<{ user_id: string; balance: number; full_name: string; email: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const { toast } = useToast();

  const fetchPlayers = async () => {
    setLoading(true);
    const { data: wallets } = await supabase.from('game_wallets').select('user_id, balance').order('balance', { ascending: false });
    if (wallets && wallets.length > 0) {
      const userIds = wallets.map(w => w.user_id);
      const { data: profiles } = await supabase.from('profiles').select('id, full_name, email').in('id', userIds);
      const map = new Map(profiles?.map(p => [p.id, { full_name: p.full_name, email: p.email }]) || []);
      setPlayers(wallets.map(w => ({
        user_id: w.user_id,
        balance: w.balance,
        full_name: map.get(w.user_id)?.full_name || 'Unknown',
        email: map.get(w.user_id)?.email || '',
      })));
    } else {
      setPlayers([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open) fetchPlayers();
  }, [open]);

  const saveBalance = async (userId: string) => {
    const newBalance = parseFloat(editValue);
    if (isNaN(newBalance)) {
      toast({ title: "Lỗi", description: "Số điểm không hợp lệ", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from('game_wallets').update({ balance: newBalance }).eq('user_id', userId);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Đã cập nhật điểm!" });
      setEditingId(null);
      fetchPlayers();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" />
            Quản lý người chơi
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">Điểm tổng (game thường) của tất cả thành viên CLB</p>
        <div className="flex-1 overflow-y-auto space-y-1.5 mt-2">
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : players.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Chưa có người chơi nào</p>
          ) : (
            players.map((p, idx) => (
              <div key={p.user_id} className="flex items-center gap-2 p-2.5 rounded-lg border bg-card">
                <span className="w-6 text-center text-xs font-bold text-muted-foreground shrink-0">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{p.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{p.email}</p>
                </div>
                {editingId === p.user_id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Input
                      type="number"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-24 h-8 text-sm"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && saveBalance(p.user_id)}
                    />
                    <Button size="sm" className="h-8 px-2" onClick={() => saveBalance(p.user_id)}>Lưu</Button>
                    <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditingId(null)}>Hủy</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-primary">{p.balance.toLocaleString()}</span>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingId(p.user_id); setEditValue(String(p.balance)); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const GameManagement = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isSuperAdmin, isAdmin } = useAuth();
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);
  const canManage = isSuperAdmin || isAdmin;
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [currentRound, setCurrentRound] = useState<any | null>(null);
  const [allBets, setAllBets] = useState<any[]>([]);
  const [newRoomName, setNewRoomName] = useState("");
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [bettingTimeLeft, setBettingTimeLeft] = useState(0);
  const [roomMode, setRoomMode] = useState<'normal' | 'event'>('normal');
  const [maxRounds, setMaxRounds] = useState("5");
  const [numWinners, setNumWinners] = useState("3");
  const [showPlayerManagement, setShowPlayerManagement] = useState(false);
  // Fetch profile name
  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('full_name').eq('id', user.id).single().then(({ data }) => {
      if (data?.full_name) setProfile(data);
    });
  }, [user]);

  // Countdown timer for betting phase
  useEffect(() => {
    if (currentRound?.status !== 'betting' || !currentRound?.betting_ends_at) {
      setBettingTimeLeft(0);
      return;
    }
    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((new Date(currentRound.betting_ends_at).getTime() - Date.now()) / 1000));
      setBettingTimeLeft(remaining);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [currentRound?.status, currentRound?.betting_ends_at]);

  // Presence tracking
  useEffect(() => {
    const channel = supabase.channel('game-presence', {
      config: { presence: { key: 'players' } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const players: OnlinePlayer[] = [];
        Object.values(state).forEach((presences: any[]) => {
          presences.forEach((p) => {
            players.push({
              userId: p.userId,
              fullName: p.fullName || 'Unknown',
              email: p.email || '',
              joinedAt: p.joinedAt || new Date().toISOString(),
            });
          });
        });
        setOnlinePlayers(players);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Fetch rooms
  useEffect(() => {
    const fetchRooms = async () => {
      const { data } = await supabase.from('game_rooms').select('*').order('created_at', { ascending: false });
      if (data) setRooms(data);
    };
    fetchRooms();
    const channel = supabase
      .channel('admin-room-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms' }, () => fetchRooms())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Watch current round for selected room
  useEffect(() => {
    if (!selectedRoom) return;
    const fetchRound = async () => {
      const { data } = await supabase
        .from('game_rounds')
        .select('*')
        .eq('room_id', selectedRoom.id)
        .order('round_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      setCurrentRound(data);
      if (data) fetchAllBets(data.id);
    };
    const fetchAllBets = async (roundId: string) => {
      const { data: betsData } = await supabase.from('game_bets').select('*').eq('round_id', roundId);
      if (betsData && betsData.length > 0) {
        // Fetch profile names for bet users
        const userIds = [...new Set(betsData.map(b => b.user_id))];
        const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
        const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        setAllBets(betsData.map(b => ({ ...b, player_name: profileMap.get(b.user_id) || 'Unknown' })));
      } else {
        setAllBets([]);
      }
    };
    fetchRound();
    const channel = supabase
      .channel('admin-round-' + selectedRoom.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rounds', filter: `room_id=eq.${selectedRoom.id}` }, () => fetchRound())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_bets' }, () => fetchRound())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedRoom]);

  const createRoom = async () => {
    if (!newRoomName.trim()) return;
    const insertData: any = {
      name: newRoomName,
      created_by: (await supabase.auth.getUser()).data.user?.id,
      mode: roomMode,
    };
    if (roomMode === 'event') {
      insertData.max_rounds = parseInt(maxRounds) || 5;
      insertData.num_winners = parseInt(numWinners) || 3;
    }
    const { error } = await supabase.from('game_rooms').insert(insertData);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else {
      setNewRoomName("");
      setShowCreateRoom(false);
      setRoomMode('normal');
      setMaxRounds("5");
      setNumWinners("3");
      toast({ title: "Tạo phòng thành công!" });
    }
  };

  const deleteRoom = async (roomId: string) => {
    const { error } = await supabase.from('game_rooms').delete().eq('id', roomId);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    if (selectedRoom?.id === roomId) setSelectedRoom(null);
  };

  const createRound = async () => {
    if (!selectedRoom) return;
    const roundNumber = currentRound ? currentRound.round_number + 1 : 1;
    const { error } = await supabase.from('game_rounds').insert({
      room_id: selectedRoom.id, round_number: roundNumber, status: 'waiting',
    });
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
  };

  const rollDice = async () => {
    if (!currentRound) return;
    setRolling(true);
    const { error } = await supabase.functions.invoke('roll-dice', {
      body: { roundId: currentRound.id }
    });
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    setRolling(false);
  };

  const finishEvent = async () => {
    if (!selectedRoom || selectedRoom.mode !== 'event') return;
    // Use event balances for ranking
    const { data: balances } = await supabase
      .from('game_event_balances')
      .select('user_id, balance')
      .eq('room_id', selectedRoom.id)
      .order('balance', { ascending: false })
      .limit(selectedRoom.num_winners);

    if (balances && balances.length > 0) {
      const winners = balances.map((w: any, i: number) => ({
        room_id: selectedRoom.id,
        user_id: w.user_id,
        rank: i + 1,
        final_balance: w.balance,
      }));
      await supabase.from('game_event_winners').insert(winners);
    }

    await supabase.from('game_rooms').update({ is_finished: true }).eq('id', selectedRoom.id);
    setSelectedRoom({ ...selectedRoom, is_finished: true });
    toast({ title: "🎉 Event đã kết thúc!", description: `Top ${selectedRoom.num_winners} người chơi đã được chọn!` });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto px-4 py-6 max-w-3xl">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => selectedRoom ? setSelectedRoom(null) : navigate('/admin')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold">🎮 {selectedRoom ? selectedRoom.name : 'Quản lý trò chơi'}</h1>
        </div>

        {!selectedRoom ? (
          <>
            {/* Player management dialog */}
            <PlayerManagementDialog open={showPlayerManagement} onOpenChange={setShowPlayerManagement} />

            {/* Room management */}
            {canManage && (
              <div className="mb-6 space-y-3">
                <Button variant="outline" className="w-full" onClick={() => setShowPlayerManagement(true)}>
                  <Settings2 className="h-4 w-4 mr-2" /> Quản lý người chơi
                </Button>
                {showCreateRoom ? (
                  <Card>
                    <CardContent className="pt-4 space-y-3">
                      <Input placeholder="Tên phòng chơi..." value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} />
                      
                      {/* Mode selection */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => setRoomMode('normal')}
                          className={`flex-1 p-3 rounded-lg border text-sm font-medium transition-colors ${
                            roomMode === 'normal' ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground'
                          }`}
                        >
                          🎲 Game thường
                        </button>
                        <button
                          onClick={() => setRoomMode('event')}
                          className={`flex-1 p-3 rounded-lg border text-sm font-medium transition-colors ${
                            roomMode === 'event' ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground'
                          }`}
                        >
                          🎉 Event
                        </button>
                      </div>

                      {/* Event settings */}
                      {roomMode === 'event' && (
                        <div className="space-y-2 p-3 rounded-lg border border-primary/20 bg-primary/5">
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-medium whitespace-nowrap">Số ván:</label>
                            <Input type="number" value={maxRounds} onChange={(e) => setMaxRounds(e.target.value)} className="h-8 text-sm" min="1" />
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-medium whitespace-nowrap">Số người thắng:</label>
                            <Input type="number" value={numWinners} onChange={(e) => setNumWinners(e.target.value)} className="h-8 text-sm" min="1" />
                          </div>
                          <p className="text-xs text-muted-foreground">Sau khi chơi hết số ván, top người chơi sẽ được vào vòng quay may mắn.</p>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button onClick={createRoom} className="flex-1">Tạo phòng</Button>
                        <Button variant="outline" onClick={() => { setShowCreateRoom(false); setRoomMode('normal'); }}>Hủy</Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Button onClick={() => setShowCreateRoom(true)} className="w-full">
                    <Plus className="h-4 w-4 mr-2" /> Tạo phòng mới
                  </Button>
                )}
              </div>
            )}

            {/* Room list */}
            <div className="space-y-3 mb-6">
              {rooms.length === 0 && <p className="text-center text-muted-foreground py-4">Chưa có phòng chơi</p>}
              {rooms.map((room) => (
                <Card key={room.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setSelectedRoom(room)}>
                  <CardContent className="flex items-center justify-between py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        {room.mode === 'event' ? '🎉' : '🎲'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{room.name}</p>
                          {room.mode === 'event' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                              Event • {room.max_rounds} ván • Top {room.num_winners}
                            </span>
                          )}
                          {room.is_finished && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                              Đã kết thúc
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{room.status === 'waiting' ? '⏳ Đang chờ' : '🎮 Đang chơi'}</p>
                      </div>
                    </div>
                    {canManage && (
                      <Button variant="destructive" size="sm" onClick={(e) => { e.stopPropagation(); deleteRoom(room.id); }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Online players */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users className="h-5 w-5 text-primary" />
                  Người chơi online
                  <span className="ml-auto text-sm font-normal bg-primary/10 text-primary px-2 py-1 rounded-full">
                    {onlinePlayers.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {onlinePlayers.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">Chưa có ai online</p>
                ) : (
                  <div className="space-y-2">
                    {onlinePlayers.map((player, idx) => (
                      <div key={player.userId + '-' + idx} className="flex items-center gap-3 p-2.5 rounded-lg border bg-card">
                        <div className="relative">
                          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                            {player.fullName?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                          <Wifi className="h-2.5 w-2.5 text-green-500 absolute -bottom-0.5 -right-0.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{player.fullName}</p>
                          <p className="text-xs text-muted-foreground truncate">{player.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            {/* Admin leaderboard sidebar */}
            <AdminLeaderboard roomId={selectedRoom.id} isEvent={selectedRoom.mode === 'event'} />

            {/* Room controls - offset on large screens for sidebar */}
            <div className="lg:ml-72">
            <div className="grid gap-4">
              {/* Dice result - CHEAT VIEW: always visible to admin */}
              {currentRound && currentRound.dice1 && (
                <Card className="border-yellow-500/30 bg-yellow-500/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Eye className="h-4 w-4 text-yellow-500" />
                      🔒 Kết quả xúc xắc (chỉ admin thấy)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4">
                      <div className="flex gap-2">
                        {[currentRound.dice1, currentRound.dice2, currentRound.dice3].map((val: number, i: number) => {
                          const Icon = diceIcons[val - 1];
                          return (
                            <div key={i} className="bg-white rounded-lg shadow p-1.5 border border-yellow-300">
                              <Icon className="h-8 w-8 text-red-600" />
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold">{currentRound.total}</p>
                        <p className={`text-sm font-bold ${currentRound.result === 'tai' ? 'text-red-500' : 'text-blue-500'}`}>
                          {currentRound.result === 'tai' ? '🔴 TÀI' : '🔵 XỈU'}
                        </p>
                      </div>
                    </div>

                    {/* Cheat: change dice during betting */}
                    {currentRound.status === 'betting' && (
                      <div className="mt-3 p-3 rounded-lg border border-red-500/30 bg-red-500/5 space-y-2">
                        <p className="text-xs font-bold text-red-500">🃏 Đổi kết quả (bịp)</p>
                        <div className="flex gap-2 items-center">
                          {[1, 2, 3].map((diceNum) => (
                            <select
                              key={diceNum}
                              value={currentRound[`dice${diceNum}`]}
                              onChange={async (e) => {
                                const newVal = parseInt(e.target.value);
                                const d1 = diceNum === 1 ? newVal : currentRound.dice1;
                                const d2 = diceNum === 2 ? newVal : currentRound.dice2;
                                const d3 = diceNum === 3 ? newVal : currentRound.dice3;
                                const newTotal = d1 + d2 + d3;
                                const newResult = newTotal >= 11 ? 'tai' : 'xiu';
                                const { error } = await supabase
                                  .from('game_rounds')
                                  .update({ [`dice${diceNum}`]: newVal, total: newTotal, result: newResult })
                                  .eq('id', currentRound.id);
                                if (error) {
                                  toast({ title: "Lỗi", description: error.message, variant: "destructive" });
                                }
                              }}
                              className="w-14 h-9 rounded border bg-background text-center text-sm font-bold"
                            >
                              {[1, 2, 3, 4, 5, 6].map(v => (
                                <option key={v} value={v}>{v}</option>
                              ))}
                            </select>
                          ))}
                          <span className="text-xs text-muted-foreground ml-1">
                            = {currentRound.total} ({currentRound.result === 'tai' ? 'TÀI' : 'XỈU'})
                          </span>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-yellow-600 mt-2">
                      Trạng thái: {
                        currentRound.status === 'rolling' ? '🎲 Đang xóc...' :
                        currentRound.status === 'betting' ? `🟢 Đang chờ cược (${bettingTimeLeft}s)` :
                        currentRound.status === 'revealing' ? '👀 Đang mở chén' :
                        currentRound.status === 'completed' ? '✅ Hoàn thành' :
                        '⏳ Chờ'
                      }
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Event progress */}
              {selectedRoom.mode === 'event' && (
                <Card className="border-primary/30 bg-primary/5">
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">🎉 Event</span>
                      <span className="text-muted-foreground">
                        Ván {currentRound?.round_number || 0}/{selectedRoom.max_rounds} • Top {selectedRoom.num_winners}
                      </span>
                    </div>
                    {selectedRoom.is_finished && (
                      <p className="text-xs text-green-500 font-medium mt-1">✅ Event đã kết thúc</p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Admin actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">👑 Điều khiển</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(!currentRound || currentRound.status === 'completed') && !selectedRoom.is_finished && (
                    <>
                      {selectedRoom.mode === 'event' && currentRound?.round_number >= selectedRoom.max_rounds ? (
                        <Button onClick={finishEvent} className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white">
                          🏆 Kết thúc Event & Chọn người thắng
                        </Button>
                      ) : (
                        <Button onClick={createRound} className="w-full">
                          🎲 Tạo ván mới (Ván {(currentRound?.round_number || 0) + 1}{selectedRoom.mode === 'event' ? `/${selectedRoom.max_rounds}` : ''})
                        </Button>
                      )}
                    </>
                  )}
                  {selectedRoom.is_finished && (
                    <p className="text-sm text-center text-green-500 font-medium">🏆 Event đã kết thúc!</p>
                  )}
                  {currentRound?.status === 'waiting' && (
                    <Button onClick={rollDice} disabled={rolling} className="w-full bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white">
                      {rolling ? 'Đang xóc...' : '🎲 XÓC XÚC XẮC'}
                    </Button>
                  )}
                  {(currentRound?.status === 'rolling' || currentRound?.status === 'betting' || currentRound?.status === 'revealing') && (
                    <p className="text-sm text-center text-muted-foreground">
                      {currentRound.status === 'rolling' ? '🎲 Đang xóc...' :
                       currentRound.status === 'betting' ? `⏳ Đang chờ người chơi đặt cược... (${bettingTimeLeft}s)` :
                       '👀 Người chơi đang mở chén...'}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Spin results - shown as separate card when event is finished */}
              {selectedRoom.is_finished && selectedRoom.mode === 'event' && (
                <Card className="border-amber-500/30 bg-amber-500/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      🎡 Kết quả vòng quay may mắn
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <SpinResultsPanel roomId={selectedRoom.id} />
                  </CardContent>
                </Card>
              )}

              {/* Bets overview */}
              {allBets.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">📊 Cược ván này ({allBets.length} người)</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-4 text-sm">
                      <span className="text-red-500 font-medium">
                        🔴 TÀI: {allBets.filter(b => b.bet_choice === 'tai').reduce((s, b) => s + b.amount, 0).toLocaleString()} đ
                      </span>
                      <span className="text-blue-500 font-medium">
                        🔵 XỈU: {allBets.filter(b => b.bet_choice === 'xiu').reduce((s, b) => s + b.amount, 0).toLocaleString()} đ
                      </span>
                    </div>
                    <div className="space-y-1.5 border-t pt-2">
                      {allBets.map((bet) => {
                        return (
                          <div key={bet.id} className="flex items-center justify-between text-sm">
                            <span className="truncate">{bet.player_name}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{bet.amount.toLocaleString()} đ</span>
                              <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${bet.bet_choice === 'tai' ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500'}`}>
                                {bet.bet_choice === 'tai' ? 'TÀI' : 'XỈU'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Online players with bet status */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    Người chơi ({onlinePlayers.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {onlinePlayers.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-2">Không có ai online</p>
                  ) : (
                    <div className="space-y-2">
                      {onlinePlayers.map((player, idx) => {
                        const playerBet = allBets.find(b => b.user_id === player.userId);
                        return (
                          <div key={player.userId + '-' + idx} className="flex items-center justify-between p-2.5 rounded-lg border bg-card">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="relative shrink-0">
                                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                                  {player.fullName?.charAt(0)?.toUpperCase() || '?'}
                                </div>
                                <Wifi className="h-2.5 w-2.5 text-green-500 absolute -bottom-0.5 -right-0.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">{player.fullName}</p>
                                <p className="text-xs text-muted-foreground truncate">{player.email}</p>
                              </div>
                            </div>
                            <div className="shrink-0 ml-2">
                              {currentRound && (currentRound.status === 'betting' || currentRound.status === 'revealing' || currentRound.status === 'completed') ? (
                                playerBet ? (
                                  <span className={`text-xs font-bold px-2 py-1 rounded-full ${playerBet.bet_choice === 'tai' ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500'}`}>
                                    {playerBet.bet_choice === 'tai' ? '🔴 TÀI' : '🔵 XỈU'} · {playerBet.amount.toLocaleString()}đ
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground px-2 py-1 rounded-full bg-muted">
                                    Chưa cược
                                  </span>
                                )
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
            </div>
          </>
        )}
      </div>
      {user && (
        <GameChat userId={user.id} userName={profile?.full_name || 'Admin'} roomId={selectedRoom?.id} />
      )}
    </div>
  );
};

export default GameManagement;
