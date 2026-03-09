import { useState, useEffect, useCallback } from "react";
import { Loader2, Gift, Calendar, Newspaper, Copy, Check, ExternalLink, ChevronDown, Sparkles, Clock, Zap, Users, Search, Star, Swords, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import genshinImg from "@/assets/genshin-impact.png";
import starRailImg from "@/assets/honkai-star-rail.png";
import zenlessImg from "@/assets/zenless-zone-zero.png";
import honkaiImg from "@/assets/honkai-impact-3rd.png";
import themisImg from "@/assets/tears-of-themis.png";
import hoyoLogo from "@/assets/hoyoverse-logo.png";

const API_BASE = "https://api.ennead.cc/mihoyo";

interface Game {
  slug: string;
  name: string;
  shortName: string;
  image: string;
  hasCalendar: boolean;
  hasCharacters: boolean;
  color: string;
  accentColor: string;
}

const GAMES: Game[] = [
  { slug: "genshin", name: "Genshin Impact", shortName: "Genshin", image: genshinImg, hasCalendar: true, hasCharacters: true, color: "from-amber-500/20 to-orange-500/20", accentColor: "amber" },
  { slug: "starrail", name: "Honkai: Star Rail", shortName: "Star Rail", image: starRailImg, hasCalendar: true, hasCharacters: true, color: "from-blue-500/20 to-indigo-500/20", accentColor: "blue" },
  { slug: "zenless", name: "Zenless Zone Zero", shortName: "ZZZ", image: zenlessImg, hasCalendar: true, hasCharacters: true, color: "from-cyan-500/20 to-teal-500/20", accentColor: "cyan" },
  { slug: "honkai", name: "Honkai Impact 3rd", shortName: "HI3rd", image: honkaiImg, hasCalendar: true, hasCharacters: true, color: "from-purple-500/20 to-pink-500/20", accentColor: "purple" },
  { slug: "themis", name: "Tears of Themis", shortName: "Themis", image: themisImg, hasCalendar: true, hasCharacters: true, color: "from-rose-500/20 to-pink-500/20", accentColor: "rose" },
];

type TabType = "codes" | "calendar" | "news" | "characters";

interface Code { code: string; rewards: string[]; }
interface CodesData { active: Code[]; inactive: Code[]; }
interface CalendarEvent {
  id: number; name: string; description?: string; image_url?: string; type_name?: string;
  start_time: number; end_time: number;
  rewards?: { name: string; icon?: string; amount?: number; rarity?: string }[];
}
interface CalendarBanner {
  id: number; name: string; version?: string;
  characters?: { name: string; icon?: string; element?: string; rarity: number; path?: string }[];
  weapons?: { name: string; icon?: string; rarity: number }[];
  light_cones?: { name: string; icon?: string; rarity: number; path?: string }[];
  start_time: number; end_time: number;
}
interface CalendarData { events: CalendarEvent[]; banners: CalendarBanner[]; challenges?: CalendarEvent[]; }
interface NewsItem { id: string; title: string; description?: string; created_at: number; banner?: string; url?: string; type: string; }

interface GameCharacter {
  id: string | number;
  name: string;
  rarity: number;
  element: string;
  weaponOrPath: string;
  imageUrl: string | null;
}

interface SpaceHoyoverseTabProps { isDark: boolean; }

const ELEMENT_COLORS: Record<string, string> = {
  pyro: "#EF7938", hydro: "#4BC3F1", electro: "#B08FC2", cryo: "#9FD6E3",
  anemo: "#74C2A8", geo: "#F0B232", dendro: "#A0C951",
  fire: "#EF7938", ice: "#9FD6E3", lightning: "#C17DC8", wind: "#74C2A8",
  physical: "#C4C4C4", quantum: "#6A6DCA", imaginary: "#F3D659",
  ether: "#FFD700", electric: "#9B59B6", frost: "#5DADE2",
};

const getElementColor = (element: string) => ELEMENT_COLORS[element?.toLowerCase()] || "#888";

// Static character data for games without reliable APIs - including basic placeholder images
const ZZZ_CHARACTERS: GameCharacter[] = [
  { id: "ellen", name: "Ellen Joe", rarity: 5, element: "Ice", weaponOrPath: "Attack", imageUrl: "https://i.postimg.cc/FFHmrKTp/ellen-joe.png" },
  { id: "zhu-yuan", name: "Zhu Yuan", rarity: 5, element: "Ether", weaponOrPath: "Attack", imageUrl: "https://i.postimg.cc/jqwGGd3H/zhu-yuan.png" },
  { id: "miyabi", name: "Miyabi", rarity: 5, element: "Ice", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/FzJRKWYM/miyabi.png" },
  { id: "jane-doe", name: "Jane Doe", rarity: 5, element: "Physical", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/L8dKQDpg/jane-doe.png" },
  { id: "lighter", name: "Lighter", rarity: 5, element: "Fire", weaponOrPath: "Stun", imageUrl: "https://i.postimg.cc/4N3pPLcV/lighter.png" },
  { id: "burnice", name: "Burnice", rarity: 5, element: "Fire", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/28CgTXCm/burnice.png" },
  { id: "caesar", name: "Caesar", rarity: 5, element: "Physical", weaponOrPath: "Defense", imageUrl: "https://i.postimg.cc/yN0QrKhR/caesar.png" },
  { id: "yanagi", name: "Yanagi", rarity: 5, element: "Electric", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/GpDMfLST/yanagi.png" },
  { id: "astra-yao", name: "Astra Yao", rarity: 5, element: "Ether", weaponOrPath: "Support", imageUrl: "https://i.postimg.cc/4xVR2r0X/astra-yao.png" },
  { id: "evelyn", name: "Evelyn", rarity: 5, element: "Fire", weaponOrPath: "Attack", imageUrl: "https://i.postimg.cc/9Xnr2Vh0/evelyn.png" },
  { id: "harumasa", name: "Harumasa", rarity: 5, element: "Electric", weaponOrPath: "Attack", imageUrl: "https://i.postimg.cc/kXGhpjJN/harumasa.png" },
  { id: "anby", name: "Anby Demara", rarity: 4, element: "Electric", weaponOrPath: "Stun", imageUrl: "https://i.postimg.cc/7ZVz1jdK/anby.png" },
  { id: "nicole", name: "Nicole Demara", rarity: 4, element: "Ether", weaponOrPath: "Support", imageUrl: "https://i.postimg.cc/kMkD0QXV/nicole.png" },
  { id: "billy", name: "Billy Kid", rarity: 4, element: "Physical", weaponOrPath: "Attack", imageUrl: "https://i.postimg.cc/kMHWKDTF/billy.png" },
  { id: "soukaku", name: "Soukaku", rarity: 4, element: "Ice", weaponOrPath: "Support", imageUrl: "https://i.postimg.cc/CxN24QHq/soukaku.png" },
  { id: "lucy", name: "Lucy", rarity: 4, element: "Fire", weaponOrPath: "Support", imageUrl: "https://i.postimg.cc/X7L1dRSN/lucy.png" },
  { id: "piper", name: "Piper", rarity: 4, element: "Physical", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/7LhQyCQL/piper.png" },
  { id: "koleda", name: "Koleda", rarity: 5, element: "Fire", weaponOrPath: "Stun", imageUrl: "https://i.postimg.cc/wTxf8bHB/koleda.png" },
  { id: "rina", name: "Rina", rarity: 5, element: "Electric", weaponOrPath: "Support", imageUrl: "https://i.postimg.cc/d0zyGhJj/rina.png" },
  { id: "grace", name: "Grace Howard", rarity: 5, element: "Electric", weaponOrPath: "Anomaly", imageUrl: "https://i.postimg.cc/Pf8g5KQF/grace.png" },
];

const HI3_CHARACTERS: GameCharacter[] = [
  { id: "kiana", name: "Kiana Kaslana", rarity: 5, element: "Physical", weaponOrPath: "Herrscher", imageUrl: "https://i.postimg.cc/NjNdZBTg/kiana.png" },
  { id: "mei", name: "Raiden Mei", rarity: 5, element: "Lightning", weaponOrPath: "Herrscher", imageUrl: "https://i.postimg.cc/jjgfqYvx/mei.png" },
  { id: "bronya", name: "Bronya Zaychik", rarity: 5, element: "Ice", weaponOrPath: "Herrscher", imageUrl: "https://i.postimg.cc/Y0LkD4Pk/bronya.png" },
  { id: "seele", name: "Seele Vollerei", rarity: 5, element: "Quantum", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/VLjGzKdZ/seele.png" },
  { id: "fu-hua", name: "Fu Hua", rarity: 5, element: "Fire", weaponOrPath: "Herrscher", imageUrl: "https://i.postimg.cc/MGFHvdBj/fuhua.png" },
  { id: "elysia", name: "Elysia", rarity: 5, element: "Ice", weaponOrPath: "Herrscher", imageUrl: "https://i.postimg.cc/MpgvZ8TL/elysia.png" },
  { id: "aponia", name: "Aponia", rarity: 5, element: "Lightning", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/8z4rJNLt/aponia.png" },
  { id: "durandal", name: "Durandal", rarity: 5, element: "Physical", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/5y1PJb2t/durandal.png" },
  { id: "rita", name: "Rita Rossweisse", rarity: 5, element: "Ice", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/bNRZ0bD8/rita.png" },
  { id: "sakura", name: "Yae Sakura", rarity: 5, element: "Fire", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/FFCmxZbp/sakura.png" },
  { id: "theresa", name: "Theresa Apocalypse", rarity: 4, element: "Physical", weaponOrPath: "A-Rank", imageUrl: "https://i.postimg.cc/KYvTf7jn/theresa.png" },
  { id: "himeko", name: "Murata Himeko", rarity: 5, element: "Fire", weaponOrPath: "S-Rank", imageUrl: "https://i.postimg.cc/8zFCvMgf/himeko.png" },
];

const THEMIS_CHARACTERS: GameCharacter[] = [
  { id: "luke", name: "Luke Pearce", rarity: 5, element: "♥", weaponOrPath: "Childhood Friend", imageUrl: "https://i.postimg.cc/0y7fSvrp/luke.png" },
  { id: "artem", name: "Artem Wing", rarity: 5, element: "♦", weaponOrPath: "Senior Partner", imageUrl: "https://i.postimg.cc/tTGBhP2h/artem.png" },
  { id: "vyn", name: "Vyn Richter", rarity: 5, element: "♣", weaponOrPath: "Psychiatrist", imageUrl: "https://i.postimg.cc/ZnCqJVhX/vyn.png" },
  { id: "marius", name: "Marius von Hagen", rarity: 5, element: "♠", weaponOrPath: "CEO", imageUrl: "https://i.postimg.cc/YS5JCm0f/marius.png" },
];

const SpaceHoyoverseTab = ({ isDark }: SpaceHoyoverseTabProps) => {
  const { toast } = useToast();
  const [selectedGame, setSelectedGame] = useState<string>("genshin");
  const [activeTab, setActiveTab] = useState<TabType>("codes");
  const [loading, setLoading] = useState(false);
  const [codesData, setCodesData] = useState<CodesData | null>(null);
  const [calendarData, setCalendarData] = useState<CalendarData | null>(null);
  const [newsData, setNewsData] = useState<NewsItem[]>([]);
  const [newsType, setNewsType] = useState<"events" | "notices" | "info">("events");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [characters, setCharacters] = useState<GameCharacter[]>([]);
  const [charSearch, setCharSearch] = useState("");
  const [charFilter, setCharFilter] = useState<"all" | "5" | "4">("all");
  const [charsLoaded, setCharsLoaded] = useState<Record<string, boolean>>({});

  const game = GAMES.find(g => g.slug === selectedGame)!;

const fetchCharacters = useCallback(async (gameSlug: string) => {
    if (charsLoaded[gameSlug]) return;
    
    try {
      if (gameSlug === "genshin") {
        // Use genshin.jmp.blue API - fetch list first
        const res = await fetch("https://genshin.jmp.blue/characters");
        if (!res.ok) throw new Error("Failed to fetch character list");
        const charNames: string[] = await res.json();
        
        // Fetch details in smaller batches to avoid rate limits
        const batchSize = 15;
        const allChars: GameCharacter[] = [];
        
        for (let i = 0; i < Math.min(charNames.length, 90); i += batchSize) {
          const batch = charNames.slice(i, i + batchSize);
          const results = await Promise.allSettled(
            batch.map(async (name) => {
              try {
                const detailRes = await fetch(`https://genshin.jmp.blue/characters/${name}`);
                if (!detailRes.ok) return null;
                const detail = await detailRes.json();
                return {
                  id: name,
                  name: detail.name || name,
                  rarity: detail.rarity || 4,
                  element: detail.vision || "Unknown",
                  weaponOrPath: detail.weapon || "Unknown",
                  imageUrl: `https://genshin.jmp.blue/characters/${name}/icon-big`,
                } as GameCharacter;
              } catch { return null; }
            })
          );
          results.forEach(r => {
            if (r.status === "fulfilled" && r.value) allChars.push(r.value);
          });
        }
        
        setCharacters(allChars);
        setCharsLoaded(prev => ({ ...prev, genshin: true }));
      } else if (gameSlug === "starrail") {
        // Try multiple HSR API sources
        let chars: GameCharacter[] = [];
        
        // Try StarDB API first
        try {
          const res = await fetch("https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_min/en/characters.json");
          if (res.ok) {
            const data = await res.json();
            chars = Object.entries(data).map(([id, c]: [string, any]) => ({
              id,
              name: c.name || "",
              rarity: c.rarity || 4,
              element: c.element || "Unknown",
              weaponOrPath: c.path || "Unknown",
              imageUrl: c.icon ? `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/${c.icon}` : null,
            }));
          }
        } catch { /* fallback below */ }
        
        // Fallback: try another API
        if (chars.length === 0) {
          try {
            const res = await fetch("https://api.hakush.in/hsr/data/en/character.json");
            if (res.ok) {
              const data = await res.json();
              chars = Object.entries(data).map(([id, c]: [string, any]) => ({
                id,
                name: c.en || c.name || "",
                rarity: c.rank || 4,
                element: c.element || "Unknown",
                weaponOrPath: c.path || "Unknown",
                imageUrl: `https://api.hakush.in/hsr/UI/avatarshopicon/${id}.webp`,
              }));
            }
          } catch { /* use empty */ }
        }
        
        setCharacters(chars);
        setCharsLoaded(prev => ({ ...prev, starrail: true }));
      } else if (gameSlug === "zenless") {
        // Try Hakushin API for ZZZ
        try {
          const res = await fetch("https://api.hakush.in/zzz/data/en/character.json");
          if (res.ok) {
            const data = await res.json();
            const chars = Object.entries(data).map(([id, c]: [string, any]) => ({
              id,
              name: c.en || c.name || c.CharacterName || "",
              rarity: c.Rarity === "S" ? 5 : 4,
              element: c.ElementType || c.element || "Unknown",
              weaponOrPath: c.CharacterSpeciality || c.type || "Unknown",
              imageUrl: `https://api.hakush.in/zzz/UI/avatar/${id}.webp`,
            }));
            setCharacters(chars);
          } else {
            throw new Error("API failed");
          }
        } catch {
          // Fallback to static data
          setCharacters(ZZZ_CHARACTERS);
        }
        setCharsLoaded(prev => ({ ...prev, zenless: true }));
      } else if (gameSlug === "honkai") {
        // Try Hakushin API for HI3
        try {
          const res = await fetch("https://api.hakush.in/hi3/data/en/character.json");
          if (res.ok) {
            const data = await res.json();
            const chars = Object.entries(data).map(([id, c]: [string, any]) => ({
              id,
              name: c.en || c.name || "",
              rarity: c.rank === "S" ? 5 : 4,
              element: c.element || "Physical",
              weaponOrPath: c.type || "Unknown",
              imageUrl: `https://api.hakush.in/hi3/UI/avatar/${id}.webp`,
            }));
            setCharacters(chars);
          } else {
            throw new Error("API failed");
          }
        } catch {
          // Fallback to static data
          setCharacters(HI3_CHARACTERS);
        }
        setCharsLoaded(prev => ({ ...prev, honkai: true }));
      } else if (gameSlug === "themis") {
        setCharacters(THEMIS_CHARACTERS);
        setCharsLoaded(prev => ({ ...prev, themis: true }));
      }
    } catch (err) {
      console.error("Character fetch error:", err);
      setCharacters([]);
      toast({ title: "Không thể tải danh sách nhân vật", variant: "destructive" });
    }
  }, [charsLoaded, toast]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "codes") {
        const res = await fetch(`${API_BASE}/${selectedGame}/codes`);
        if (!res.ok) throw new Error("Failed");
        setCodesData(await res.json());
      } else if (activeTab === "calendar") {
        const res = await fetch(`${API_BASE}/${selectedGame}/calendar`);
        if (!res.ok) {
          // For games without calendar API, set empty data
          if (selectedGame === "zenless" || selectedGame === "honkai" || selectedGame === "themis") {
            setCalendarData({ events: [], banners: [] });
            setLoading(false);
            return;
          }
          throw new Error("Failed");
        }
        setCalendarData(await res.json());
      } else if (activeTab === "characters") {
        await fetchCharacters(selectedGame);
      } else {
        const res = await fetch(`${API_BASE}/${selectedGame}/news/${newsType}?lang=vi`);
        if (!res.ok) throw new Error("Failed");
        setNewsData(await res.json());
      }
    } catch {
      if (activeTab === "characters") {
        // Already handled in fetchCharacters
      } else if (activeTab === "calendar" && (selectedGame === "zenless" || selectedGame === "honkai" || selectedGame === "themis")) {
        // Silently set empty data for games without calendar support
        setCalendarData({ events: [], banners: [] });
      } else {
        toast({ title: "Không thể tải dữ liệu", variant: "destructive" });
      }
    }
    setLoading(false);
  }, [selectedGame, activeTab, newsType, toast, fetchCharacters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({ title: `Đã sao chép: ${code}` });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const formatTime = (ts: number) =>
    new Date(ts * 1000).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

  const isActive = (s: number, e: number) => { const n = Date.now() / 1000; return n >= s && n <= e; };

  const getTimeRemaining = (endTime: number) => {
    const diff = endTime * 1000 - Date.now();
    if (diff <= 0) return "Đã kết thúc";
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    if (days > 0) return `${days} ngày ${hours}h`;
    return `${hours}h`;
  };

  const getFilteredChars = () => {
    let chars = [...characters];
    if (charFilter !== "all") chars = chars.filter(c => c.rarity === Number(charFilter));
    if (charSearch) {
      const q = charSearch.toLowerCase();
      chars = chars.filter(c => c.name.toLowerCase().includes(q));
    }
    return chars.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: "codes", label: "Codes", icon: <Gift className="h-3.5 w-3.5" /> },
    { id: "calendar", label: "Lịch", icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "characters", label: "Nhân vật", icon: <Users className="h-3.5 w-3.5" /> },
    { id: "news", label: "Tin tức", icon: <Newspaper className="h-3.5 w-3.5" /> },
  ];

  const cardClass = isDark
    ? "bg-white/[0.04] backdrop-blur-sm border border-white/[0.08] hover:border-white/[0.15]"
    : "bg-white/70 backdrop-blur-sm border border-pink-100/60 shadow-sm hover:shadow-md";

  return (
    <div className="px-3 py-4 space-y-4 max-w-2xl mx-auto">
      {/* Header with logo */}
      <div className="flex items-center gap-3">
        <img src={hoyoLogo} alt="HoYoverse" className="h-8 w-8 rounded-full" />
        <div>
          <h2 className={`text-lg font-bold leading-tight ${isDark ? "text-gray-100" : "text-gray-900"}`}>HoYoverse Hub</h2>
          <p className={`text-[11px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Codes • Events • Characters • News</p>
        </div>
      </div>

      {/* Game Selector */}
      <div className="grid grid-cols-5 gap-1.5">
        {GAMES.map(g => {
          const sel = selectedGame === g.slug;
          return (
            <button
              key={g.slug}
              onClick={() => setSelectedGame(g.slug)}
              className={`flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-xl transition-all duration-200 ${
                sel
                  ? `bg-gradient-to-br ${g.color} ring-1 ${isDark ? "ring-white/20" : "ring-pink-300"}`
                  : isDark
                    ? "bg-white/[0.04] hover:bg-white/[0.08]"
                    : "bg-gray-50 hover:bg-gray-100"
              }`}
            >
              <div className={`h-10 w-10 rounded-lg overflow-hidden transition-all ${sel ? "shadow-lg scale-105" : "opacity-60"}`}>
                <img src={g.image} alt={g.name} className="h-full w-full object-cover" />
              </div>
              <span className={`text-[10px] font-medium leading-tight text-center line-clamp-1 ${
                sel
                  ? isDark ? "text-white" : "text-gray-900"
                  : isDark ? "text-gray-500" : "text-gray-400"
              }`}>
                {g.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Selector */}
      <div className={`flex gap-1 p-1 rounded-xl ${isDark ? "bg-white/[0.04]" : "bg-gray-100/80"}`}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-semibold transition-all duration-200 ${
              activeTab === tab.id
                ? isDark
                  ? "bg-gradient-to-r from-purple-500/30 to-pink-500/20 text-purple-300 shadow-sm"
                  : "bg-white text-purple-700 shadow-sm"
                : isDark
                  ? "text-gray-500 hover:text-gray-300"
                  : "text-gray-400 hover:text-gray-600"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isDark ? "bg-purple-500/10" : "bg-purple-50"}`}>
            <Loader2 className={`h-5 w-5 animate-spin ${isDark ? "text-purple-400" : "text-purple-500"}`} />
          </div>
          <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Đang tải...</p>
        </div>
      ) : (
        <>
          {/* ── CODES TAB ── */}
          {activeTab === "codes" && codesData && (
            <div className="space-y-2.5">
              {codesData.active.length === 0 ? (
                <div className={`text-center py-12 rounded-2xl ${isDark ? "bg-white/[0.02]" : "bg-gray-50/50"}`}>
                  <div className={`h-12 w-12 rounded-full mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
                    <Gift className={`h-5 w-5 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                  </div>
                  <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không có mã đang hoạt động</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                    <p className={`text-xs font-semibold ${isDark ? "text-green-400" : "text-green-600"}`}>
                      {codesData.active.length} mã đang hoạt động
                    </p>
                  </div>
                  {codesData.active.map((code, i) => (
                    <div key={`active-${i}`} className={`rounded-xl p-3.5 transition-all duration-200 ${cardClass}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${isDark ? "bg-purple-500/15" : "bg-purple-50"}`}>
                            <Gift className={`h-4 w-4 ${isDark ? "text-purple-400" : "text-purple-500"}`} />
                          </div>
                          <code className={`text-sm font-mono font-bold truncate ${isDark ? "text-purple-300" : "text-purple-600"}`}>
                            {code.code}
                          </code>
                        </div>
                        <Button
                          size="sm" variant="ghost"
                          onClick={() => copyCode(code.code)}
                          className={`h-8 w-8 p-0 shrink-0 rounded-lg ${
                            copiedCode === code.code
                              ? "text-green-400 bg-green-500/10"
                              : isDark ? "text-gray-400 hover:bg-white/10" : "text-gray-500 hover:bg-gray-100"
                          }`}
                        >
                          {copiedCode === code.code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      {code.rewards.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5 ml-[42px]">
                          {code.rewards.map((r, j) => (
                            <span key={j} className={`text-[10px] px-2 py-0.5 rounded-md font-medium ${isDark ? "bg-white/[0.06] text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </>
              )}

              {codesData.inactive.length > 0 && (
                <div className="pt-2">
                  <button
                    onClick={() => setShowInactive(!showInactive)}
                    className={`flex items-center gap-1.5 text-xs font-medium ${isDark ? "text-gray-500 hover:text-gray-400" : "text-gray-400 hover:text-gray-500"}`}
                  >
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${showInactive ? "rotate-180" : ""}`} />
                    Đã hết hạn ({codesData.inactive.length})
                  </button>
                  {showInactive && (
                    <div className="space-y-2 mt-2">
                      {codesData.inactive.map((code, i) => (
                        <div key={`inactive-${i}`} className={`rounded-xl p-3 opacity-40 ${isDark ? "bg-white/[0.02] border border-white/[0.05]" : "bg-gray-50 border border-gray-100"}`}>
                          <code className={`text-sm font-mono line-through ${isDark ? "text-gray-500" : "text-gray-400"}`}>{code.code}</code>
                          {code.rewards.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {code.rewards.map((r, j) => (
                                <span key={j} className={`text-[10px] px-1.5 py-0.5 rounded-md ${isDark ? "bg-white/[0.04] text-gray-600" : "bg-gray-100 text-gray-400"}`}>{r}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── CALENDAR TAB ── */}
          {activeTab === "calendar" && calendarData && (
            <div className="space-y-4">
              {calendarData.banners && calendarData.banners.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className={`h-3.5 w-3.5 ${isDark ? "text-yellow-400" : "text-yellow-500"}`} />
                    <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? "text-yellow-400/80" : "text-yellow-600"}`}>
                      Banner
                    </p>
                  </div>
                  {calendarData.banners.map((banner) => {
                    const active = isActive(banner.start_time, banner.end_time);
                    return (
                      <div key={banner.id} className={`rounded-xl p-3.5 transition-all ${cardClass}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{banner.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Clock className={`h-3 w-3 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                              <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                {formatTime(banner.start_time)} – {formatTime(banner.end_time)}
                              </span>
                              {active && (
                                <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold ${isDark ? "bg-green-500/15 text-green-400" : "bg-green-50 text-green-600"}`}>
                                  {getTimeRemaining(banner.end_time)} còn lại
                                </span>
                              )}
                            </div>
                          </div>
                          {banner.version && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold shrink-0 ${isDark ? "bg-purple-500/15 text-purple-300" : "bg-purple-50 text-purple-600"}`}>
                              v{banner.version}
                            </span>
                          )}
                        </div>
                        {banner.characters && banner.characters.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-3">
                            {banner.characters.map((char, i) => (
                              <div key={i} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg ${isDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                                {char.icon && <img src={char.icon} alt={char.name} className="h-6 w-6 rounded-full" />}
                                <span className={`text-[11px] font-semibold ${char.rarity === 5 ? (isDark ? "text-yellow-400" : "text-yellow-600") : (isDark ? "text-purple-400" : "text-purple-600")}`}>
                                  {char.name}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {(banner.weapons || banner.light_cones) && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {(banner.weapons || banner.light_cones || []).map((item, i) => (
                              <div key={i} className="flex items-center gap-1">
                                {item.icon && <img src={item.icon} alt={item.name} className="h-5 w-5 rounded" />}
                                <span className={`text-[10px] ${isDark ? "text-gray-400" : "text-gray-500"}`}>{item.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {calendarData.events && calendarData.events.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Calendar className={`h-3.5 w-3.5 ${isDark ? "text-blue-400" : "text-blue-500"}`} />
                    <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? "text-blue-400/80" : "text-blue-600"}`}>
                      Sự kiện ({calendarData.events.length})
                    </p>
                  </div>
                  {calendarData.events.map((event) => {
                    const active = isActive(event.start_time, event.end_time);
                    return (
                      <div key={event.id} className={`rounded-xl overflow-hidden transition-all ${cardClass}`}>
                        {event.image_url && (
                          <div className="relative">
                            <img src={event.image_url} alt={event.name} className="w-full h-28 object-cover" />
                            {active && (
                              <div className="absolute top-2 right-2">
                                <span className="text-[9px] px-2 py-1 rounded-md font-bold bg-green-500/90 text-white backdrop-blur-sm flex items-center gap-1">
                                  <Zap className="h-2.5 w-2.5" /> LIVE
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="p-3.5">
                          <p className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{event.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Clock className={`h-3 w-3 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                            <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                              {formatTime(event.start_time)} – {formatTime(event.end_time)}
                            </span>
                          </div>
                          {event.rewards && event.rewards.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2.5">
                              {event.rewards.slice(0, 6).map((r, i) => (
                                <span key={i} className={`text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1 font-medium ${isDark ? "bg-white/[0.06] text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                                  {r.icon && <img src={r.icon} alt="" className="h-3.5 w-3.5" />}
                                  {r.name}{r.amount ? ` ×${r.amount}` : ""}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {calendarData.challenges && calendarData.challenges.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Zap className={`h-3.5 w-3.5 ${isDark ? "text-red-400" : "text-red-500"}`} />
                    <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? "text-red-400/80" : "text-red-600"}`}>Thử thách</p>
                  </div>
                  {calendarData.challenges.map((ch) => (
                    <div key={ch.id} className={`rounded-xl p-3.5 transition-all ${cardClass}`}>
                      <p className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{ch.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock className={`h-3 w-3 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                        <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                          {formatTime(ch.start_time)} – {formatTime(ch.end_time)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Empty calendar state */}
              {(!calendarData.banners || calendarData.banners.length === 0) && 
               (!calendarData.events || calendarData.events.length === 0) && 
               (!calendarData.challenges || calendarData.challenges.length === 0) && (
                <div className={`text-center py-12 rounded-2xl ${isDark ? "bg-white/[0.02]" : "bg-gray-50/50"}`}>
                  <div className={`h-12 w-12 rounded-full mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
                    <Calendar className={`h-5 w-5 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                  </div>
                  <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    {(selectedGame === "zenless" || selectedGame === "honkai" || selectedGame === "themis") 
                      ? `Lịch sự kiện ${game.shortName} chưa được hỗ trợ`
                      : "Chưa có dữ liệu lịch"}
                  </p>
                  {(selectedGame === "zenless" || selectedGame === "honkai" || selectedGame === "themis") && (
                    <p className={`text-xs mt-1 ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                      Hãy kiểm tra trang Tin tức để biết thông tin mới nhất
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── CHARACTERS TAB ── */}
          {activeTab === "characters" && (
            <div className="space-y-3">
              {/* Search & Filter */}
              <div className="flex gap-2">
                <div className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-xl ${isDark ? "bg-white/[0.04] border border-white/[0.08]" : "bg-gray-50 border border-gray-200"}`}>
                  <Search className={`h-3.5 w-3.5 shrink-0 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                  <input
                    type="text"
                    value={charSearch}
                    onChange={e => setCharSearch(e.target.value)}
                    placeholder="Tìm nhân vật..."
                    className={`bg-transparent text-xs w-full outline-none ${isDark ? "text-gray-200 placeholder:text-gray-600" : "text-gray-800 placeholder:text-gray-400"}`}
                  />
                </div>
                <div className="flex gap-1">
                  {(["all", "5", "4"] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setCharFilter(f)}
                      className={`px-2.5 py-2 rounded-lg text-[10px] font-bold transition-all ${
                        charFilter === f
                          ? f === "5"
                            ? "bg-yellow-500/20 text-yellow-400"
                            : f === "4"
                              ? "bg-purple-500/20 text-purple-400"
                              : isDark ? "bg-white/10 text-white" : "bg-gray-200 text-gray-800"
                          : isDark ? "bg-white/[0.04] text-gray-500" : "bg-gray-50 text-gray-400"
                      }`}
                    >
                      {f === "all" ? "All" : `★${f}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Characters Grid */}
              <div className="space-y-2">
                <p className={`text-[11px] font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {getFilteredChars().length} nhân vật
                </p>
                {getFilteredChars().length === 0 ? (
                  <div className={`text-center py-12 rounded-2xl ${isDark ? "bg-white/[0.02]" : "bg-gray-50/50"}`}>
                    <div className={`h-12 w-12 rounded-full mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
                      <Users className={`h-5 w-5 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                    </div>
                    <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>Không tìm thấy nhân vật</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {getFilteredChars().map(char => (
                      <div
                        key={char.id}
                        className={`rounded-xl p-3 transition-all ${cardClass}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 text-white font-black text-sm overflow-hidden"
                            style={{ backgroundColor: getElementColor(char.element) + "30", borderLeft: `3px solid ${getElementColor(char.element)}` }}
                          >
                            {char.imageUrl ? (
                              <img 
                                src={char.imageUrl} 
                                alt={char.name} 
                                className="h-full w-full object-cover" 
                                onError={(e) => { 
                                  const target = e.target as HTMLImageElement;
                                  target.style.display = 'none';
                                  if (target.parentElement) {
                                    target.parentElement.textContent = char.name.charAt(0);
                                  }
                                }} 
                              />
                            ) : (
                              char.name.charAt(0)
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                              {char.name}
                            </p>
                            <div className="flex items-center gap-1 mt-0.5">
                              <div className="flex">
                                {Array.from({ length: char.rarity }).map((_, i) => (
                                  <Star key={i} className={`h-2.5 w-2.5 fill-current ${char.rarity === 5 ? "text-yellow-400" : "text-purple-400"}`} />
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              <span
                                className="text-[9px] px-1.5 py-0.5 rounded font-semibold"
                                style={{ backgroundColor: getElementColor(char.element) + "20", color: getElementColor(char.element) }}
                              >
                                {char.element}
                              </span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5 ${isDark ? "bg-white/[0.06] text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                                {selectedGame === "genshin" ? <Swords className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}
                                {char.weaponOrPath}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── NEWS TAB ── */}
          {activeTab === "news" && (
            <div className="space-y-3">
              <div className="flex gap-1.5">
                {([
                  { id: "events" as const, label: "Sự kiện" },
                  { id: "notices" as const, label: "Thông báo" },
                  { id: "info" as const, label: "Thông tin" },
                ]).map(nt => (
                  <button
                    key={nt.id}
                    onClick={() => setNewsType(nt.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-200 ${
                      newsType === nt.id
                        ? isDark ? "bg-gradient-to-r from-purple-500/25 to-pink-500/15 text-purple-300" : "bg-purple-50 text-purple-700 shadow-sm"
                        : isDark ? "bg-white/[0.04] text-gray-500 hover:text-gray-300" : "bg-gray-50 text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    {nt.label}
                  </button>
                ))}
              </div>

              {newsData.length === 0 ? (
                <div className={`text-center py-12 rounded-2xl ${isDark ? "bg-white/[0.02]" : "bg-gray-50/50"}`}>
                  <div className={`h-12 w-12 rounded-full mx-auto mb-3 flex items-center justify-center ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
                    <Newspaper className={`h-5 w-5 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                  </div>
                  <p className={`text-sm font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>Chưa có tin tức</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {newsData.map(news => (
                    <a
                      key={news.id}
                      href={news.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block rounded-xl overflow-hidden transition-all duration-200 ${cardClass}`}
                    >
                      {news.banner && (
                        <img src={news.banner} alt="" className="w-full h-36 object-cover" />
                      )}
                      <div className="p-3.5">
                        <p className={`text-sm font-bold line-clamp-2 leading-snug ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                          {news.title}
                        </p>
                        {news.description && (
                          <p className={`text-xs mt-1.5 line-clamp-2 leading-relaxed ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            {news.description}
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-3">
                          <span className={`text-[10px] font-medium ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                            {formatTime(news.created_at)}
                          </span>
                          <span className={`text-[10px] flex items-center gap-1 font-medium ${isDark ? "text-purple-400/60" : "text-purple-300"}`}>
                            Đọc thêm <ExternalLink className="h-3 w-3" />
                          </span>
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SpaceHoyoverseTab;
