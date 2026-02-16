import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Wallet, Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";

import GameManagement from "@/components/GameManagement";
import DicePlate from "@/components/DicePlate";
import GameChat from "@/components/GameChat";
import GameLeaderboard from "@/components/GameLeaderboard";
import GameEventResult from "@/components/GameEventResult";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const Game = () => {
  const { user, isSuperAdmin, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  

  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [currentRound, setCurrentRound] = useState<any | null>(null);
  const [myBet, setMyBet] = useState<any | null>(null);
  const [betAmount, setBetAmount] = useState("100");
  const [wallet, setWallet] = useState<any | null>(null);
  const [newRoomName, setNewRoomName] = useState("");
  const [allBets, setAllBets] = useState<any[]>([]);
  const [rolling, setRolling] = useState(false);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [pendingBetChoice, setPendingBetChoice] = useState<'tai' | 'xiu' | null>(null);
  const [bowlOpened, setBowlOpened] = useState(false);
  const [frozenBalance, setFrozenBalance] = useState<number | null>(null);
  const [profileName, setProfileName] = useState<string>('Player');
  const [showEventResult, setShowEventResult] = useState(false);



  // Track presence for non-admin users
  useEffect(() => {
    if (!user || isAdmin || isSuperAdmin) return;
    const channel = supabase.channel('game-presence', {
      config: { presence: { key: 'players' } },
    });
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, email')
          .eq('id', user.id)
          .single();
        await channel.track({
          userId: user.id,
          fullName: profile?.full_name || 'Unknown',
          email: profile?.email || '',
          joinedAt: new Date().toISOString(),
        });
      }
    });
    return () => { supabase.removeChannel(channel); };
  }, [user, isAdmin, isSuperAdmin]);


  // Fetch profile name
  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('full_name').eq('id', user.id).single().then(({ data }) => {
      if (data?.full_name) setProfileName(data.full_name);
    });
  }, [user]);

  // Fetch wallet (normal mode) or event balance (event mode)
  useEffect(() => {
    if (!user) return;

    const isEvent = selectedRoom?.mode === 'event';
    const roomId = selectedRoom?.id;

    const fetchBalance = async () => {
      if (isEvent && roomId) {
        // Event mode: use per-room balance
        const { data } = await supabase
          .from('game_event_balances')
          .select('*')
          .eq('user_id', user.id)
          .eq('room_id', roomId)
          .maybeSingle();

        if (!data) {
          await supabase.from('game_event_balances').insert({ user_id: user.id, room_id: roomId, balance: 10000 });
          const { data: newBalance } = await supabase
            .from('game_event_balances')
            .select('*')
            .eq('user_id', user.id)
            .eq('room_id', roomId)
            .single();
          setWallet(newBalance);
        } else {
          setWallet(data);
        }
      } else {
        // Normal mode: use global wallet
        const { data } = await supabase
          .from('game_wallets')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (!data) {
          await supabase.from('game_wallets').insert({ user_id: user.id, balance: 10000 });
          const { data: newWallet } = await supabase
            .from('game_wallets')
            .select('*')
            .eq('user_id', user.id)
            .single();
          setWallet(newWallet);
        } else {
          setWallet(data);
        }
      }
    };
    fetchBalance();

    // Listen to changes on the appropriate table
    const table = isEvent ? 'game_event_balances' : 'game_wallets';
    const filter = isEvent
      ? `user_id=eq.${user.id}`
      : `user_id=eq.${user.id}`;

    const channel = supabase
      .channel('balance-changes-' + (roomId || 'global'))
      .on('postgres_changes', { event: '*', schema: 'public', table, filter }, (payload: any) => {
        // For event mode, only update if it's the right room
        if (isEvent && payload.new?.room_id !== roomId) return;
        setWallet(payload.new);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, selectedRoom]);

  // Fetch rooms
  useEffect(() => {
    const fetchRooms = async () => {
      const { data } = await supabase.from('game_rooms').select('*').order('created_at', { ascending: false });
      if (data) setRooms(data);
    };
    fetchRooms();

    const channel = supabase
      .channel('room-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms' }, () => {
        fetchRooms();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Watch for event finish - show result overlay for all players
  useEffect(() => {
    if (!selectedRoom || !user || selectedRoom.mode !== 'event') return;
    
    // If room is already finished when entering, show result
    if (selectedRoom.is_finished) {
      setShowEventResult(true);
      return;
    }

    // Listen for room being marked as finished
    const channel = supabase
      .channel('event-finish-' + selectedRoom.id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'game_rooms', filter: `id=eq.${selectedRoom.id}` }, (payload: any) => {
        if (payload.new.is_finished) {
          setSelectedRoom((prev: any) => prev ? { ...prev, is_finished: true } : prev);
          setShowEventResult(true);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedRoom?.id, selectedRoom?.is_finished, selectedRoom?.mode, user]);

  // Reset bowlOpened and frozenBalance on new round
  useEffect(() => {
    if (currentRound?.status === 'waiting' || currentRound?.status === 'rolling') {
      setBowlOpened(false);
      setFrozenBalance(null);
    }
    // Freeze balance when betting ends (revealing/completed) and bowl not yet opened
    if ((currentRound?.status === 'revealing' || currentRound?.status === 'completed') && frozenBalance === null && wallet) {
      setFrozenBalance(wallet.balance);
    }
  }, [currentRound?.status]);

  // Watch current round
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
      if (data) {
        setRolling(data.status === 'rolling');
        fetchMyBet(data.id);
        if (isSuperAdmin) fetchAllBets(data.id);
      }
    };

    const fetchMyBet = async (roundId: string) => {
      if (!user) return;
      const { data } = await supabase
        .from('game_bets')
        .select('*')
        .eq('round_id', roundId)
        .eq('user_id', user.id)
        .maybeSingle();
      setMyBet(data);
    };

    const fetchAllBets = async (roundId: string) => {
      const { data } = await supabase.from('game_bets').select('*').eq('round_id', roundId);
      setAllBets(data || []);
    };

    fetchRound();

    const channel = supabase
      .channel('round-changes-' + selectedRoom.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rounds', filter: `room_id=eq.${selectedRoom.id}` }, () => {
        fetchRound();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_bets' }, () => {
        if (currentRound) {
          fetchMyBet(currentRound.id);
          if (isSuperAdmin) fetchAllBets(currentRound.id);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedRoom, user, isSuperAdmin]);

  const createRoom = async () => {
    if (!newRoomName.trim()) return;
    const { error } = await supabase.from('game_rooms').insert({ name: newRoomName, created_by: user?.id });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      setNewRoomName("");
      setShowCreateRoom(false);
      toast({ title: "Tạo phòng thành công!" });
    }
  };

  const createRound = async () => {
    if (!selectedRoom) return;
    const roundNumber = currentRound ? currentRound.round_number + 1 : 1;
    const { error } = await supabase.from('game_rounds').insert({
      room_id: selectedRoom.id,
      round_number: roundNumber,
      status: 'waiting',
    });
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
  };

  const [placingBet, setPlacingBet] = useState(false);

  const placeBet = async (choice: 'tai' | 'xiu') => {
    if (!currentRound || !user || !wallet || placingBet) return;
    const amount = parseInt(betAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Số điểm không hợp lệ", variant: "destructive" });
      return;
    }
    if (amount > wallet.balance) {
      toast({ title: "Không đủ điểm!", variant: "destructive" });
      return;
    }

    setPlacingBet(true);

    // Deduct from wallet/event balance
    const isEvent = selectedRoom?.mode === 'event';
    const balanceTable = isEvent ? 'game_event_balances' : 'game_wallets';
    const balanceFilter = isEvent
      ? { user_id: user.id, room_id: selectedRoom.id }
      : { user_id: user.id };

    const { error: walletError } = await supabase
      .from(balanceTable)
      .update({ balance: wallet.balance - amount })
      .match(balanceFilter);

    if (walletError) {
      toast({ title: "Lỗi", description: walletError.message, variant: "destructive" });
      setPlacingBet(false);
      return;
    }

    const { error } = await supabase.from('game_bets').insert({
      round_id: currentRound.id,
      user_id: user.id,
      bet_choice: choice,
      amount,
    });

    if (error) {
      // Refund on error
      await supabase.from(balanceTable).update({ balance: wallet.balance }).match(balanceFilter);
      toast({ title: "Lỗi", description: error.message?.includes('unique') ? "Bạn đã đặt cược rồi!" : error.message, variant: "destructive" });
    } else {
      toast({ title: `Bạn đã đặt ${amount.toLocaleString()} điểm vào ${choice === 'tai' ? 'TÀI' : 'XỈU'}!` });
    }
    setPlacingBet(false);
  };

  const rollDice = async () => {
    if (!currentRound) return;
    setRolling(true);
    const { data, error } = await supabase.functions.invoke('roll-dice', {
      body: { roundId: currentRound.id }
    });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    }
    setRolling(false);
  };

  const deleteRoom = async (roomId: string) => {
    const { error } = await supabase.from('game_rooms').delete().eq('id', roomId);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    if (selectedRoom?.id === roomId) setSelectedRoom(null);
  };

  // If admin/superadmin, show management view
  if (isAdmin || isSuperAdmin) {
    return <GameManagement />;
  }

  if (!selectedRoom) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-6 max-w-2xl">
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-2xl font-bold">🎲 Tài Xỉu</h1>
          </div>

          {wallet && (
            <Card className="mb-6 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
              <CardContent className="flex items-center gap-3 py-4">
                <Wallet className="h-6 w-6 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Số dư của bạn</p>
                  <p className="text-2xl font-bold text-primary">{wallet.balance?.toLocaleString()} điểm</p>
                </div>
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && (
            <div className="mb-6">
              {showCreateRoom ? (
                <Card>
                  <CardContent className="pt-4 space-y-3">
                    <Input
                      placeholder="Tên phòng chơi..."
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button onClick={createRoom} className="flex-1">Tạo phòng</Button>
                      <Button variant="outline" onClick={() => setShowCreateRoom(false)}>Hủy</Button>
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

          <div className="space-y-3">
            {rooms.length === 0 && (
              <p className="text-center text-muted-foreground py-8">Chưa có phòng chơi nào</p>
            )}
            {rooms.map((room) => (
              <Card
                key={room.id}
                className="cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => setSelectedRoom(room)}
              >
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
                            Event
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {room.is_finished ? '✅ Đã kết thúc' : room.status === 'waiting' ? '⏳ Đang chờ' : '🎮 Đang chơi'}
                      </p>
                    </div>
                  </div>
                  {isSuperAdmin && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); deleteRoom(room.id); }}
                    >
                      Xóa
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="h-dvh bg-background overflow-hidden flex flex-col">
      {/* Compact header bar */}
      <div className="flex flex-col shrink-0 border-b border-border">
        <div className="flex items-center justify-between px-2 py-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setSelectedRoom(null)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-bold truncate">🎲 {selectedRoom.name}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-primary/10 px-2.5 py-1 rounded-full shrink-0">
            <Wallet className="h-3.5 w-3.5 text-primary" />
            <span className="text-sm font-bold text-primary">
              {(!bowlOpened && frozenBalance !== null) ? frozenBalance.toLocaleString() : (wallet?.balance?.toLocaleString() || 0)}
            </span>
          </div>
        </div>
        <div className="px-2 pb-1">
          <span className="text-[11px] text-muted-foreground">
            Ván {currentRound?.round_number || '-'} • {
              currentRound?.status === 'waiting' ? '⏳ Chờ' :
              currentRound?.status === 'rolling' ? '🎲 Xóc...' :
              currentRound?.status === 'betting' ? '🟢 Cược' :
              currentRound?.status === 'revealing' ? '👀 Mở' :
              currentRound?.status === 'completed' ? '✅ Xong' :
              '⏳ Chờ'
            }
          </span>
        </div>
      </div>

      {/* Main content - fits in remaining space */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Dice plate - takes available space, scales down */}
        <div className="flex-1 flex items-center justify-center min-h-0 p-1">
          <div className="scale-[0.75] sm:scale-100 origin-center">
            <DicePlate
              dice1={currentRound?.dice1 ?? null}
              dice2={currentRound?.dice2 ?? null}
              dice3={currentRound?.dice3 ?? null}
              total={currentRound?.total ?? null}
              result={currentRound?.result ?? null}
              status={currentRound?.status ?? null}
              bettingEndsAt={currentRound?.betting_ends_at ?? null}
              isRotated={false}
              onRevealed={() => setBowlOpened(true)}
            />
          </div>
        </div>

        {/* Bottom controls - compact, no scroll needed */}
        <div className="shrink-0 border-t border-border px-3 py-2 space-y-2">
          {/* Bet result */}
          {(currentRound?.status === 'revealing' || currentRound?.status === 'completed') && myBet && myBet.won !== null && bowlOpened && (
            <div className={`rounded-lg p-2 text-center border ${myBet.won ? 'border-green-500 bg-green-500/5' : 'border-red-500 bg-red-500/5'}`}>
              {myBet.won ? (
                <div className="flex items-center justify-center gap-1.5">
                  <Trophy className="h-4 w-4 text-green-500" />
                  <span className="text-sm font-bold text-green-500">+{myBet.payout?.toLocaleString()}</span>
                </div>
              ) : (
                <p className="text-sm font-bold text-red-500">-{myBet.amount?.toLocaleString()} 😢</p>
              )}
            </div>
          )}

          {/* Betting area */}
          {currentRound?.status === 'betting' && !myBet && !placingBet && (
            <div className="space-y-2">
              <Input
                type="number"
                value={betAmount}
                onChange={(e) => setBetAmount(e.target.value)}
                placeholder="Điểm cược"
                className="h-9 text-sm"
              />
              <div className="flex gap-2">
                <Button
                  className="flex-1 h-11 text-sm bg-red-500 hover:bg-red-600 text-white"
                  onClick={() => setPendingBetChoice('tai')}
                >
                  🔴 TÀI (11-18)
                </Button>
                <Button
                  className="flex-1 h-11 text-sm bg-blue-500 hover:bg-blue-600 text-white"
                  onClick={() => setPendingBetChoice('xiu')}
                >
                  🔵 XỈU (3-10)
                </Button>
              </div>
            </div>
          )}

          {currentRound?.status === 'betting' && myBet && (
            <div className="rounded-lg p-2 text-center border border-primary/20 bg-primary/5">
              <p className="text-xs text-muted-foreground">
                Đã đặt <span className="font-bold text-foreground">{myBet.amount?.toLocaleString()}</span> vào{' '}
                <span className={`font-bold ${myBet.bet_choice === 'tai' ? 'text-red-500' : 'text-blue-500'}`}>
                  {myBet.bet_choice === 'tai' ? 'TÀI' : 'XỈU'}
                </span>
              </p>
            </div>
          )}

          {/* Superadmin controls */}
          {isSuperAdmin && (
            <div className="flex gap-2 items-center">
              {(!currentRound || currentRound.status === 'completed') && (
                <Button onClick={createRound} size="sm" className="text-xs flex-1">
                  🎲 Ván {(currentRound?.round_number || 0) + 1}
                </Button>
              )}
              {currentRound?.status === 'waiting' && (
                <Button onClick={rollDice} disabled={rolling} size="sm" className="text-xs flex-1 bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white">
                  {rolling ? 'Đang xóc...' : '🎲 XÓC'}
                </Button>
              )}
              {allBets.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  <span className="text-red-500">T:{allBets.filter(b => b.bet_choice === 'tai').reduce((s, b) => s + b.amount, 0)}</span>
                  {' · '}
                  <span className="text-blue-500">X:{allBets.filter(b => b.bet_choice === 'xiu').reduce((s, b) => s + b.amount, 0)}</span>
                </span>
              )}
            </div>
          )}

          {!currentRound && !isSuperAdmin && (
            <p className="text-xs text-muted-foreground text-center">⏳ Chờ nhà cái...</p>
          )}
        </div>
      </div>
    </div>

      {/* Confirm bet dialog */}
      {!!pendingBetChoice && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center">
          <div className="fixed inset-0 bg-black/30" onClick={() => setPendingBetChoice(null)} />
          <div className="relative bg-background border rounded-lg p-6 shadow-lg max-w-sm w-[90%] z-10">
            <h2 className="text-lg font-semibold mb-2">Xác nhận đặt cược</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Bạn có chắc muốn đặt <strong className="text-foreground">{parseInt(betAmount).toLocaleString()} điểm</strong> vào{' '}
              <strong className={pendingBetChoice === 'tai' ? 'text-red-500' : 'text-blue-500'}>
                {pendingBetChoice === 'tai' ? 'TÀI' : 'XỈU'}
              </strong>? Bạn không thể thay đổi sau khi đặt.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPendingBetChoice(null)}>Hủy</Button>
              <Button size="sm" onClick={() => {
                if (pendingBetChoice) {
                  placeBet(pendingBetChoice);
                  setPendingBetChoice(null);
                }
              }}>Đồng ý đặt cược</Button>
            </div>
          </div>
        </div>
      )}
      {user && (
        <>
          <GameLeaderboard roomId={selectedRoom?.mode === 'event' ? selectedRoom.id : undefined} />
          <GameChat userId={user.id} userName={profileName} roomId={selectedRoom?.id} />
        </>
      )}
      {showEventResult && user && selectedRoom?.mode === 'event' && (
        <GameEventResult
          roomId={selectedRoom.id}
          userId={user.id}
          roomName={selectedRoom.name}
        />
      )}
    </>
  );
};

export default Game;
