import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

const LuckyWheel = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const roomId = searchParams.get('room');
  const [winners, setWinners] = useState<any[]>([]);
  const [isWinner, setIsWinner] = useState(false);
  const [myRank, setMyRank] = useState<number | null>(null);

  useEffect(() => {
    if (!roomId || !user) return;
    const fetchWinners = async () => {
      const { data } = await supabase
        .from('game_event_winners')
        .select('*')
        .eq('room_id', roomId)
        .order('rank', { ascending: true });

      if (data) {
        const userIds = data.map(w => w.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', userIds);
        const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        const enriched = data.map(w => ({ ...w, full_name: profileMap.get(w.user_id) || 'Unknown' }));
        setWinners(enriched);

        const myWin = enriched.find(w => w.user_id === user.id);
        if (myWin) {
          setIsWinner(true);
          setMyRank(myWin.rank);
        }
      }
    };
    fetchWinners();
  }, [roomId, user]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
          >
            <Trophy className="h-16 w-16 text-amber-500 mx-auto" />
          </motion.div>
          <h1 className="text-2xl font-bold">🎉 Vòng quay may mắn</h1>
          {isWinner ? (
            <p className="text-primary font-medium">
              Chúc mừng! Bạn đứng hạng {myRank} 🏆
            </p>
          ) : (
            <p className="text-muted-foreground">Danh sách người thắng cuộc</p>
          )}
        </div>

        {/* Placeholder wheel */}
        {isWinner && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-8 text-center"
          >
            <p className="text-4xl mb-2">🎡</p>
            <p className="text-sm text-muted-foreground">Vòng quay sẽ được cập nhật sớm!</p>
          </motion.div>
        )}

        {/* Winners list */}
        <Card>
          <CardContent className="pt-4 space-y-2">
            <p className="text-sm font-bold mb-2">🏆 Bảng xếp hạng người thắng</p>
            {winners.map((w) => (
              <motion.div
                key={w.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: w.rank * 0.1 }}
                className={`flex items-center gap-3 p-2.5 rounded-lg border ${
                  w.user_id === user?.id ? 'border-primary bg-primary/10' : 'bg-muted/30'
                }`}
              >
                <span className="text-lg w-8 text-center">
                  {w.rank === 1 ? '🥇' : w.rank === 2 ? '🥈' : w.rank === 3 ? '🥉' : `#${w.rank}`}
                </span>
                <span className="flex-1 font-medium text-sm truncate">
                  {w.full_name} {w.user_id === user?.id ? '(Bạn)' : ''}
                </span>
                <span className="text-sm font-bold text-primary">{w.final_balance?.toLocaleString()}</span>
              </motion.div>
            ))}
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" onClick={() => navigate('/game')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
        </Button>
      </div>
    </div>
  );
};

export default LuckyWheel;
