import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const PRIZES = [
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "20.000đ", value: 20000, bg: "#F59E0B" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "Miễn quỹ", value: -1, bg: "#10B981" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "500.000đ", value: 500000, bg: "#EF4444" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "20.000đ", value: 20000, bg: "#F59E0B" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "Miễn quỹ", value: -1, bg: "#10B981" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
  { label: "10.000đ", value: 10000, bg: "#8B5CF6" },
  { label: "5.000đ", value: 5000, bg: "#06B6D4" },
  { label: "20.000đ", value: 20000, bg: "#F59E0B" },
  { label: "5.000đ", value: 5000, bg: "#3B82F6" },
];

const TOTAL = PRIZES.length;
const SLICE_DEG = 360 / TOTAL;

function pickRiggedSlotIndex(): number {
  const rand = Math.random() * 100;
  let prizeValue: number;
  if (rand < 0.01) prizeValue = 500000;
  else if (rand < 0.99) prizeValue = -1;
  else if (rand < 10.99) prizeValue = 20000;
  else if (rand < 25.99) prizeValue = 10000;
  else prizeValue = 5000;

  const matching = PRIZES.map((p, i) => (p.value === prizeValue ? i : -1)).filter(i => i !== -1);
  return matching[Math.floor(Math.random() * matching.length)];
}

function WheelSVG({ size }: { size: number }) {
  const center = size / 2;
  const radius = center - 2;

  const slices = PRIZES.map((prize, i) => {
    const startAngle = (i * SLICE_DEG - 90) * (Math.PI / 180);
    const endAngle = ((i + 1) * SLICE_DEG - 90) * (Math.PI / 180);
    const x1 = center + radius * Math.cos(startAngle);
    const y1 = center + radius * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(endAngle);
    const y2 = center + radius * Math.sin(endAngle);
    const largeArc = SLICE_DEG > 180 ? 1 : 0;
    const path = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    const midAngle = ((i + 0.5) * SLICE_DEG - 90) * (Math.PI / 180);
    const textR = radius * 0.7;
    const tx = center + textR * Math.cos(midAngle);
    const ty = center + textR * Math.sin(midAngle);
    const textRotation = (i + 0.5) * SLICE_DEG;

    return (
      <g key={i}>
        <path d={path} fill={prize.bg} stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
        <text x={tx} y={ty} fill="white" fontSize={size < 300 ? "7" : "9"} fontWeight="bold"
          textAnchor="middle" dominantBaseline="central"
          transform={`rotate(${textRotation}, ${tx}, ${ty})`}>
          {prize.label}
        </text>
      </g>
    );
  });

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {slices}
      <circle cx={center} cy={center} r={radius * 0.1} fill="#1a1a2e" stroke="white" strokeWidth="2" />
    </svg>
  );
}

const LuckyWheel = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const roomId = searchParams.get("room");
  const [winners, setWinners] = useState<any[]>([]);
  const [isWinner, setIsWinner] = useState(false);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [hasSpun, setHasSpun] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState<{ label: string; value: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId || !user) return;
    const init = async () => {
      // Fetch winners
      const { data } = await supabase
        .from("game_event_winners")
        .select("*")
        .eq("room_id", roomId)
        .order("rank", { ascending: true });
      if (data) {
        const userIds = data.map(w => w.user_id);
        const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", userIds);
        const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
        const enriched = data.map(w => ({ ...w, full_name: profileMap.get(w.user_id) || "Unknown" }));
        setWinners(enriched);
        const myWin = enriched.find(w => w.user_id === user.id);
        if (myWin) { setIsWinner(true); setMyRank(myWin.rank); }
      }

      // Check if user already spun
      const { data: existing } = await supabase
        .from("game_spin_results")
        .select("*")
        .eq("room_id", roomId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (existing) {
        setHasSpun(true);
        setWonPrize({ label: existing.prize_label, value: existing.prize_value });
      }

      setLoading(false);
    };
    init();
  }, [roomId, user]);

  const spin = async () => {
    if (spinning || hasSpun || !user || !roomId) return;
    setSpinning(true);
    setWonPrize(null);

    const winIndex = pickRiggedSlotIndex();
    const prize = PRIZES[winIndex];
    const targetAngle = winIndex * SLICE_DEG + SLICE_DEG / 2;
    const stopAngle = 360 - targetAngle;
    const fullSpins = 5 + Math.floor(Math.random() * 3);
    const totalRotation = fullSpins * 360 + stopAngle;

    setRotation(prev => prev + totalRotation);

    setTimeout(async () => {
      // Save result to database
      await supabase.from("game_spin_results").insert({
        room_id: roomId,
        user_id: user.id,
        prize_label: prize.label,
        prize_value: prize.value,
      });

      setSpinning(false);
      setHasSpun(true);
      setWonPrize(prize);
    }, 5000);
  };

  const wheelSize = 280;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground animate-pulse">Đang tải...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, delay: 0.2 }}>
            <Trophy className="h-16 w-16 text-amber-500 mx-auto" />
          </motion.div>
          <h1 className="text-2xl font-bold">🎡 Vòng quay may mắn</h1>
          {isWinner ? (
            <p className="text-primary font-medium">Chúc mừng! Bạn đứng hạng {myRank} 🏆</p>
          ) : (
            <p className="text-muted-foreground">Danh sách người thắng cuộc</p>
          )}
        </div>

        {isWinner && (
          <div className="flex flex-col items-center gap-4">
            <div className="relative" style={{ width: wheelSize, height: wheelSize + 24 }}>
              <div className="absolute top-0 left-1/2 -translate-x-1/2 z-10">
                <div className="w-0 h-0" style={{
                  borderLeft: "12px solid transparent", borderRight: "12px solid transparent",
                  borderTop: "22px solid #EF4444", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.3))",
                }} />
              </div>
              <div className="absolute top-6 left-0 rounded-full overflow-hidden shadow-2xl"
                style={{
                  width: wheelSize, height: wheelSize,
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? "transform 5s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : "none",
                }}>
                <WheelSVG size={wheelSize} />
              </div>
            </div>

            {!hasSpun && (
              <Button onClick={spin} disabled={spinning} size="lg"
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-lg px-8">
                {spinning ? "Đang quay..." : "🎰 QUAY!"}
              </Button>
            )}

            <AnimatePresence>
              {wonPrize && !spinning && (
                <motion.div initial={{ opacity: 0, scale: 0.5, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="w-full">
                  <Card className="border-2 border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-transparent">
                    <CardContent className="pt-6 text-center space-y-2">
                      <p className="text-4xl">🎉</p>
                      <p className="text-sm text-muted-foreground">Bạn đã trúng</p>
                      <p className="text-3xl font-bold text-amber-500">{wonPrize.label}</p>
                      {wonPrize.value === -1 && (
                        <p className="text-sm text-emerald-500 font-medium">Bạn được miễn đóng quỹ! 🎊</p>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <Card>
          <CardContent className="pt-4 space-y-2">
            <p className="text-sm font-bold mb-2">🏆 Bảng xếp hạng người thắng</p>
            {winners.map(w => (
              <motion.div key={w.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: w.rank * 0.1 }}
                className={`flex items-center gap-3 p-2.5 rounded-lg border ${w.user_id === user?.id ? "border-primary bg-primary/10" : "bg-muted/30"}`}>
                <span className="text-lg w-8 text-center">
                  {w.rank === 1 ? "🥇" : w.rank === 2 ? "🥈" : w.rank === 3 ? "🥉" : `#${w.rank}`}
                </span>
                <span className="flex-1 font-medium text-sm truncate">{w.full_name} {w.user_id === user?.id ? "(Bạn)" : ""}</span>
                <span className="text-sm font-bold text-primary">{w.final_balance?.toLocaleString()}</span>
              </motion.div>
            ))}
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" onClick={() => navigate("/game")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
        </Button>
      </div>
    </div>
  );
};

export default LuckyWheel;
