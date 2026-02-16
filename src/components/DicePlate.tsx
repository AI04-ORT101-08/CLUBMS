import { useState, useEffect, useRef, useCallback } from "react";
import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6 } from "lucide-react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";

const diceIcons = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

interface DicePlateProps {
  dice1: number | null;
  dice2: number | null;
  dice3: number | null;
  total: number | null;
  result: string | null;
  status: string | null;
  bettingEndsAt: string | null;
  onBettingTimeLeft?: (seconds: number) => void;
  onRevealed?: () => void;
  isRotated?: boolean;
}

const DiceFace = ({ value }: { value: number | null }) => {
  const Icon = value ? diceIcons[value - 1] : Dice1;
  return (
    <div className="bg-white rounded-lg shadow-md p-1.5 border border-gray-200">
      <Icon className="h-8 w-8 sm:h-10 sm:w-10 text-red-600" />
    </div>
  );
};

const DicePlate = ({ dice1, dice2, dice3, total, result, status, bettingEndsAt, onBettingTimeLeft, onRevealed, isRotated }: DicePlateProps) => {
  const [bowlLifted, setBowlLifted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const bowlY = useMotionValue(0);
  const bowlScale = useTransform(bowlY, [-120, 0], [0.8, 1]);
  const bowlOpacity = useTransform(bowlY, [-120, -60, 0], [0.3, 0.7, 1]);
  const constraintsRef = useRef(null);
  const hasRevealed = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);

  const isRolling = status === 'rolling';
  const isBetting = status === 'betting';
  const isRevealing = status === 'revealing';
  const isCompleted = status === 'completed';
  
  // Bowl is shown during rolling, betting, and revealing (until lifted)
  const showBowl = isRolling || isBetting || ((isRevealing || isCompleted) && !bowlLifted);
  // Can only drag during revealing or completed
  const canDrag = isRevealing || isCompleted;
  // Show dice only when bowl is lifted
  const showDice = bowlLifted;

  // Countdown timer for betting phase
  useEffect(() => {
    if (!isBetting || !bettingEndsAt) return;
    
    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((new Date(bettingEndsAt).getTime() - Date.now()) / 1000));
      setTimeLeft(remaining);
      onBettingTimeLeft?.(remaining);
    };
    
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [isBetting, bettingEndsAt, onBettingTimeLeft]);

  // Reset bowl when new round starts
  useEffect(() => {
    if (status === 'waiting' || status === 'rolling') {
      setBowlLifted(false);
      hasRevealed.current = false;
      animate(bowlY, 0, { duration: 0 });
    }
  }, [status, bowlY]);

  const handleDragEnd = useCallback((_: any, info: { offset: { x: number; y: number } }) => {
    if (info.offset.y < -60) {
      setBowlLifted(true);
      if (!hasRevealed.current) {
        hasRevealed.current = true;
        onRevealed?.();
      }
    } else {
      animate(bowlY, 0, { type: "spring", stiffness: 300, damping: 20 });
    }
  }, [bowlY, onRevealed]);

  // Manual pointer handling for rotated mode (framer-motion drag doesn't understand CSS rotate)
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!canDrag || !isRotated) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [canDrag, isRotated]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current || !pointerStart.current || !isRotated) return;
    // Physical left swipe = negative deltaX; map to negative bowlY (upward reveal)
    const deltaX = e.clientX - pointerStart.current.x;
    const clamped = Math.max(-150, Math.min(0, deltaX));
    bowlY.set(clamped);
  }, [bowlY, isRotated]);

  const handlePointerUp = useCallback(() => {
    if (!dragging.current || !isRotated) return;
    dragging.current = false;
    pointerStart.current = null;
    const currentY = bowlY.get();
    if (currentY < -60) {
      setBowlLifted(true);
      if (!hasRevealed.current) {
        hasRevealed.current = true;
        onRevealed?.();
      }
    } else {
      animate(bowlY, 0, { type: "spring", stiffness: 300, damping: 20 });
    }
  }, [bowlY, onRevealed, isRotated]);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Plate area */}
      <div ref={constraintsRef} className="relative w-52 h-52 sm:w-64 sm:h-64">
        {/* Plate (dish) */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 border-4 border-amber-400 shadow-[inset_0_2px_8px_rgba(0,0,0,0.15),0_4px_12px_rgba(0,0,0,0.2)]" />
        
        {/* Inner plate ring */}
        <div className="absolute inset-4 rounded-full border-2 border-amber-300/60" />

        {/* Dice on the plate */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex gap-2 items-end">
            <div className="transform -rotate-6 translate-y-1">
              <DiceFace value={showDice ? dice1 : null} />
            </div>
            <div className="transform rotate-3 -translate-y-1">
              <DiceFace value={showDice ? dice2 : null} />
            </div>
            <div className="transform -rotate-2 translate-y-0.5">
              <DiceFace value={showDice ? dice3 : null} />
            </div>
          </div>
        </div>

        {/* Bowl (chén) */}
        {showBowl && (
          <motion.div
            style={{ y: bowlY, scale: bowlScale, opacity: bowlOpacity, touchAction: 'none' }}
            drag={canDrag && !isRotated ? "y" : false}
            dragConstraints={{ top: -150, bottom: 0 }}
            dragElastic={0.1}
            dragMomentum={false}
            onDragEnd={!isRotated ? handleDragEnd : undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`absolute inset-2 rounded-full z-10
              bg-gradient-to-b from-stone-600 via-stone-700 to-stone-800
              shadow-[0_8px_24px_rgba(0,0,0,0.4),inset_0_2px_4px_rgba(255,255,255,0.1)]
              border-2 border-stone-500/50
              ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
          >
            {/* Bowl highlight */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-1/2 h-4 rounded-full bg-white/10 blur-sm pointer-events-none" />
            
            {/* Bowl handle/knob */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-b from-stone-500 to-stone-600 border border-stone-400/50 shadow-inner pointer-events-none" />

            {/* Shaking animation during rolling */}
            {isRolling && (
              <motion.div
                className="absolute inset-0 rounded-full pointer-events-none"
                animate={{
                  rotate: [0, -2, 2, -1, 1, 0],
                  x: [0, -3, 3, -2, 2, 0],
                  y: [0, -2, 1, -1, 2, 0],
                }}
                transition={{
                  duration: 0.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            )}

            {/* Betting countdown on bowl */}
            {isBetting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-3xl font-bold text-white">{timeLeft}</p>
                <p className="text-xs text-stone-300">giây</p>
              </div>
            )}

            {/* Instruction to drag */}
            {canDrag && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap pointer-events-none">
                <p className="text-xs text-stone-300 animate-pulse">{isRotated ? '⬅ Vuốt sang trái để mở' : '⬆ Kéo lên để mở'}</p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Status text */}
      {isRolling && (
        <p className="text-muted-foreground animate-pulse font-medium">🎲 Đang xóc...</p>
      )}

      {isBetting && (
        <p className="text-sm font-medium text-primary">
          🟢 Đặt cược ngay! Còn <span className="font-bold">{timeLeft}s</span>
        </p>
      )}

      {(isRevealing || isCompleted) && !bowlLifted && (
        <p className="text-sm text-muted-foreground animate-pulse">Kéo chén lên để xem kết quả!</p>
      )}

      {bowlLifted && total !== null && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <p className="text-3xl font-bold">{total}</p>
          <p className={`text-xl font-bold ${result === 'tai' ? 'text-red-500' : 'text-blue-500'}`}>
            {result === 'tai' ? '🔴 TÀI' : '🔵 XỈU'}
          </p>
        </motion.div>
      )}

      {!status || status === 'waiting' ? (
        <p className="text-sm text-muted-foreground">⏳ Chờ nhà cái xóc...</p>
      ) : null}
    </div>
  );
};

export default DicePlate;
