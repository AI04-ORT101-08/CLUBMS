import { useState, useRef, useEffect, useCallback } from "react";
import { Music, Search, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Repeat, Repeat1, X, Plus, Trash2, ListMusic, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";

import { FancySpinner } from "@/components/FancySpinner";
interface Track {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: string;
  publishedAt?: string;
}

interface MusicPlayerProps {
  userId: string;
  isDark: boolean;
  visible: boolean;
  onToggle: () => void;
}

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

const MusicPlayer = ({ userId, isDark, visible, onToggle }: MusicPlayerProps) => {
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).currentIndex ?? -1; } catch { return -1; } }
    return -1;
  });
  const [isPlaying, setIsPlaying] = useState(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).isPlaying ?? false; } catch { return false; } }
    return false;
  });
  const [progress, setProgress] = useState(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).progress ?? 0; } catch { return 0; } }
    return 0;
  });
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).volume ?? 80; } catch { return 80; } }
    return 80;
  });
  const [isMuted, setIsMuted] = useState(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).isMuted ?? false; } catch { return false; } }
    return false;
  });
  const [loopMode, setLoopMode] = useState<"off" | "all" | "one">(() => {
    const saved = localStorage.getItem(`music_session_${userId}`);
    if (saved) { try { return JSON.parse(saved).loopMode ?? "off"; } catch { return "off"; } }
    return "off";
  });
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [ytReady, setYtReady] = useState(false);
  const playerRef = useRef<any>(null);
  const progressInterval = useRef<any>(null);
  const handleTrackEndRef = useRef<() => void>(() => {});

  // Load YouTube IFrame API
  useEffect(() => {
    if (window.YT && window.YT.Player) {
      setYtReady(true);
      return;
    }
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScript = document.getElementsByTagName("script")[0];
    firstScript.parentNode?.insertBefore(tag, firstScript);
    window.onYouTubeIframeAPIReady = () => setYtReady(true);
  }, []);

  // Load saved playlist from DB
  useEffect(() => {
    const loadPlaylist = async () => {
      const { data: playlists } = await supabase
        .from("user_playlists")
        .select("id")
        .eq("user_id", userId)
        .eq("name", "Mặc định")
        .limit(1);

      if (playlists && playlists.length > 0) {
        const { data: tracks } = await supabase
          .from("playlist_tracks")
          .select("*")
          .eq("playlist_id", playlists[0].id)
          .eq("user_id", userId)
          .order("sort_order", { ascending: true });

        if (tracks) {
          setPlaylist(tracks.map((t: any) => ({
            videoId: t.video_id,
            title: t.title,
            artist: t.artist || "",
            thumbnail: t.thumbnail_url || "",
            duration: t.duration || "0:00",
          })));
        }
      }
    };
    if (userId) loadPlaylist();
  }, [userId]);

  // Persist session to localStorage (including progress)
  useEffect(() => {
    localStorage.setItem(`music_session_${userId}`, JSON.stringify({
      currentIndex,
      volume,
      isMuted,
      loopMode,
      progress,
      isPlaying,
    }));
  }, [currentIndex, volume, isMuted, loopMode, progress, isPlaying, userId]);

  // Detect overflow titles to apply marquee only when needed
  useEffect(() => {
    const detectOverflow = () => {
      // Handle both playlist dialog (.track-title-container / .track-title-text)
      // and search/player bar (.track-title / .track-title__inner)
      const pairs: [string, string][] = [
        [".track-title-container", ".track-title-text"],
        [".track-title", ".track-title__inner"],
      ];
      pairs.forEach(([containerSel, textSel]) => {
        document.querySelectorAll(containerSel).forEach((container: any) => {
          const textEl = container.querySelector(textSel) as HTMLElement | null;
          if (!textEl) return;
          const firstSegment = textEl.querySelector(".marquee-segment") as HTMLElement | null;
          if (!firstSegment) return;
          // Chỉ chạy marquee cho track đang active (player bar luôn là active track,
          // còn trong playlist dialog chỉ row có .track-active mới được phép chạy)
          const isActiveRow = container.closest(".track-active") !== null
            || !container.closest("[data-playlist-row]");
          const cw = container.getBoundingClientRect().width;
          const segWidth = firstSegment.getBoundingClientRect().width;
          const shouldOverflow = isActiveRow && segWidth > cw + 2;
          const isCurrentlyOverflow = textEl.classList.contains("is-overflow");
          if (shouldOverflow && !isCurrentlyOverflow) {
            const speed = 40; // px/sec
            const duration = Math.max(8, (segWidth + 40) / speed);
            textEl.style.setProperty("--marquee-duration", `${duration}s`);
            textEl.classList.add("is-overflow");
          } else if (!shouldOverflow && isCurrentlyOverflow) {
            textEl.classList.remove("is-overflow");
            textEl.style.removeProperty("--marquee-duration");
          }
        });
      });
    };

    const timers = [50, 200, 500, 1000].map((d) => setTimeout(detectOverflow, d));
    window.addEventListener("resize", detectOverflow);
    // Re-detect when fonts finish loading (Asian glyphs may shift width)
    if ((document as any).fonts?.ready) {
      (document as any).fonts.ready.then(detectOverflow).catch(() => {});
    }
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("resize", detectOverflow);
    };
  }, [playlist, searchResults, searchOpen, playlistOpen, currentIndex]);

  const currentTrack = currentIndex >= 0 && currentIndex < playlist.length ? playlist[currentIndex] : null;

  const startProgressTracking = useCallback(() => {
    if (progressInterval.current) clearInterval(progressInterval.current);
    progressInterval.current = setInterval(() => {
      if (playerRef.current?.getCurrentTime) {
        setProgress(playerRef.current.getCurrentTime());
      }
    }, 500);
  }, []);

  const stopProgressTracking = useCallback(() => {
    if (progressInterval.current) {
      clearInterval(progressInterval.current);
      progressInterval.current = null;
    }
  }, []);

  // Keep handleTrackEnd ref updated
  useEffect(() => {
    handleTrackEndRef.current = () => {
      if (loopMode === "one") {
        playerRef.current?.seekTo(0);
        playerRef.current?.playVideo();
        return;
      }
      const nextIndex = currentIndex + 1;
      if (nextIndex >= playlist.length) {
        if (loopMode === "all") {
          setCurrentIndex(0);
        } else {
          setIsPlaying(false);
          setCurrentIndex(-1);
          stopProgressTracking();
          playerRef.current?.stopVideo();
        }
      } else {
        setCurrentIndex(nextIndex);
      }
    };
  }, [loopMode, currentIndex, playlist.length, stopProgressTracking]);

  // Create/load YT player
  useEffect(() => {
    if (!currentTrack || !ytReady) return;

    // Read saved session to determine if we should auto-play
    const savedSession = localStorage.getItem(`music_session_${userId}`);
    let savedIsPlaying = false;
    let savedIsMuted = false;
    try {
      const parsed = savedSession ? JSON.parse(savedSession) : {};
      savedIsPlaying = parsed.isPlaying ?? false;
      savedIsMuted = parsed.isMuted ?? false;
    } catch {}

    if (playerRef.current && playerRef.current.loadVideoById) {
      if (savedIsPlaying) {
        playerRef.current.loadVideoById(currentTrack.videoId);
      } else {
        playerRef.current.cueVideoById(currentTrack.videoId);
      }
      if (savedIsMuted) playerRef.current.mute(); else playerRef.current.unMute();
      return;
    }

    // Create new player if it doesn't exist or was destroyed
    playerRef.current = new window.YT.Player("yt-player-hidden", {
      height: "0",
      width: "0",
      videoId: currentTrack.videoId,
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1 },
      events: {
        onReady: (event: any) => {
          event.target.setVolume(volume);
          if (savedIsMuted) event.target.mute(); else event.target.unMute();
          // Seek to saved progress
          if (progress > 0) {
            event.target.seekTo(progress, true);
          }
          // Only play if was playing before refresh
          if (!savedIsPlaying) {
            event.target.pauseVideo();
          }
        },
        onStateChange: (event: any) => {
          if (event.data === window.YT.PlayerState.PLAYING) {
            setIsPlaying(true);
            setDuration(event.target.getDuration());
            startProgressTracking();
          } else if (event.data === window.YT.PlayerState.PAUSED) {
            setIsPlaying(false);
            stopProgressTracking();
          } else if (event.data === window.YT.PlayerState.ENDED) {
            handleTrackEndRef.current();
          }
        },
      },
    });
  }, [currentTrack?.videoId, ytReady]);

  useEffect(() => {
    return () => stopProgressTracking();
  }, [stopProgressTracking]);

  const togglePlay = () => {
    if (!playerRef.current || !currentTrack) return;
    if (isPlaying) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  const seekTo = (value: number[]) => {
    if (!currentTrack || !playerRef.current?.seekTo) return;
    playerRef.current.seekTo(value[0], true);
    setProgress(value[0]);
  };

  const changeVolume = (value: number[]) => {
    const vol = value[0];
    setVolume(vol);
    setIsMuted(vol === 0);
    playerRef.current?.setVolume(vol);
  };

  const toggleMute = () => {
    if (isMuted) {
      playerRef.current?.setVolume(volume || 80);
      setIsMuted(false);
    } else {
      playerRef.current?.setVolume(0);
      setIsMuted(true);
    }
  };

  const playPrev = () => {
    if (playlist.length === 0 || !currentTrack) return;
    if (progress > 3) { playerRef.current?.seekTo(0, true); setProgress(0); return; }
    const prev = currentIndex - 1;
    setCurrentIndex(prev < 0 ? playlist.length - 1 : prev);
  };

  const playNext = () => {
    if (playlist.length === 0 || !currentTrack) return;
    const next = currentIndex + 1;
    setCurrentIndex(next >= playlist.length ? 0 : next);
  };

  const cycleLoop = () => {
    setLoopMode(prev => prev === "off" ? "one" : prev === "one" ? "all" : "off");
  };

  const searchYouTube = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data, error } = await supabase.functions.invoke("youtube-search", {
        body: { query: searchQuery, maxResults: 10 },
      });
      if (error) throw error;
      setSearchResults(data.results || []);
    } catch (err: any) {
      toast({ title: T("music.searchError"), description: err.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const ensureDefaultPlaylist = async (): Promise<string | null> => {
    const { data: existing } = await supabase
      .from("user_playlists").select("id").eq("user_id", userId).eq("name", "Mặc định").limit(1);
    if (existing && existing.length > 0) return existing[0].id;
    const { data: newPl, error } = await supabase
      .from("user_playlists").insert({ user_id: userId, name: "Mặc định" }).select("id").single();
    if (error || !newPl) { toast({ title: T("music.createPlaylistError"), variant: "destructive" }); return null; }
    return newPl.id;
  };

  const addToPlaylist = async (track: Track) => {
    if (playlist.find(t => t.videoId === track.videoId)) return;
    const playlistId = await ensureDefaultPlaylist();
    if (!playlistId) return;
    const { error } = await supabase.from("playlist_tracks").insert({
      playlist_id: playlistId, user_id: userId, video_id: track.videoId,
      title: track.title, artist: track.artist, thumbnail_url: track.thumbnail,
      duration: track.duration, sort_order: playlist.length,
    });
    if (error) { toast({ title: T("music.addError"), variant: "destructive" }); return; }
    setPlaylist(prev => [...prev, track]);
  };

  // Play a track immediately from search — add to playlist if needed, then play
  const playTrackFromSearch = async (track: Track) => {
    let idx = playlist.findIndex(t => t.videoId === track.videoId);
    if (idx === -1) {
      // Add to playlist first
      const playlistId = await ensureDefaultPlaylist();
      if (!playlistId) return;
      
      const { error } = await supabase.from("playlist_tracks").insert({
        playlist_id: playlistId, user_id: userId, video_id: track.videoId,
        title: track.title, artist: track.artist, thumbnail_url: track.thumbnail,
        duration: track.duration, sort_order: playlist.length,
      });
      
      if (error) { 
        toast({ title: "Lỗi thêm bài", variant: "destructive" }); 
        return; 
      }
      
      // Update state and get new index
      const newPlaylist = [...playlist, track];
      setPlaylist(newPlaylist);
      idx = newPlaylist.length - 1;
      
      // Play immediately
      setTimeout(() => {
        setCurrentIndex(idx);
      }, 100);
    } else {
      setCurrentIndex(idx);
    }
    setSearchOpen(false);
  };

  const removeFromPlaylist = async (index: number) => {
    const track = playlist[index];
    const { data: playlists } = await supabase
      .from("user_playlists").select("id").eq("user_id", userId).eq("name", "Mặc định").limit(1);
    if (playlists && playlists.length > 0) {
      await supabase.from("playlist_tracks").delete()
        .eq("playlist_id", playlists[0].id).eq("video_id", track.videoId).eq("user_id", userId);
    }
    const newPlaylist = playlist.filter((_, i) => i !== index);
    setPlaylist(newPlaylist);
    if (index === currentIndex) {
      if (newPlaylist.length === 0) { 
        setCurrentIndex(-1); 
        setIsPlaying(false); 
        setProgress(0);
        setDuration(0);
        stopProgressTracking();
        if (playerRef.current) {
          playerRef.current.stopVideo();
        }
      }
      else setCurrentIndex(Math.min(index, newPlaylist.length - 1));
    } else if (index < currentIndex) setCurrentIndex(prev => prev - 1);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const showBar = visible;

  return (
    <>
      {/* Hidden YT Player */}
      <div id="yt-player-hidden" className="hidden" />

      {/* Search Dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className={`max-w-md w-[95vw] md:max-w-lg max-h-[80vh] flex flex-col ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white"}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? "text-gray-100" : "text-black"}>{T("music.searchTitle")}</DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <Input
              placeholder={T("music.searchPlaceholder")}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && searchYouTube()}
              className={isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "border-gray-300 text-gray-700 hover:bg-gray-50 bg-white"}
            />
            <Button onClick={searchYouTube} disabled={searching} size="icon" className={isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"}>
              {searching ? <FancySpinner className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
          <ScrollArea className="flex-1 max-h-[50vh]">
            {searchResults.length === 0 && !searching && (
               <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                 {T("music.searchHint")}
              </p>
            )}
                {searchResults.map((track) => {
                  const alreadyInQueue = !!playlist.find(t => t.videoId === track.videoId);
                  return (
                  <div
                    key={track.videoId}
                    className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-2.5 rounded-lg transition-colors group ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}
                  >
                    <div 
                      className="relative w-12 h-12 shrink-0 cursor-pointer rounded overflow-hidden"
                      onClick={() => playTrackFromSearch(track)}
                    >
                      <img src={track.thumbnail} alt="" className="w-12 h-12 object-cover" />
                      <div className={`absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity ${isDark ? "bg-black/50" : "bg-black/30"}`}>
                        <Play className="h-5 w-5 text-white" />
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden track-title">
                      <span className={`track-title__inner text-sm font-medium whitespace-nowrap ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                        <span className="marquee-segment">{track.title}</span>
                        <span className="marquee-segment" aria-hidden="true">{track.title}</span>
                      </span>
                      <p className={`text-xs truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>{track.artist} • {track.duration}</p>
                    </div>
                    <div className="relative z-10 flex items-center gap-0.5 shrink-0 pl-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon" variant="ghost"
                            onClick={(e) => { e.stopPropagation(); playTrackFromSearch(track); }}
                            className={`h-7 w-7 ${isDark ? "text-gray-400 hover:text-pink-400 hover:bg-gray-700" : "text-gray-500 hover:text-pink-500 hover:bg-pink-100"}`}
                          >
                            <Play className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">{T("music.playNow")}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon" variant="ghost"
                            onClick={(e) => { e.stopPropagation(); addToPlaylist(track); toast({ title: T("music.addedToPlaylist") }); }}
                            className={`h-7 w-7 ${alreadyInQueue ? "text-green-500" : (isDark ? "text-gray-400 hover:text-pink-400 hover:bg-gray-700" : "text-gray-500 hover:text-pink-500 hover:bg-pink-100")}`}
                            disabled={alreadyInQueue}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">{T("music.addToQueue")}</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                  );
                })}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Playlist Dialog */}
      <Dialog open={playlistOpen} onOpenChange={setPlaylistOpen}>
        <DialogContent className={`max-w-sm w-[90vw] md:max-w-md max-h-[70vh] flex flex-col ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white"}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? "text-gray-100" : "text-gray-900"}>
              <div className="flex items-center gap-2">
               <ListMusic className="h-5 w-5" />
                 {T("music.playlist")} ({playlist.length} {T("music.tracks")})
               </div>
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 max-h-[50vh]" type="always">
            {playlist.length === 0 ? (
              <div className={`text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                <Music className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">{T("music.emptyPlaylist")}</p>
              </div>
            ) : (
              <div className="space-y-0.5 pr-4">
                {playlist.map((track, i) => {
                  const isActive = i === currentIndex;
                  return (
                    <div
                      key={`${track.videoId}-${i}`}
                      data-playlist-row
                      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 p-1.5 rounded-lg cursor-pointer transition-colors group overflow-visible ${
                        isActive ? "track-active " : ""
                      }${
                        isActive
                          ? (isDark ? "bg-pink-500/15 ring-1 ring-pink-500/30" : "bg-pink-50 ring-1 ring-pink-200")
                          : (isDark ? "hover:bg-gray-800/70" : "hover:bg-gray-50")
                      }`}
                      onClick={() => setCurrentIndex(i)}
                    >
                      <div className="relative w-10 h-10 shrink-0 rounded overflow-hidden">
                        <img src={track.thumbnail} alt="" className="w-10 h-10 object-cover" />
                        {isActive && isPlaying && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <div className="flex gap-0.5">
                              {[0, 150, 300].map(d => <div key={d} className="w-0.5 h-3 bg-pink-400 animate-pulse" style={{ animationDelay: `${d}ms` }} />)}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 overflow-hidden">
                        <div className="relative overflow-hidden track-title-container">
                          <p className={`track-title-text text-sm font-medium whitespace-nowrap ${
                            isActive ? "text-pink-400" : (isDark ? "text-gray-100" : "text-gray-900")
                          }`}>
                            <span className="marquee-segment">{track.title}</span>
                            <span className="marquee-segment" aria-hidden="true">{track.title}</span>
                          </p>
                        </div>
                        <p className={`text-xs truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>{track.artist}</p>
                      </div>
                      <div className="relative z-10 flex items-center gap-0.5 shrink-0 pl-1">
                        {isActive ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                            className={`h-7 w-7 ${isDark ? "text-pink-400 hover:text-pink-300 hover:bg-gray-700" : "text-pink-500 hover:text-pink-600 hover:bg-pink-100"}`}
                            title={isPlaying ? T("music.pause") : T("music.play")}
                          >
                            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          </Button>
                        ) : (
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={(e) => { e.stopPropagation(); setCurrentIndex(i); setIsPlaying(true); }} 
                            className={`h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? "text-gray-400 hover:text-pink-400 hover:bg-gray-700" : "text-gray-500 hover:text-pink-500 hover:bg-pink-100"}`}
                            title={T("music.playNow")}
                          >
                            <Play className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          onClick={(e) => { e.stopPropagation(); removeFromPlaylist(i); }} 
                          className={`h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? "text-gray-400 hover:text-red-400 hover:bg-red-500/10" : "text-gray-500 hover:text-red-500 hover:bg-red-50"}`}
                          title={T("music.removeFromQueue")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* ===== TOP PLAYER BAR (YouTube Music style) ===== */}
      {showBar && (
        <div className={`w-full border-b transition-colors ${isDark ? "bg-gray-950 border-gray-800" : "bg-gray-50 border-gray-200"}`}>
          <div className="max-w-2xl lg:max-w-[1280px] mx-auto">
            {/* Progress bar */}
            <div className="h-[2px] w-full relative cursor-pointer group" onClick={(e) => {
              if (!currentTrack) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = (e.clientX - rect.left) / rect.width;
              seekTo([pct * duration]);
            }}>
              <div className={`h-full ${isDark ? "bg-gray-800" : "bg-gray-200"}`} />
              <div className="h-full bg-pink-500 absolute top-0 left-0 transition-all" style={{ width: `${duration > 0 ? (progress / duration) * 100 : 0}%` }}>
                {/* Thumb - appears on hover */}
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-pink-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg" />
              </div>
            </div>

            <div className="flex items-center gap-0.5 md:gap-1 px-2 py-1 lg:px-4 lg:py-1.5">
              {/* Left: Playback controls */}
              <div className="flex items-center gap-0 md:gap-0.5 shrink-0">
                <Button variant="ghost" size="icon" onClick={playPrev} className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-gray-300 hover:text-white hover:bg-gray-800" : "text-gray-600 hover:text-gray-900 hover:bg-gray-200"}`}>
                  <SkipBack className="h-3.5 w-3.5 md:h-4 md:w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={togglePlay} className={`h-8 w-8 md:h-9 md:w-9 ${isDark ? "text-white hover:bg-gray-800" : "text-gray-900 hover:bg-gray-200"}`}>
                  {isPlaying ? <Pause className="h-4 w-4 md:h-5 md:w-5" /> : <Play className="h-4 w-4 md:h-5 md:w-5 ml-0.5" />}
                </Button>
                <Button variant="ghost" size="icon" onClick={playNext} className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-gray-300 hover:text-white hover:bg-gray-800" : "text-gray-600 hover:text-gray-900 hover:bg-gray-200"}`}>
                  <SkipForward className="h-3.5 w-3.5 md:h-4 md:w-4" />
                </Button>
              </div>

              {/* Time - hidden on small mobile */}
              <span className={`hidden md:inline text-[11px] tabular-nums mx-1 shrink-0 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                {formatTime(progress)} / {formatTime(duration)}
              </span>

              {/* Center: Track info */}
              <div className="flex items-center gap-1.5 md:gap-2.5 flex-1 min-w-0 justify-center">
                {currentTrack ? (
                  <>
                    <img src={currentTrack.thumbnail} alt="" className="w-8 h-8 md:w-9 md:h-9 rounded object-cover shrink-0" />
                    <div className="min-w-0 flex-1 lg:flex-none lg:w-[300px]">
                      <div className="track-title">
                        <span className={`track-title__inner text-[11px] md:text-xs lg:text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                          <span className="marquee-segment">{currentTrack.title}</span>
                          <span className="marquee-segment" aria-hidden="true">{currentTrack.title}</span>
                        </span>
                      </div>
                      <p className={`text-[9px] md:text-[10px] lg:text-xs truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {currentTrack.artist} • {currentTrack.duration}
                      </p>
                    </div>
                  </>
                ) : (
                   <div className={`text-xs md:text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                     {T("music.noTrack")}
                  </div>
                )}
              </div>

              {/* Right: Volume + Loop + Playlist + Search + Info + Close */}
              <div className="flex items-center gap-0 md:gap-0.5 shrink-0">
                {/* Volume - desktop only */}
                <div className="hidden lg:flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={toggleMute} className={`h-8 w-8 ${isDark ? "text-gray-400 hover:text-white hover:bg-gray-800" : "text-gray-500 hover:text-gray-900 hover:bg-gray-200"}`}>
                    {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </Button>
                  <Slider value={[isMuted ? 0 : volume]} onValueChange={changeVolume} max={100} step={1} className="w-20" />
                </div>

                {/* Loop */}
                <Button variant="ghost" size="icon" onClick={cycleLoop} className={`h-7 w-7 md:h-8 md:w-8 ${loopMode !== "off" ? "text-pink-500" : (isDark ? "text-gray-400 hover:text-white hover:bg-gray-800" : "text-gray-500 hover:text-gray-900 hover:bg-gray-200")}`}
                  title={loopMode === "off" ? T("music.loopOff") : loopMode === "one" ? T("music.loopOne") : T("music.loopAll")}
                >
                  {loopMode === "one" ? <Repeat1 className="h-3.5 w-3.5 md:h-4 md:w-4" /> : <Repeat className="h-3.5 w-3.5 md:h-4 md:w-4" />}
                </Button>

                {/* Playlist */}
                <Button variant="ghost" size="icon" onClick={() => setPlaylistOpen(true)} className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-gray-400 hover:text-white hover:bg-gray-800" : "text-gray-500 hover:text-gray-900 hover:bg-gray-200"}`}>
                  <ListMusic className="h-3.5 w-3.5 md:h-4 md:w-4" />
                </Button>

                {/* Add */}
                <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)} className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-gray-400 hover:text-white hover:bg-gray-800" : "text-gray-500 hover:text-gray-900 hover:bg-gray-200"}`}>
                  <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" />
                </Button>

                {/* Info */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-blue-400 hover:text-blue-300 hover:bg-gray-800" : "text-blue-500 hover:text-blue-600 hover:bg-gray-200"}`}>
                        <Info className="h-3.5 w-3.5 md:h-4 md:w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className={isDark ? "bg-gray-800 text-gray-100 border-gray-700" : "bg-white text-gray-900 border-gray-200"}>
                      <p className="text-xs max-w-[200px]">{T("music.devNote")}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                {/* Close */}
                <Button variant="ghost" size="icon" onClick={onToggle} className={`h-7 w-7 md:h-8 md:w-8 ${isDark ? "text-gray-500 hover:text-gray-300 hover:bg-gray-800" : "text-gray-400 hover:text-gray-600 hover:bg-gray-200"}`}>
                  <X className="h-3.5 w-3.5 md:h-4 md:w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty - no prompt when no track, just show normal bar */}
    </>
  );
};

export default MusicPlayer;
