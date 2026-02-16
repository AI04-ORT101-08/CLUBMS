import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// 28 slots total: 15x5k, 7x10k, 3x20k, 2xMiễn quỹ, 1x500k
const PRIZES = [
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "20.000đ", value: 20000, color: "#F59E0B", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "Miễn quỹ", value: -1, color: "#10B981", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "500.000đ", value: 500000, color: "#EF4444", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "20.000đ", value: 20000, color: "#F59E0B", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "Miễn quỹ", value: -1, color: "#10B981", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
  { label: "10.000đ", value: 10000, color: "#8B5CF6", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#3B82F6", textColor: "#fff" },
  { label: "20.000đ", value: 20000, color: "#F59E0B", textColor: "#fff" },
  { label: "5.000đ", value: 5000, color: "#06B6D4", textColor: "#fff" },
];

const TOTAL_SLOTS = PRIZES.length;
const SLOT_ANGLE = 360 / TOTAL_SLOTS;

// Rigged probability: pick which prize TYPE wins, then find a matching slot
function pickRiggedSlotIndex(): number {
  const rand = Math.random() * 100;
  let prizeValue: number;

  if (rand < 0.01) {
    prizeValue = 500000; // 0.01%
  } else if (rand < 0.01 + 0.98) {
    prizeValue = -1; // Miễn quỹ 0.98%
  } else if (rand < 0.01 + 0.98 + 10) {
    prizeValue = 20000; // 10%
  } else if (rand < 0.01 + 0.98 + 10 + 15) {
    prizeValue = 10000; // 15%
  } else {
    prizeValue = 5000; // ~74.01%
  }

  // Find all slots with this prize
  const matchingIndices = PRIZES
    .map((p, i) => (p.value === prizeValue ? i : -1))
    .filter((i) => i !== -1);

  return matchingIndices[Math.floor(Math.random() * matchingIndices.length)];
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
  const [wonPrize, setWonPrize] = useState<typeof PRIZES[0] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!roomId || !user) return;
    const fetchWinners = async () => {
      const { data } = await supabase
        .from("game_event_winners")
        .select("*")
        .eq("room_id", roomId)
        .order("rank", { ascending: true });

      if (data) {
        const userIds = data.map((w) => w.user_id);
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", userIds);
        const profileMap = new Map(
          profiles?.map((p) => [p.id, p.full_name]) || []
        );
        const enriched = data.map((w) => ({
          ...w,
          full_name: profileMap.get(w.user_id) || "Unknown",
        }));
        setWinners(enriched);

        const myWin = enriched.find((w) => w.user_id === user.id);
        if (myWin) {
          setIsWinner(true);
          setMyRank(myWin.rank);
        }
      }
    };
    fetchWinners();
  }, [roomId, user]);

  // Draw wheel on canvas
  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 4;

    ctx.clearRect(0, 0, size, size);

    PRIZES.forEach((prize, i) => {
      const startAngle = (i * SLOT_ANGLE * Math.PI) / 180 - Math.PI / 2;
      const endAngle = ((i + 1) * SLOT_ANGLE * Math.PI) / 180 - Math.PI / 2;

      // Draw slice
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = prize.color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Draw text
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + (endAngle - startAngle) / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = prize.textColor;
      ctx.font = `bold ${size < 300 ? 8 : 10}px sans-serif`;
      ctx.fillText(prize.label, radius - 12, 3);
      ctx.restore();
    });

    // Center circle
    ctx.beginPath();
    ctx.arc(center, center, radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#1a1a2e";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, []);

  useEffect(() => {
    drawWheel();
  }, [drawWheel]);

  const spin = () => {
    if (spinning || hasSpun) return;
    setSpinning(true);
    setWonPrize(null);

    const winIndex = pickRiggedSlotIndex();
    // Calculate target angle: the winning slot should land at the top (pointer position)
    // Pointer is at top (0°), slot center is at winIndex * SLOT_ANGLE
    const targetSlotAngle = winIndex * SLOT_ANGLE + SLOT_ANGLE / 2;
    // We need to rotate so this slot is at top: 360 - targetSlotAngle
    const stopAngle = 360 - targetSlotAngle;
    // Add multiple full rotations for visual effect
    const fullSpins = 5 + Math.floor(Math.random() * 3);
    const totalRotation = fullSpins * 360 + stopAngle;

    setRotation((prev) => prev + totalRotation);

    setTimeout(() => {
      setSpinning(false);
      setHasSpun(true);
      setWonPrize(PRIZES[winIndex]);
    }, 5000);
  };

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
          <h1 className="text-2xl font-bold">🎡 Vòng quay may mắn</h1>
          {isWinner ? (
            <p className="text-primary font-medium">
              Chúc mừng! Bạn đứng hạng {myRank} 🏆
            </p>
          ) : (
            <p className="text-muted-foreground">
              Danh sách người thắng cuộc
            </p>
          )}
        </div>

        {/* Lucky wheel */}
        {isWinner && (
          <div className="flex flex-col items-center gap-4">
            {/* Pointer */}
            <div className="relative">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10">
                <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-red-500 drop-shadow-lg" />
              </div>

              {/* Wheel */}
              <div
                className="rounded-full shadow-2xl border-4 border-foreground/10"
                style={{
                  width: 280,
                  height: 280,
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning
                    ? "transform 5s cubic-bezier(0.17, 0.67, 0.12, 0.99)"
                    : "none",
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={280}
                  height={280}
                  className="rounded-full"
                />
              </div>
            </div>

            {/* Spin button */}
            {!hasSpun && (
              <Button
                onClick={spin}
                disabled={spinning}
                size="lg"
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-lg px-8"
              >
                {spinning ? "Đang quay..." : "🎰 QUAY!"}
              </Button>
            )}

            {/* Prize result */}
            <AnimatePresence>
              {wonPrize && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.5, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className="w-full"
                >
                  <Card className="border-2 border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-transparent">
                    <CardContent className="pt-6 text-center space-y-2">
                      <p className="text-4xl">🎉</p>
                      <p className="text-sm text-muted-foreground">
                        Bạn đã trúng
                      </p>
                      <p className="text-3xl font-bold text-amber-500">
                        {wonPrize.label}
                      </p>
                      {wonPrize.value === -1 && (
                        <p className="text-sm text-emerald-500 font-medium">
                          Bạn được miễn đóng quỹ! 🎊
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Winners list */}
        <Card>
          <CardContent className="pt-4 space-y-2">
            <p className="text-sm font-bold mb-2">
              🏆 Bảng xếp hạng người thắng
            </p>
            {winners.map((w) => (
              <motion.div
                key={w.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: w.rank * 0.1 }}
                className={`flex items-center gap-3 p-2.5 rounded-lg border ${
                  w.user_id === user?.id
                    ? "border-primary bg-primary/10"
                    : "bg-muted/30"
                }`}
              >
                <span className="text-lg w-8 text-center">
                  {w.rank === 1
                    ? "🥇"
                    : w.rank === 2
                    ? "🥈"
                    : w.rank === 3
                    ? "🥉"
                    : `#${w.rank}`}
                </span>
                <span className="flex-1 font-medium text-sm truncate">
                  {w.full_name} {w.user_id === user?.id ? "(Bạn)" : ""}
                </span>
                <span className="text-sm font-bold text-primary">
                  {w.final_balance?.toLocaleString()}
                </span>
              </motion.div>
            ))}
          </CardContent>
        </Card>

        <Button
          variant="outline"
          className="w-full"
          onClick={() => navigate("/game")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
        </Button>
      </div>
    </div>
  );
};

export default LuckyWheel;
