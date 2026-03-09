import { useState, useRef, useEffect, useCallback } from "react";
import { Music, Search, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Shuffle, Repeat, Repeat1, X, Plus, Trash2, Loader2, ListMusic, ChevronUp, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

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
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffleOn, setShuffle] = useState(false);
  const [loopMode, setLoopMode] = useState<"off" | "all" | "one">("off");
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [ytReady, setYtReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const playerRef = useRef<any>(null);
  const progressInterval = useRef<any>(null);
  const playerDivRef = useRef<HTMLDivElement>(null);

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

  // Create YT player when ready and we have a track
  const currentTrack = currentIndex >= 0 && currentIndex < playlist.length ? playlist[currentIndex] : null;

  const createPlayer = useCallback((videoId: string) => {
    if (!ytReady) return;
    
    if (playerRef.current) {
      playerRef.current.loadVideoById(videoId);
      return;
    }

    playerRef.current = new window.YT.Player("yt-player-hidden", {
      height: "0",
      width: "0",
      videoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
      },
      events: {
        onReady: (event: any) => {
          event.target.setVolume(volume);
          event.target.playVideo();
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
            handleTrackEnd();
          }
        },
      },
    });
  }, [ytReady, volume]);

  useEffect(() => {
    if (currentTrack && ytReady) {
      createPlayer(currentTrack.videoId);
    }
  }, [currentTrack?.videoId, ytReady]);

  const startProgressTracking = () => {
    stopProgressTracking();
    progressInterval.current = setInterval(() => {
      if (playerRef.current?.getCurrentTime) {
        setProgress(playerRef.current.getCurrentTime());
      }
    }, 500);
  };

  const stopProgressTracking = () => {
    if (progressInterval.current) {
      clearInterval(progressInterval.current);
      progressInterval.current = null;
    }
  };

  const handleTrackEnd = useCallback(() => {
    if (loopMode === "one") {
      playerRef.current?.seekTo(0);
      playerRef.current?.playVideo();
      return;
    }

    let nextIndex = currentIndex + 1;
    if (shuffleOn) {
      nextIndex = Math.floor(Math.random() * playlist.length);
    }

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
  }, [currentIndex, playlist.length, loopMode, shuffleOn]);

  // Update handleTrackEnd in player events
  useEffect(() => {
    return () => stopProgressTracking();
  }, []);

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  };

  const seekTo = (value: number[]) => {
    if (playerRef.current?.seekTo) {
      playerRef.current.seekTo(value[0], true);
      setProgress(value[0]);
    }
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
    if (playlist.length === 0) return;
    if (progress > 3) {
      playerRef.current?.seekTo(0, true);
      setProgress(0);
      return;
    }
    const prev = currentIndex - 1;
    setCurrentIndex(prev < 0 ? playlist.length - 1 : prev);
  };

  const playNext = () => {
    if (playlist.length === 0) return;
    if (shuffleOn) {
      setCurrentIndex(Math.floor(Math.random() * playlist.length));
    } else {
      const next = currentIndex + 1;
      setCurrentIndex(next >= playlist.length ? 0 : next);
    }
  };

  const cycleLoop = () => {
    setLoopMode(prev => prev === "off" ? "all" : prev === "all" ? "one" : "off");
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
      toast({ title: "Lỗi tìm kiếm", description: err.message, variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const addToPlaylist = async (track: Track) => {
    if (playlist.find(t => t.videoId === track.videoId)) {
      toast({ title: "Bài này đã có trong playlist" });
      return;
    }

    // Ensure default playlist exists
    let playlistId: string;
    const { data: existing } = await supabase
      .from("user_playlists")
      .select("id")
      .eq("user_id", userId)
      .eq("name", "Mặc định")
      .limit(1);

    if (existing && existing.length > 0) {
      playlistId = existing[0].id;
    } else {
      const { data: newPl, error } = await supabase
        .from("user_playlists")
        .insert({ user_id: userId, name: "Mặc định" })
        .select("id")
        .single();
      if (error || !newPl) {
        toast({ title: "Lỗi tạo playlist", variant: "destructive" });
        return;
      }
      playlistId = newPl.id;
    }

    const { error } = await supabase.from("playlist_tracks").insert({
      playlist_id: playlistId,
      user_id: userId,
      video_id: track.videoId,
      title: track.title,
      artist: track.artist,
      thumbnail_url: track.thumbnail,
      duration: track.duration,
      sort_order: playlist.length,
    });

    if (error) {
      toast({ title: "Lỗi thêm bài", variant: "destructive" });
      return;
    }

    const newPlaylist = [...playlist, track];
    setPlaylist(newPlaylist);
    toast({ title: "Đã thêm vào playlist", description: track.title });

    // Auto play if nothing playing
    if (currentIndex === -1) {
      setCurrentIndex(newPlaylist.length - 1);
    }
  };

  const removeFromPlaylist = async (index: number) => {
    const track = playlist[index];
    
    const { data: playlists } = await supabase
      .from("user_playlists")
      .select("id")
      .eq("user_id", userId)
      .eq("name", "Mặc định")
      .limit(1);

    if (playlists && playlists.length > 0) {
      await supabase.from("playlist_tracks")
        .delete()
        .eq("playlist_id", playlists[0].id)
        .eq("video_id", track.videoId)
        .eq("user_id", userId);
    }

    const newPlaylist = playlist.filter((_, i) => i !== index);
    setPlaylist(newPlaylist);

    if (index === currentIndex) {
      if (newPlaylist.length === 0) {
        setCurrentIndex(-1);
        setIsPlaying(false);
        playerRef.current?.stopVideo();
      } else {
        setCurrentIndex(Math.min(index, newPlaylist.length - 1));
      }
    } else if (index < currentIndex) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const playTrack = (index: number) => {
    setCurrentIndex(index);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const showPlayer = visible && currentTrack;

  return (
    <>
      {/* Hidden YT Player */}
      <div id="yt-player-hidden" className="hidden" ref={playerDivRef} />

      {/* Search Dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className={`max-w-lg max-h-[80vh] flex flex-col ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white"}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? "text-gray-100" : ""}>🎵 Tìm kiếm nhạc</DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <Input
              placeholder="Tìm bài hát, nghệ sĩ..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && searchYouTube()}
              className={isDark ? "bg-gray-800 border-gray-700 text-gray-100" : ""}
            />
            <Button onClick={searchYouTube} disabled={searching} size="icon" className={isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"}>
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
          <ScrollArea className="flex-1 max-h-[50vh]">
            {searchResults.length === 0 && !searching && (
              <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                Nhập tên bài hát để tìm kiếm
              </p>
            )}
            {searchResults.map((track) => (
              <div key={track.videoId} className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-50"}`}>
                <img src={track.thumbnail} alt="" className="w-12 h-12 rounded object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>{track.title}</p>
                  <p className={`text-xs truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>{track.artist} • {track.duration}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => addToPlaylist(track)}
                  className={`shrink-0 h-8 w-8 ${playlist.find(t => t.videoId === track.videoId) ? "text-green-500" : (isDark ? "text-gray-400 hover:text-pink-400" : "text-gray-500 hover:text-pink-500")}`}
                  disabled={!!playlist.find(t => t.videoId === track.videoId)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Playlist Dialog */}
      <Dialog open={playlistOpen} onOpenChange={setPlaylistOpen}>
        <DialogContent className={`max-w-md max-h-[70vh] flex flex-col ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white"}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? "text-gray-100" : ""}>
              <div className="flex items-center gap-2">
                <ListMusic className="h-5 w-5" />
                Playlist ({playlist.length} bài)
              </div>
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1">
            {playlist.length === 0 ? (
              <div className={`text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                <Music className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Playlist trống</p>
                <Button variant="ghost" onClick={() => { setPlaylistOpen(false); setSearchOpen(true); }} className="mt-2 text-pink-500">
                  Thêm bài hát
                </Button>
              </div>
            ) : (
              playlist.map((track, i) => (
                <div
                  key={`${track.videoId}-${i}`}
                  className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                    i === currentIndex
                      ? (isDark ? "bg-pink-900/30 border border-pink-500/30" : "bg-pink-50 border border-pink-200")
                      : (isDark ? "hover:bg-gray-800" : "hover:bg-gray-50")
                  }`}
                  onClick={() => playTrack(i)}
                >
                  <div className="relative w-10 h-10 shrink-0">
                    <img src={track.thumbnail} alt="" className="w-10 h-10 rounded object-cover" />
                    {i === currentIndex && isPlaying && (
                      <div className="absolute inset-0 bg-black/40 rounded flex items-center justify-center">
                        <div className="flex gap-0.5">
                          <div className="w-0.5 h-3 bg-pink-400 animate-pulse" style={{ animationDelay: "0ms" }} />
                          <div className="w-0.5 h-3 bg-pink-400 animate-pulse" style={{ animationDelay: "150ms" }} />
                          <div className="w-0.5 h-3 bg-pink-400 animate-pulse" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${i === currentIndex ? "text-pink-500" : (isDark ? "text-gray-100" : "text-gray-900")}`}>{track.title}</p>
                    <p className={`text-xs truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>{track.artist} • {track.duration}</p>
                  </div>
                  <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); removeFromPlaylist(i); }} className={`h-7 w-7 shrink-0 ${isDark ? "text-gray-500 hover:text-red-400" : "text-gray-400 hover:text-red-500"}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Bottom Player Bar */}
      {showPlayer && (
        <div className={`fixed bottom-0 left-0 right-0 z-[60] border-t transition-all duration-300 ${isDark ? "bg-gray-950/95 border-gray-800 backdrop-blur-xl" : "bg-white/95 border-gray-200 backdrop-blur-xl"}`}>
          {/* Progress bar thin line on top */}
          <div className="h-1 w-full relative cursor-pointer" onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = (e.clientX - rect.left) / rect.width;
            seekTo([pct * duration]);
          }}>
            <div className={`h-full ${isDark ? "bg-gray-800" : "bg-gray-200"}`} />
            <div className="h-full bg-pink-500 absolute top-0 left-0 transition-all" style={{ width: `${duration > 0 ? (progress / duration) * 100 : 0}%` }} />
          </div>

          <div className="flex items-center gap-2 px-3 py-2 lg:px-6">
            {/* Track info */}
            <div className="flex items-center gap-3 min-w-0 flex-1 lg:flex-[2]">
              <img src={currentTrack.thumbnail} alt="" className="w-10 h-10 lg:w-12 lg:h-12 rounded-lg object-cover shrink-0 shadow-md" />
              <div className="min-w-0">
                <p className={`text-xs lg:text-sm font-semibold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>{currentTrack.title}</p>
                <p className={`text-[10px] lg:text-xs truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>{currentTrack.artist}</p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1 lg:gap-2 shrink-0">
              <Button variant="ghost" size="icon" onClick={() => setShuffle(v => !v)} className={`hidden lg:flex h-8 w-8 ${shuffleOn ? "text-pink-500" : (isDark ? "text-gray-400" : "text-gray-500")}`}>
                <Shuffle className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={playPrev} className={`h-8 w-8 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                <SkipBack className="h-4 w-4" />
              </Button>
              <Button size="icon" onClick={togglePlay} className={`h-9 w-9 lg:h-10 lg:w-10 rounded-full ${isDark ? "bg-white text-black hover:bg-gray-200" : "bg-gray-900 text-white hover:bg-gray-800"}`}>
                {isPlaying ? <Pause className="h-4 w-4 lg:h-5 lg:w-5" /> : <Play className="h-4 w-4 lg:h-5 lg:w-5 ml-0.5" />}
              </Button>
              <Button variant="ghost" size="icon" onClick={playNext} className={`h-8 w-8 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                <SkipForward className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={cycleLoop} className={`hidden lg:flex h-8 w-8 ${loopMode !== "off" ? "text-pink-500" : (isDark ? "text-gray-400" : "text-gray-500")}`}>
                {loopMode === "one" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </Button>
            </div>

            {/* Time + Volume (desktop) */}
            <div className="hidden lg:flex items-center gap-3 flex-1 justify-end">
              <span className={`text-[10px] tabular-nums ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {formatTime(progress)} / {formatTime(duration)}
              </span>
              <Button variant="ghost" size="icon" onClick={toggleMute} className={`h-8 w-8 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </Button>
              <Slider
                value={[isMuted ? 0 : volume]}
                onValueChange={changeVolume}
                max={100}
                step={1}
                className="w-24"
              />
            </div>

            {/* Playlist + Search + Close */}
            <div className="flex items-center gap-0.5 lg:gap-1 shrink-0">
              <Button variant="ghost" size="icon" onClick={() => setPlaylistOpen(true)} className={`h-8 w-8 ${isDark ? "text-gray-400 hover:text-gray-200" : "text-gray-500 hover:text-gray-700"}`}>
                <ListMusic className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)} className={`h-8 w-8 ${isDark ? "text-gray-400 hover:text-gray-200" : "text-gray-500 hover:text-gray-700"}`}>
                <Plus className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={onToggle} className={`h-8 w-8 ${isDark ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"}`}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Mobile: extra controls row */}
          <div className="flex lg:hidden items-center justify-between px-3 pb-2">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setShuffle(v => !v)} className={`h-7 w-7 ${shuffleOn ? "text-pink-500" : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                <Shuffle className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={cycleLoop} className={`h-7 w-7 ${loopMode !== "off" ? "text-pink-500" : (isDark ? "text-gray-500" : "text-gray-400")}`}>
                {loopMode === "one" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <span className={`text-[10px] tabular-nums ${isDark ? "text-gray-600" : "text-gray-400"}`}>
              {formatTime(progress)} / {formatTime(duration)}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" onClick={toggleMute} className={`h-7 w-7 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {isMuted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Music toggle button when player is hidden but has tracks */}
      {!visible && playlist.length > 0 && currentTrack && (
        <Button
          onClick={onToggle}
          size="icon"
          className={`fixed bottom-4 right-4 z-50 h-12 w-12 rounded-full shadow-lg ${isDark ? "bg-pink-600 hover:bg-pink-700 text-white" : "bg-pink-500 hover:bg-pink-600 text-white"}`}
        >
          <Music className="h-5 w-5" />
        </Button>
      )}

      {/* Floating music search trigger from header */}
      {visible && !currentTrack && (
        <div className={`fixed bottom-0 left-0 right-0 z-[60] border-t p-3 ${isDark ? "bg-gray-950/95 border-gray-800" : "bg-white/95 border-gray-200"}`}>
          <Button
            onClick={() => setSearchOpen(true)}
            className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
          >
            <Search className="h-4 w-4 mr-2" /> Tìm và thêm bài hát
          </Button>
        </div>
      )}
    </>
  );
};

export default MusicPlayer;
