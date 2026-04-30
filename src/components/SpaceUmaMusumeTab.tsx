import { useState, useEffect, useCallback } from "react";
import { Users, Search, Star, Zap, Trophy, Heart, Sparkles, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import umaLogo from "@/assets/uma-musume-logo.png";

import { FancySpinner } from "@/components/FancySpinner";
const UMA_API = "https://www.tracenacademy.com/api";

interface UmaCharacter {
  id: number;
  name: string;
  nameEn: string;
  rarity: number;
  element: string;
  imageUrl: string | null;
  stats?: {
    speed?: number;
    stamina?: number;
    power?: number;
    guts?: number;
    wisdom?: number;
  };
}

interface SpaceUmaMusumeTabProps {
  isDark: boolean;
}

// Comprehensive static character data
const STATIC_CHARACTERS: UmaCharacter[] = [
  { id: 1, name: "スペシャルウィーク", nameEn: "Special Week", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 95, stamina: 90, power: 85, guts: 80, wisdom: 75 } },
  { id: 2, name: "サイレンススズカ", nameEn: "Silence Suzuka", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 100, stamina: 70, power: 80, guts: 85, wisdom: 80 } },
  { id: 3, name: "トウカイテイオー", nameEn: "Tokai Teio", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 95, stamina: 85, power: 80, guts: 90, wisdom: 75 } },
  { id: 4, name: "マルゼンスキー", nameEn: "Maruzensky", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 100, stamina: 65, power: 85, guts: 80, wisdom: 85 } },
  { id: 5, name: "フジキセキ", nameEn: "Fuji Kiseki", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 90, stamina: 75, power: 80, guts: 80, wisdom: 90 } },
  { id: 6, name: "オグリキャップ", nameEn: "Oguri Cap", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 95, stamina: 90, power: 90, guts: 85, wisdom: 70 } },
  { id: 7, name: "ゴールドシップ", nameEn: "Gold Ship", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 85, stamina: 95, power: 90, guts: 95, wisdom: 65 } },
  { id: 8, name: "ウオッカ", nameEn: "Vodka", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 95, stamina: 75, power: 90, guts: 85, wisdom: 80 } },
  { id: 9, name: "ダイワスカーレット", nameEn: "Daiwa Scarlet", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 90, stamina: 80, power: 85, guts: 90, wisdom: 80 } },
  { id: 10, name: "タイキシャトル", nameEn: "Taiki Shuttle", rarity: 3, element: "Short", imageUrl: null, stats: { speed: 100, stamina: 60, power: 90, guts: 80, wisdom: 85 } },
  { id: 11, name: "グラスワンダー", nameEn: "Grass Wonder", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 90, stamina: 80, power: 85, guts: 85, wisdom: 85 } },
  { id: 12, name: "ヒシアマゾン", nameEn: "Hishi Amazon", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 90, stamina: 75, power: 95, guts: 85, wisdom: 75 } },
  { id: 13, name: "メジロマックイーン", nameEn: "Mejiro McQueen", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 85, stamina: 100, power: 80, guts: 80, wisdom: 80 } },
  { id: 14, name: "エルコンドルパサー", nameEn: "El Condor Pasa", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 95, stamina: 80, power: 85, guts: 85, wisdom: 80 } },
  { id: 15, name: "テイエムオペラオー", nameEn: "T.M. Opera O", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 90, stamina: 90, power: 85, guts: 90, wisdom: 80 } },
  { id: 16, name: "ナリタブライアン", nameEn: "Narita Brian", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 95, stamina: 85, power: 95, guts: 85, wisdom: 70 } },
  { id: 17, name: "シンボリルドルフ", nameEn: "Symboli Rudolf", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 90, stamina: 85, power: 85, guts: 85, wisdom: 95 } },
  { id: 18, name: "エアグルーヴ", nameEn: "Air Groove", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 90, stamina: 80, power: 80, guts: 85, wisdom: 90 } },
  { id: 19, name: "アグネスデジタル", nameEn: "Agnes Digital", rarity: 3, element: "Mile", imageUrl: null, stats: { speed: 90, stamina: 75, power: 85, guts: 80, wisdom: 90 } },
  { id: 20, name: "タマモクロス", nameEn: "Tamamo Cross", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 90, stamina: 85, power: 90, guts: 90, wisdom: 70 } },
  { id: 21, name: "セイウンスカイ", nameEn: "Seiun Sky", rarity: 2, element: "Long Distance", imageUrl: null, stats: { speed: 85, stamina: 90, power: 75, guts: 80, wisdom: 85 } },
  { id: 22, name: "ハルウララ", nameEn: "Haru Urara", rarity: 1, element: "Short", imageUrl: null, stats: { speed: 70, stamina: 65, power: 70, guts: 95, wisdom: 60 } },
  { id: 23, name: "ライスシャワー", nameEn: "Rice Shower", rarity: 2, element: "Long Distance", imageUrl: null, stats: { speed: 80, stamina: 95, power: 80, guts: 85, wisdom: 75 } },
  { id: 24, name: "ミホノブルボン", nameEn: "Mihono Bourbon", rarity: 2, element: "Medium Distance", imageUrl: null, stats: { speed: 90, stamina: 90, power: 80, guts: 80, wisdom: 70 } },
  { id: 25, name: "マヤノトップガン", nameEn: "Mayano Top Gun", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 90, stamina: 90, power: 85, guts: 85, wisdom: 75 } },
  { id: 26, name: "マンハッタンカフェ", nameEn: "Manhattan Cafe", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 85, stamina: 90, power: 85, guts: 80, wisdom: 85 } },
  { id: 27, name: "ナリタタイシン", nameEn: "Narita Taishin", rarity: 2, element: "Long Distance", imageUrl: null, stats: { speed: 85, stamina: 85, power: 90, guts: 85, wisdom: 70 } },
  { id: 28, name: "アグネスタキオン", nameEn: "Agnes Tachyon", rarity: 3, element: "Medium Distance", imageUrl: null, stats: { speed: 95, stamina: 70, power: 80, guts: 75, wisdom: 95 } },
  { id: 29, name: "スーパークリーク", nameEn: "Super Creek", rarity: 3, element: "Long Distance", imageUrl: null, stats: { speed: 80, stamina: 95, power: 80, guts: 80, wisdom: 85 } },
  { id: 30, name: "メジロライアン", nameEn: "Mejiro Ryan", rarity: 2, element: "Medium Distance", imageUrl: null, stats: { speed: 85, stamina: 85, power: 85, guts: 85, wisdom: 75 } },
];

const DISTANCE_COLORS: Record<string, string> = {
  "Short": "#FF6B6B",
  "Mile": "#4ECDC4",
  "Medium Distance": "#45B7D1",
  "Long Distance": "#96CEB4",
  "Dirt": "#DDA0DD",
};

const getDistanceColor = (dist: string) => DISTANCE_COLORS[dist] || "#888";

type TabType = "characters" | "updates";

const SpaceUmaMusumeTab = ({ isDark }: SpaceUmaMusumeTabProps) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>("characters");
  const [loading, setLoading] = useState(true);
  const [characters, setCharacters] = useState<UmaCharacter[]>([]);
  const [charSearch, setCharSearch] = useState("");
  const [charFilter, setCharFilter] = useState<"all" | "3" | "2" | "1">("all");
  const [distanceFilter, setDistanceFilter] = useState<string>("all");
  const [expandedChar, setExpandedChar] = useState<number | null>(null);
  const [apiAvailable, setApiAvailable] = useState(false);

  const fetchCharacters = useCallback(async () => {
    setLoading(true);
    try {
      // Try TracenAcademy API first
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      
      try {
        const res = await fetch(`${UMA_API}/BasicCharacterData`, { signal: controller.signal });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            const chars: UmaCharacter[] = data.map((c: any) => ({
              id: c.id || c.characterId,
              name: c.japaneseName || c.name || "",
              nameEn: c.englishName || c.name || "",
              rarity: c.rarity || 3,
              element: c.distance || c.aptitude || "Unknown",
              imageUrl: c.iconUrl || c.imageUrl || null,
              stats: c.stats || null,
            }));
            setCharacters(chars);
            setApiAvailable(true);
            setLoading(false);
            return;
          }
        }
      } catch {
        clearTimeout(timeout);
      }

      // Fallback to static data
      setCharacters(STATIC_CHARACTERS);
      setApiAvailable(false);
    } catch {
      setCharacters(STATIC_CHARACTERS);
      setApiAvailable(false);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCharacters();
  }, [fetchCharacters]);

  const getFilteredChars = () => {
    let chars = [...characters];
    if (charFilter !== "all") chars = chars.filter(c => c.rarity === Number(charFilter));
    if (distanceFilter !== "all") chars = chars.filter(c => c.element === distanceFilter);
    if (charSearch) {
      const q = charSearch.toLowerCase();
      chars = chars.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q)
      );
    }
    return chars.sort((a, b) => b.rarity - a.rarity || a.nameEn.localeCompare(b.nameEn));
  };

  const StatBar = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <div className="flex items-center gap-2">
      <span className={`text-[9px] w-12 font-semibold ${isDark ? "text-gray-400" : "text-gray-500"}`}>{label}</span>
      <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDark ? "bg-white/[0.06]" : "bg-gray-100"}`}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
      <span className={`text-[9px] w-6 text-right font-bold ${isDark ? "text-gray-300" : "text-gray-700"}`}>{value}</span>
    </div>
  );

  const cardClass = isDark
    ? "bg-white/[0.04] backdrop-blur-sm border border-white/[0.08] hover:border-white/[0.15]"
    : "bg-white/70 backdrop-blur-sm border border-orange-100/60 shadow-sm hover:shadow-md";

  const distances = ["Short", "Mile", "Medium Distance", "Long Distance"];

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: "characters", label: "Uma Musume", icon: <Users className="h-3.5 w-3.5" /> },
    { id: "updates", label: "Thông tin", icon: <Sparkles className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="px-3 py-4 space-y-4 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <img src={umaLogo} alt="Uma Musume" className="h-10 object-contain" />
        <div>
          <h2 className={`text-lg font-bold leading-tight ${isDark ? "text-gray-100" : "text-gray-900"}`}>
            Uma Musume
          </h2>
          <p className={`text-[11px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
            Pretty Derby • Characters & Stats
          </p>
        </div>
      </div>

      {/* Tab Selector */}
      <div className={`flex gap-1 p-1 rounded-xl ${isDark ? "bg-white/[0.04]" : "bg-gray-100/80"}`}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
              activeTab === tab.id
                ? isDark
                  ? "bg-gradient-to-r from-orange-500/30 to-pink-500/20 text-orange-300 shadow-sm"
                  : "bg-white text-orange-700 shadow-sm"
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
          <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isDark ? "bg-orange-500/10" : "bg-orange-50"}`}>
            <FancySpinner className={`h-5 w-5 ${isDark ? "text-orange-400" : "text-orange-500"}`} />
          </div>
          <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Đang tải...</p>
        </div>
      ) : (
        <>
          {activeTab === "characters" && (
            <div className="space-y-3">
              {/* Data source badge */}
              {!apiAvailable && (
                <div className={`text-[10px] px-2.5 py-1.5 rounded-lg text-center ${isDark ? "bg-yellow-500/10 text-yellow-400/80 border border-yellow-500/20" : "bg-yellow-50 text-yellow-600 border border-yellow-200"}`}>
                  📋 Dữ liệu offline • API TracenAcademy không khả dụng
                </div>
              )}

              {/* Search & Filter */}
              <div className="space-y-2">
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl ${isDark ? "bg-white/[0.04] border border-white/[0.08]" : "bg-gray-50 border border-gray-200"}`}>
                  <Search className={`h-3.5 w-3.5 shrink-0 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                  <input
                    type="text"
                    value={charSearch}
                    onChange={e => setCharSearch(e.target.value)}
                    placeholder="Tìm Uma Musume..."
                    className={`bg-transparent text-xs w-full outline-none ${isDark ? "text-gray-200 placeholder:text-gray-600" : "text-gray-800 placeholder:text-gray-400"}`}
                  />
                </div>
                
                {/* Rarity filter */}
                <div className="flex gap-1">
                  {(["all", "3", "2", "1"] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setCharFilter(f)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                        charFilter === f
                          ? f === "3" ? "bg-yellow-500/20 text-yellow-400"
                          : f === "2" ? "bg-purple-500/20 text-purple-400"
                          : f === "1" ? "bg-blue-500/20 text-blue-400"
                          : isDark ? "bg-white/10 text-white" : "bg-gray-200 text-gray-800"
                          : isDark ? "bg-white/[0.04] text-gray-500" : "bg-gray-50 text-gray-400"
                      }`}
                    >
                      {f === "all" ? "All" : `★${f}`}
                    </button>
                  ))}
                </div>

                {/* Distance filter */}
                <div className="flex gap-1 flex-wrap">
                  <button
                    onClick={() => setDistanceFilter("all")}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                      distanceFilter === "all"
                        ? isDark ? "bg-white/10 text-white" : "bg-gray-200 text-gray-800"
                        : isDark ? "bg-white/[0.04] text-gray-500" : "bg-gray-50 text-gray-400"
                    }`}
                  >
                    All
                  </button>
                  {distances.map(d => (
                    <button
                      key={d}
                      onClick={() => setDistanceFilter(distanceFilter === d ? "all" : d)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all`}
                      style={{
                        backgroundColor: distanceFilter === d ? getDistanceColor(d) + "30" : undefined,
                        color: distanceFilter === d ? getDistanceColor(d) : undefined,
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Characters */}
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
                <div className="space-y-2">
                  {getFilteredChars().map(char => (
                    <div
                      key={char.id}
                      className={`rounded-xl transition-all cursor-pointer ${cardClass}`}
                      onClick={() => setExpandedChar(expandedChar === char.id ? null : char.id)}
                    >
                      <div className="p-3 flex items-center gap-3">
                        {/* Avatar */}
                        <div
                          className="h-11 w-11 rounded-lg flex items-center justify-center shrink-0 text-white font-black text-sm overflow-hidden"
                          style={{ backgroundColor: getDistanceColor(char.element) + "25", borderLeft: `3px solid ${getDistanceColor(char.element)}` }}
                        >
                          {char.imageUrl ? (
                            <img src={char.imageUrl} alt={char.nameEn} className="h-full w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          ) : (
                            <span style={{ color: getDistanceColor(char.element) }}>{char.nameEn.charAt(0)}</span>
                          )}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                            {char.nameEn}
                          </p>
                          <p className={`text-[10px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            {char.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded font-semibold"
                              style={{ backgroundColor: getDistanceColor(char.element) + "20", color: getDistanceColor(char.element) }}
                            >
                              {char.element}
                            </span>
                            <div className="flex">
                              {Array.from({ length: char.rarity }).map((_, i) => (
                                <Star key={i} className={`h-2.5 w-2.5 fill-current ${char.rarity >= 3 ? "text-yellow-400" : char.rarity === 2 ? "text-purple-400" : "text-blue-400"}`} />
                              ))}
                            </div>
                          </div>
                        </div>

                        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${expandedChar === char.id ? "rotate-180" : ""} ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                      </div>

                      {/* Expanded Stats */}
                      {expandedChar === char.id && char.stats && (
                        <div className={`px-3 pb-3 pt-1 space-y-1.5 border-t ${isDark ? "border-white/[0.06]" : "border-gray-100"}`}>
                          <p className={`text-[10px] font-bold mb-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>📊 Chỉ số cơ bản</p>
                          <StatBar label="Speed" value={char.stats.speed || 0} color="#FF6B6B" />
                          <StatBar label="Stamina" value={char.stats.stamina || 0} color="#4ECDC4" />
                          <StatBar label="Power" value={char.stats.power || 0} color="#45B7D1" />
                          <StatBar label="Guts" value={char.stats.guts || 0} color="#F9CA24" />
                          <StatBar label="Wisdom" value={char.stats.wisdom || 0} color="#A29BFE" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "updates" && (
            <div className="space-y-3">
              {/* Game Info */}
              <div className={`rounded-xl p-4 ${cardClass}`}>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className={`h-4 w-4 ${isDark ? "text-orange-400" : "text-orange-500"}`} />
                  <h3 className={`text-sm font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Về Uma Musume</h3>
                </div>
                <p className={`text-xs leading-relaxed ${isDark ? "text-gray-400" : "text-gray-600"}`}>
                  Uma Musume Pretty Derby là game simulation đua ngựa nổi tiếng của Cygames. Người chơi đóng vai trainer huấn luyện các Uma Musume (nhân hoá của các chú ngựa đua nổi tiếng) để thi đấu trong các cuộc đua.
                </p>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-2">
                <div className={`rounded-xl p-3 text-center ${cardClass}`}>
                  <Users className={`h-5 w-5 mx-auto mb-1.5 ${isDark ? "text-orange-400" : "text-orange-500"}`} />
                  <p className={`text-lg font-black ${isDark ? "text-gray-100" : "text-gray-900"}`}>{characters.length}</p>
                  <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Nhân vật</p>
                </div>
                <div className={`rounded-xl p-3 text-center ${cardClass}`}>
                  <Trophy className={`h-5 w-5 mx-auto mb-1.5 ${isDark ? "text-yellow-400" : "text-yellow-500"}`} />
                  <p className={`text-lg font-black ${isDark ? "text-gray-100" : "text-gray-900"}`}>{characters.filter(c => c.rarity === 3).length}</p>
                  <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>★3 Nhân vật</p>
                </div>
              </div>

              {/* Distance Types */}
              <div className={`rounded-xl p-4 ${cardClass}`}>
                <h3 className={`text-sm font-bold mb-3 ${isDark ? "text-gray-100" : "text-gray-900"}`}>🏇 Loại cự ly</h3>
                <div className="space-y-2">
                  {distances.map(d => {
                    const count = characters.filter(c => c.element === d).length;
                    return (
                      <div key={d} className="flex items-center gap-2">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded font-semibold w-28"
                          style={{ backgroundColor: getDistanceColor(d) + "20", color: getDistanceColor(d) }}
                        >
                          {d}
                        </span>
                        <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDark ? "bg-white/[0.06]" : "bg-gray-100"}`}>
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${(count / characters.length) * 100}%`, backgroundColor: getDistanceColor(d) }}
                          />
                        </div>
                        <span className={`text-[10px] font-bold w-6 text-right ${isDark ? "text-gray-400" : "text-gray-500"}`}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* API Info */}
              <div className={`rounded-xl p-4 ${cardClass}`}>
                <h3 className={`text-sm font-bold mb-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>🔗 Nguồn dữ liệu</h3>
                <p className={`text-[11px] leading-relaxed ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  Dữ liệu được cung cấp bởi{" "}
                  <a
                    href="https://github.com/SimpleSandman/UmaMusumeAPI"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-semibold underline ${isDark ? "text-orange-400" : "text-orange-600"}`}
                  >
                    UmaMusumeAPI
                  </a>{" "}
                  (TracenAcademy). API trạng thái: {apiAvailable ? (
                    <span className="text-green-400 font-bold">Online ✓</span>
                  ) : (
                    <span className={`font-bold ${isDark ? "text-yellow-400" : "text-yellow-600"}`}>Offline (sử dụng dữ liệu tĩnh)</span>
                  )}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SpaceUmaMusumeTab;
