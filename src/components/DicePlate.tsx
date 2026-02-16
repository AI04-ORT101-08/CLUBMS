import { useState, useRef } from "react";
import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6 } from "lucide-react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";

const diceIcons = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

interface DicePlateProps {
  dice1: number | null;
  dice2: number | null;
  dice3: number | null;
  total: number | null;
  result: string | null;
  status: string | null; // 'betting' | 'rolling' | 'completed' | null
}

const DiceFace = ({ value }: { value: number | null }) => {
  const Icon = value ? diceIcons[value - 1] : Dice1;
  return (
    <div className="bg-white rounded-lg shadow-md p-1.5 border border-gray-200">
      <Icon className="h-8 w-8 sm:h-10 sm:w-10 text-red-600" />
    </div>
  );
};

const DicePlate = ({ dice1, dice2, dice3, total, result, status }: DicePlateProps) => {
  const [bowlLifted, setBowlLifted] = useState(false);
  const bowlY = useMotionValue(0);
  const bowlScale = useTransform(bowlY, [-120, 0], [0.8, 1]);
  const bowlOpacity = useTransform(bowlY, [-120, -60, 0], [0.3, 0.7, 1]);
  const constraintsRef = useRef(null);

  const isRolling = status === 'rolling';
  const isCompleted = status === 'completed';
  const showBowl = isRolling || (isCompleted && !bowlLifted);

  const handleDragEnd = (_: any, info: { offset: { y: number } }) => {
    if (info.offset.y < -60) {
      setBowlLifted(true);
    } else {
      animate(bowlY, 0, { type: "spring", stiffness: 300, damping: 20 });
    }
  };

  // Reset bowl when new round starts
  if (status === 'betting' && bowlLifted) {
    setBowlLifted(false);
  }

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
              <DiceFace value={(!showBowl || bowlLifted) ? dice1 : null} />
            </div>
            <div className="transform rotate-3 -translate-y-1">
              <DiceFace value={(!showBowl || bowlLifted) ? dice2 : null} />
            </div>
            <div className="transform -rotate-2 translate-y-0.5">
              <DiceFace value={(!showBowl || bowlLifted) ? dice3 : null} />
            </div>
          </div>
        </div>

        {/* Bowl (chén) */}
        {showBowl && (
          <motion.div
            style={{ y: bowlY, scale: bowlScale, opacity: bowlOpacity }}
            drag={isCompleted ? "y" : false}
            dragConstraints={{ top: -150, bottom: 0 }}
            dragElastic={0.1}
            onDragEnd={handleDragEnd}
            className={`absolute inset-2 rounded-full cursor-grab active:cursor-grabbing z-10
              bg-gradient-to-b from-stone-600 via-stone-700 to-stone-800
              shadow-[0_8px_24px_rgba(0,0,0,0.4),inset_0_2px_4px_rgba(255,255,255,0.1)]
              border-2 border-stone-500/50`}
          >
            {/* Bowl highlight */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-1/2 h-4 rounded-full bg-white/10 blur-sm" />
            
            {/* Bowl handle/knob */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-b from-stone-500 to-stone-600 border border-stone-400/50 shadow-inner" />

            {/* Shaking animation overlay */}
            {isRolling && (
              <motion.div
                className="absolute inset-0 rounded-full"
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

            {/* Instruction text */}
            {isCompleted && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
                <p className="text-xs text-stone-300 animate-pulse">⬆ Kéo lên để mở</p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Status / Result text */}
      {isRolling && (
        <p className="text-muted-foreground animate-pulse font-medium">🎲 Đang xóc...</p>
      )}

      {isCompleted && bowlLifted && total !== null && (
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

      {status === 'betting' && (
        <p className="text-sm text-muted-foreground">🟢 Đang nhận cược...</p>
      )}

      {!status && (
        <p className="text-sm text-muted-foreground">⏳ Chờ ván mới...</p>
      )}
    </div>
  );
};

export default DicePlate;
