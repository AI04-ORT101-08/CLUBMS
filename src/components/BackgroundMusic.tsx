import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface BackgroundMusicSettings {
  enabled: boolean;
  volume: number;
  currentFile: string | null;
}

const BackgroundMusic = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [userMuted, setUserMuted] = useState(() => {
    return localStorage.getItem("music-muted") === "true";
  });

  // Subscribe to user mute preference changes
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "music-muted") {
        setUserMuted(e.newValue === "true");
      }
    };
    
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const { data: settings } = useQuery<BackgroundMusicSettings>({
    queryKey: ["system-settings", "background_music"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("key", "background_music")
        .single();

      if (error) throw error;
      return data.value as unknown as BackgroundMusicSettings;
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!settings?.enabled || !settings?.currentFile || userMuted) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      return;
    }

    const musicUrl = supabase.storage
      .from("background-music")
      .getPublicUrl(settings.currentFile).data.publicUrl;

    if (!audioRef.current) {
      audioRef.current = new Audio(musicUrl);
      audioRef.current.loop = true;
    } else {
      audioRef.current.src = musicUrl;
    }

    audioRef.current.volume = settings.volume;
    audioRef.current.play().catch((error) => {
      console.error("Error playing background music:", error);
    });

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [settings, userMuted]);

  // Update volume when settings change
  useEffect(() => {
    if (audioRef.current && settings?.volume !== undefined) {
      audioRef.current.volume = settings.volume;
    }
  }, [settings?.volume]);

  return null;
};

export default BackgroundMusic;
