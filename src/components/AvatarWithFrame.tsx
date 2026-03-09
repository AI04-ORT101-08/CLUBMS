import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import frameGoldCrown from "@/assets/frames/frame-gold-crown.png";
import frameSakura from "@/assets/frames/frame-sakura.png";
import frameLightning from "@/assets/frames/frame-lightning.png";
import frameNature from "@/assets/frames/frame-nature.png";
import frameFire from "@/assets/frames/frame-fire.png";
import frameGalaxy from "@/assets/frames/frame-galaxy.png";
import frameIceCrystal from "@/assets/frames/frame-ice-crystal.png";
import frameFlameRing from "@/assets/frames/frame-flame-ring.png";
import frameEmeraldLeaf from "@/assets/frames/frame-emerald-leaf.png";
import frameVioletOrnate from "@/assets/frames/frame-violet-ornate.png";
import frameGoldenOrnate from "@/assets/frames/frame-golden-ornate.png";
import frameCherryBlossom from "@/assets/frames/frame-cherry-blossom.png";
import frameDarkGothic from "@/assets/frames/frame-dark-gothic.png";
import frameRainbow from "@/assets/frames/frame-rainbow.png";
import frameSilverMetallic from "@/assets/frames/frame-silver-metallic.png";
import frameAquaWave from "@/assets/frames/frame-aqua-wave.png";

export const AVATAR_FRAMES: Record<string, { name: string; image: string }> = {
  "gold-crown": { name: "Vương miện vàng", image: frameGoldCrown },
  "sakura": { name: "Hoa anh đào", image: frameSakura },
  "lightning": { name: "Sấm sét", image: frameLightning },
  "nature": { name: "Thiên nhiên", image: frameNature },
  "fire": { name: "Lửa", image: frameFire },
  "galaxy": { name: "Ngân hà", image: frameGalaxy },
  "ice-crystal": { name: "Băng tinh", image: frameIceCrystal },
  "flame-ring": { name: "Vòng lửa", image: frameFlameRing },
  "emerald-leaf": { name: "Lá ngọc", image: frameEmeraldLeaf },
  "violet-ornate": { name: "Tím huyền bí", image: frameVioletOrnate },
  "golden-ornate": { name: "Hoàng kim", image: frameGoldenOrnate },
  "cherry-blossom": { name: "Anh đào", image: frameCherryBlossom },
  "dark-gothic": { name: "Bóng tối", image: frameDarkGothic },
  "rainbow": { name: "Cầu vồng", image: frameRainbow },
  "silver-metallic": { name: "Bạc cơ giới", image: frameSilverMetallic },
  "aqua-wave": { name: "Sóng nước", image: frameAquaWave },
};

interface AvatarWithFrameProps {
  src?: string | null;
  fallback: string;
  frame?: string | null;
  size?: number;
  className?: string;
  isDark?: boolean;
}

const AvatarWithFrame = ({ src, fallback, frame, size = 40, className = "", isDark = false }: AvatarWithFrameProps) => {
  const frameData = frame ? AVATAR_FRAMES[frame] : null;
  const frameSize = size * 1.4;
  const containerSize = frameData ? frameSize : size;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: containerSize, height: containerSize }}
    >
      <Avatar
        className="absolute z-10"
        style={{
          width: size,
          height: size,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <AvatarImage src={src || ""} className="object-cover" />
        <AvatarFallback
          className={`font-bold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}
          style={{ fontSize: size * 0.35 }}
        >
          {fallback}
        </AvatarFallback>
      </Avatar>

      {frameData && (
        <img
          src={frameData.image}
          alt={frameData.name}
          className="absolute z-20 pointer-events-none"
          style={{
            width: frameSize,
            height: frameSize,
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          }}
          draggable={false}
        />
      )}
    </div>
  );
};

export default AvatarWithFrame;
