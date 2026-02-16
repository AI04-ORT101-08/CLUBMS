import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, X, Crown } from "lucide-react";

interface LeaderboardEntry {
  user_id: string;
  balance: number;
  full_name: string;
}

const GameLeaderboard = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLeaderboard = async () => {
    setLoading(true);
    const { data: wallets } = await supabase
      .from('game_wallets')
      .select('user_id, balance')
      .order('balance', { ascending: false })
      .limit(20);

    if (wallets && wallets.length > 0) {
      const userIds = wallets.map(w => w.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
      setLeaderboard(wallets.map(w => ({
        user_id: w.user_id,
        balance: w.balance,
        full_name: profileMap.get(w.user_id) || 'Unknown',
      })));
    }
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) fetchLeaderboard();
  }, [isOpen]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-[4.5rem] z-50 h-12 w-12 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-lg hover:bg-amber-600 transition"
      >
        <Trophy className="h-5 w-5" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-[4.5rem] z-50 w-72 h-80 bg-background border rounded-lg shadow-xl flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b shrink-0">
        <span className="text-sm font-bold">🏆 Bảng xếp hạng</span>
        <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {loading ? (
          <p className="text-xs text-muted-foreground text-center py-4">Đang tải...</p>
        ) : leaderboard.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">Chưa có dữ liệu</p>
        ) : (
          <div className="space-y-1">
            {leaderboard.map((entry, index) => (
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GameLeaderboard;
