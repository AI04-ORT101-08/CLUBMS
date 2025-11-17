import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";

export function MusicToggle() {
  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem("music-muted") === "true";
  });

  useEffect(() => {
    localStorage.setItem("music-muted", String(isMuted));
    // Trigger storage event for other components
    window.dispatchEvent(new StorageEvent("storage", {
      key: "music-muted",
      newValue: String(isMuted),
    }));
  }, [isMuted]);

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleMute}
      className="h-9 w-9"
      title={isMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
    >
      {isMuted ? (
        <VolumeX className="h-4 w-4" />
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
      <span className="sr-only">
        {isMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
      </span>
    </Button>
  );
}
