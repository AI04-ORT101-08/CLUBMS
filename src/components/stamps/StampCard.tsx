import { Lock, HelpCircle } from "lucide-react";

interface Props {
  name: string;
  imageUrl: string | null;
  isHidden: boolean;
  collected: boolean;
  onClick?: () => void;
}

export default function StampCard({ name, imageUrl, isHidden, collected, onClick }: Props) {
  const showBlur = !collected;
  const showHidden = isHidden && !collected;

  return (
    <button
      onClick={onClick}
      className="group relative aspect-square overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition active:scale-95"
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={collected ? name : "Locked"}
          className={`h-full w-full object-cover transition ${
            showHidden ? "blur-xl scale-110 grayscale" : showBlur ? "blur-md grayscale opacity-60" : ""
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-white/5 text-xs text-muted-foreground">
          —
        </div>
      )}
      {!collected && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          {showHidden ? (
            <HelpCircle className="h-8 w-8 text-white/80" strokeWidth={2.5} />
          ) : (
            <Lock className="h-6 w-6 text-white/80" />
          )}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
        <p className="truncate text-center text-xs font-medium text-white">
          {showHidden ? "Bí mật" : name}
        </p>
      </div>
    </button>
  );
}