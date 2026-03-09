import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import frameGoldCrown from "@/assets/frames/frame-gold-crown.png";
import frameSakura from "@/assets/frames/frame-sakura.png";
import frameLightning from "@/assets/frames/frame-lightning.png";
import frameNature from "@/assets/frames/frame-nature.png";
import frameFire from "@/assets/frames/frame-fire.png";
import frameGalaxy from "@/assets/frames/frame-galaxy.png";

export const AVATAR_FRAMES: Record<string, { name: string; image: string }> = {
  "gold-crown": { name: "Vương miện vàng", image: frameGoldCrown },
  "sakura": { name: "Hoa anh đào", image: frameSakura },
  "lightning": { name: "Sấm sét", image: frameLightning },
  "nature": { name: "Thiên nhiên", image: frameNature },
  "fire": { name: "Lửa", image: frameFire },
  "galaxy": { name: "Ngân hà", image: frameGalaxy },
};

interface AvatarWithFrameProps {
  src?: string | null;
  fallback: string;
  frame?: string | null;
  size?: number; // in px, default 40
  className?: string;
  isDark?: boolean;
}

const AvatarWithFrame = ({ src, fallback, frame, size = 40, className = "", isDark = false }: AvatarWithFrameProps) => {
  const frameData = frame ? AVATAR_FRAMES[frame] : null;
  const avatarSize = size;
  // Frame is bigger than avatar to create overlay effect
  const frameSize = avatarSize * 1.35;
  const frameOffset = (frameSize - avatarSize) / 2;

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`} style={{ width: frameData ? frameSize : avatarSize, height: frameData ? frameSize : avatarSize }}>
      <Avatar style={{ width: avatarSize, height: avatarSize }} className="z-10">
        <AvatarImage src={src || ""} className="object-cover" />
        <AvatarFallback className={`font-bold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`} style={{ fontSize: avatarSize * 0.35 }}>
          {fallback}
        </AvatarFallback>
      </Avatar>
      {frameData && (
        <img
          src={frameData.image}
          alt={frameData.name}
          className="absolute inset-0 z-20 pointer-events-none"
          style={{ width: frameSize, height: frameSize, top: -frameOffset, left: -frameOffset }}
          draggable={false}
        />
      )}
    </div>
  );
};

export default AvatarWithFrame;
