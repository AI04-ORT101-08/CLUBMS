import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Wallet, Trophy, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { useIsMobile } from "@/hooks/use-mobile";
import GameManagement from "@/components/GameManagement";

const DiceIcon = ({ value, rolling }: { value: number | null; rolling: boolean }) => {
  const icons = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];
  const Icon = value && !rolling ? icons[value - 1] : Dice1;

  return (
    <div className={`p-3 bg-card rounded-xl border-2 border-primary/30 shadow-lg ${rolling ? 'animate-bounce' : 'animate-fade-in'}`}>
      <Icon className={`h-12 w-12 sm:h-16 sm:w-16 text-primary ${rolling ? 'animate-spin' : ''}`} />
    </div>
  );
};

const Game = () => {
  const { user, isSuperAdmin, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [isPortrait, setIsPortrait] = useState(false);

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
  // Detect portrait orientation on mobile
  useEffect(() => {
    if (!isMobile) return;
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, [isMobile]);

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

  

  // Fetch wallet
  useEffect(() => {
    if (!user) return;
    const fetchWallet = async () => {
      const { data } = await supabase
        .from('game_wallets')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!data) {
        await supabase.from('game_wallets').insert({ user_id: user.id, balance: 1000 });
        const { data: newWallet } = await supabase
          .from('game_wallets')
          .select('*')
          .eq('user_id', user.id)
          .single();
        setWallet(newWallet);
      } else {
        setWallet(data);
      }
    };
    fetchWallet();

    const channel = supabase
      .channel('wallet-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_wallets', filter: `user_id=eq.${user.id}` }, (payload: any) => {
        setWallet(payload.new);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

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
    });
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
  };

  const placeBet = async (choice: 'tai' | 'xiu') => {
    if (!currentRound || !user || !wallet) return;
    const amount = parseInt(betAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Số điểm không hợp lệ", variant: "destructive" });
      return;
    }
    if (amount > wallet.balance) {
      toast({ title: "Không đủ điểm!", variant: "destructive" });
      return;
    }

    // Deduct from wallet
    const { error: walletError } = await supabase
      .from('game_wallets')
      .update({ balance: wallet.balance - amount })
      .eq('user_id', user.id);

    if (walletError) {
      toast({ title: "Lỗi", description: walletError.message, variant: "destructive" });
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
      await supabase.from('game_wallets').update({ balance: wallet.balance }).eq('user_id', user.id);
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Đã đặt ${amount} điểm vào ${choice === 'tai' ? 'TÀI' : 'XỈU'}!` });
    }
  };

  const rollDice = async () => {
    if (!currentRound) return;
    setRolling(true);
    const { data, error } = await supabase.functions.invoke('roll-dice', {
      body: { roundId: currentRound.id }
    });
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      setRolling(false);
    }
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

  const landscapeStyle = isMobile && isPortrait ? {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    width: '100vh',
    height: '100vw',
    transform: 'rotate(90deg)',
    transformOrigin: 'top left',
    marginLeft: '100vw',
    zIndex: 9999,
    overflow: 'auto',
  } : {};

  if (!selectedRoom) {
    return (
      <div style={landscapeStyle} className="min-h-screen bg-background">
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
                      🎲
                    </div>
                    <div>
                      <p className="font-semibold">{room.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {room.status === 'waiting' ? '⏳ Đang chờ' : '🎮 Đang chơi'}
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
    <div style={landscapeStyle} className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto px-4 py-6 max-w-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <Button variant="ghost" size="icon" onClick={() => setSelectedRoom(null)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">🎲 {selectedRoom.name}</h1>
            <p className="text-xs text-muted-foreground">
              Ván {currentRound?.round_number || '-'} • {
                currentRound?.status === 'betting' ? '🟢 Đang đặt cược' :
                currentRound?.status === 'rolling' ? '🎲 Đang lắc...' :
                currentRound?.status === 'completed' ? '✅ Hoàn thành' :
                '⏳ Chờ ván mới'
              }
            </p>
          </div>
        </div>

        {/* Wallet */}
        <Card className="mb-4 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="flex items-center gap-3 py-3">
            <Wallet className="h-5 w-5 text-primary" />
            <span className="font-bold text-primary">{wallet?.balance?.toLocaleString() || 0} điểm</span>
          </CardContent>
        </Card>

        {/* Dice display */}
        <Card className="mb-4">
          <CardContent className="flex flex-col items-center gap-4 py-6">
            <div className="flex gap-4">
              <DiceIcon value={currentRound?.dice1} rolling={rolling} />
              <DiceIcon value={currentRound?.dice2} rolling={rolling} />
              <DiceIcon value={currentRound?.dice3} rolling={rolling} />
            </div>
            {currentRound?.status === 'completed' && (
              <div className="text-center animate-fade-in">
                <p className="text-3xl font-bold">{currentRound.total}</p>
                <p className={`text-xl font-bold ${currentRound.result === 'tai' ? 'text-red-500' : 'text-blue-500'}`}>
                  {currentRound.result === 'tai' ? '🔴 TÀI' : '🔵 XỈU'}
                </p>
              </div>
            )}
            {rolling && (
              <p className="text-muted-foreground animate-pulse">Đang lắc xúc xắc...</p>
            )}
          </CardContent>
        </Card>

        {/* Bet result */}
        {currentRound?.status === 'completed' && myBet && (
          <Card className={`mb-4 border-2 ${myBet.won ? 'border-green-500 bg-green-500/5' : 'border-red-500 bg-red-500/5'}`}>
            <CardContent className="py-4 text-center">
              {myBet.won ? (
                <div className="flex items-center justify-center gap-2">
                  <Trophy className="h-6 w-6 text-green-500" />
                  <span className="text-lg font-bold text-green-500">Thắng +{myBet.payout?.toLocaleString()} điểm!</span>
                </div>
              ) : (
                <p className="text-lg font-bold text-red-500">Thua -{myBet.amount?.toLocaleString()} điểm 😢</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Betting area */}
        {currentRound?.status === 'betting' && !myBet && (
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="text-base">Đặt cược</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  value={betAmount}
                  onChange={(e) => setBetAmount(e.target.value)}
                  placeholder="Số điểm"
                  className="flex-1"
                />
                <span className="text-sm text-muted-foreground">điểm</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  className="h-16 text-lg bg-red-500 hover:bg-red-600 text-white"
                  onClick={() => placeBet('tai')}
                >
                  🔴 TÀI<br /><span className="text-xs opacity-80">11-18</span>
                </Button>
                <Button
                  className="h-16 text-lg bg-blue-500 hover:bg-blue-600 text-white"
                  onClick={() => placeBet('xiu')}
                >
                  🔵 XỈU<br /><span className="text-xs opacity-80">3-10</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {currentRound?.status === 'betting' && myBet && (
          <Card className="mb-4 border-primary/20">
            <CardContent className="py-4 text-center">
              <p className="text-muted-foreground">Đã đặt <span className="font-bold text-foreground">{myBet.amount} điểm</span> vào <span className={`font-bold ${myBet.bet_choice === 'tai' ? 'text-red-500' : 'text-blue-500'}`}>{myBet.bet_choice === 'tai' ? 'TÀI' : 'XỈU'}</span></p>
              <p className="text-sm text-muted-foreground mt-1">Đang chờ nhà cái lắc...</p>
            </CardContent>
          </Card>
        )}

        {/* Superadmin controls */}
        {isSuperAdmin && (
          <Card className="mb-4 border-yellow-500/30 bg-yellow-500/5">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                👑 Nhà cái
                {isSuperAdmin && allBets.length > 0 && (
                  <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                    {allBets.length} lượt cược
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(!currentRound || currentRound.status === 'completed') && (
                <Button onClick={createRound} className="w-full">
                  🎲 Tạo ván mới (Ván {(currentRound?.round_number || 0) + 1})
                </Button>
              )}
              {currentRound?.status === 'betting' && (
                <Button onClick={rollDice} disabled={rolling} className="w-full bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white">
                  {rolling ? 'Đang lắc...' : '🎲 LẮC XÚC XẮC'}
                </Button>
              )}
              {isSuperAdmin && allBets.length > 0 && (
                <div className="space-y-1 text-sm">
                  <p className="font-medium text-muted-foreground">Cược hiện tại:</p>
                  <div className="flex gap-4">
                    <span className="text-red-500">🔴 TÀI: {allBets.filter(b => b.bet_choice === 'tai').reduce((s, b) => s + b.amount, 0)} đ</span>
                    <span className="text-blue-500">🔵 XỈU: {allBets.filter(b => b.bet_choice === 'xiu').reduce((s, b) => s + b.amount, 0)} đ</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {!currentRound && !isSuperAdmin && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              ⏳ Đang chờ nhà cái tạo ván mới...
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Game;
