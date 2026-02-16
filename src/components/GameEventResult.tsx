import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, Crown, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface GameEventResultProps {
  roomId: string;
  userId: string;
  roomName: string;
}

interface RankEntry {
  user_id: string;
  balance: number;
  full_name: string;
}

const GameEventResult = ({ roomId, userId, roomName }: GameEventResultProps) => {
  const navigate = useNavigate();
  const [rankings, setRankings] = useState<RankEntry[]>([]);
  const [winners, setWinners] = useState<{ user_id: string; rank: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      // Fetch all event balances for ranking
      const { data: balances } = await supabase
        .from('game_event_balances')
        .select('user_id, balance')
        .eq('room_id', roomId)
        .order('balance', { ascending: false });

      // Fetch winners
      const { data: winnersData } = await supabase
        .from('game_event_winners')
        .select('user_id, rank')
        .eq('room_id', roomId);

      if (balances && balances.length > 0) {
        const userIds = balances.map(b => b.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', userIds);
        const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        setRankings(balances.map(b => ({
          user_id: b.user_id,
          balance: b.balance,
          full_name: profileMap.get(b.user_id) || 'Unknown',
        })));
      }

      setWinners(winnersData || []);
      setLoading(false);
    };
    fetch();
  }, [roomId]);

  const myRank = rankings.findIndex(r => r.user_id === userId) + 1;
  const myBalance = rankings.find(r => r.user_id === userId)?.balance ?? 0;
  const isWinner = winners.some(w => w.user_id === userId);
  const myWinnerRank = winners.find(w => w.user_id === userId)?.rank;

  if (loading) {
    return (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60">
        <div className="text-white text-lg animate-pulse">Đang tải kết quả...</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 p-4">
      <div className="bg-background border rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
        {/* Header */}
        <div className={`p-6 text-center ${isWinner ? 'bg-gradient-to-b from-amber-500/20 to-transparent' : 'bg-gradient-to-b from-muted/50 to-transparent'}`}>
          {isWinner ? (
            <>
              <div className="flex justify-center mb-3">
                <div className="h-16 w-16 rounded-full bg-amber-500/20 flex items-center justify-center">
                  <Crown className="h-8 w-8 text-amber-500" />
                </div>
              </div>
              <h2 className="text-xl font-bold text-amber-500 mb-1">🎉 Chúc mừng!</h2>
              <p className="text-sm text-muted-foreground">Bạn đã chiến thắng!</p>
            </>
          ) : (
            <>
              <div className="flex justify-center mb-3">
                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                  <Star className="h-8 w-8 text-muted-foreground" />
                </div>
              </div>
              <h2 className="text-xl font-bold mb-1">Kết thúc Event</h2>
              <p className="text-sm text-muted-foreground">{roomName}</p>
            </>
          )}
        </div>

        {/* My stats */}
        <div className="px-6 pb-4">
          <div className={`rounded-xl p-4 text-center border ${isWinner ? 'border-amber-500/30 bg-amber-500/5' : 'border-border bg-muted/30'}`}>
            <p className="text-xs text-muted-foreground mb-1">Số điểm của bạn</p>
            <p className="text-3xl font-bold text-primary">{myBalance.toLocaleString()}</p>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <Trophy className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm">
                Bạn đang ở <span className="font-bold text-foreground">Top {myRank}</span>
                {isWinner && myWinnerRank && (
                  <span className="text-amber-500 font-bold"> • Hạng {myWinnerRank}</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Top rankings preview */}
        <div className="px-6 pb-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">Bảng xếp hạng</p>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {rankings.slice(0, 10).map((entry, index) => {
              const entryIsWinner = winners.some(w => w.user_id === entry.user_id);
              return (
                <div
                  key={entry.user_id}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                    entry.user_id === userId ? 'bg-primary/10 border border-primary/30 font-bold' :
                    entryIsWinner ? 'bg-amber-500/5 border border-amber-500/20' :
                    'bg-muted/20'
                  }`}
                >
                  <span className="w-5 text-center font-bold shrink-0">
                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`}
                  </span>
                  <span className="flex-1 truncate">{entry.full_name}</span>
                  {entryIsWinner && <Crown className="h-3 w-3 text-amber-500 shrink-0" />}
                  <span className="font-bold shrink-0">{entry.balance.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action button */}
        <div className="px-6 pb-6">
          {isWinner ? (
            <Button
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
              onClick={() => navigate(`/lucky-wheel?room=${roomId}`)}
            >
              🎡 Đến Vòng quay may mắn
            </Button>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => window.history.back()}>
              Quay lại
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default GameEventResult;
