import { useState, useEffect, useCallback } from "react";
import { Loader2, Search, Star, Swords, Shield, Zap, Wind, Flame, Snowflake, Sun, Moon, Gift, BarChart3, Activity, Music, CircleDot } from "lucide-react";
import wuwaLogo from "@/assets/wuthering-waves-logo.png";

const API = "https://wuwa-api.vercel.app/api";

type TabType = "characters" | "weapons" | "echoes" | "attributes" | "sonatas" | "stats" | "substats" | "codes";

interface WuwaCharacter {
  name: string; attribute: string; weapon: string; rarity: number;
  class?: string; birthday?: string; quote?: string; description?: string;
  imageUrl?: string; skills?: { name: string; type: string; description?: string }[];
  version?: string;
}
interface WuwaWeapon {
  name: string; type: string; rarity: number; description?: string;
  imageUrl?: string; stats?: { baseAtk?: number; maxAtk?: number; subStat?: string; subStatValue?: number };
  availability?: string; version?: string;
}
interface WuwaEcho {
  name: string; type?: string; rarity: number; description?: string;
  imageUrl?: string; stats?: { hp?: number; atk?: number; def?: number };
  effects?: { "2piece"?: string; "4piece"?: string }; version?: string;
}
interface WuwaAttribute {
  name: string; description: string; color: string; imageUrl?: string;
  strengths?: string[]; weaknesses?: string[]; resonators?: string[];
}
interface WuwaSonata {
  name: string; rarity: number; description?: string; imageUrl?: string;
  effects?: { "2piece"?: string; "4piece"?: string }; recommendedFor?: string[];
  version?: string;
}
interface WuwaStat {
  cost: number; name: string;
  primary: { name: string; ranks: number[] }[];
  secondary: { name: string; ranks: number[] }[];
}
interface WuwaSubstat { name: string; min: number; max: number; }
interface WuwaCode { code: string; rewards?: string; expiration?: string; }

const ELEMENT_COLORS: Record<string, string> = {
  aero: "#4DFFB8", electro: "#A64DFF", fusion: "#FF4D4D",
  glacio: "#4DD2FF", havoc: "#FF4DA6", spectro: "#FFD700",
};
const ELEMENT_ICONS: Record<string, string> = {
  aero: "🌀", electro: "⚡", fusion: "🔥", glacio: "❄", havoc: "◆", spectro: "✦",
};

const getElementColor = (el: string) => ELEMENT_COLORS[el?.toLowerCase()] || "#888";

const SpaceWutheringWavesTab = ({ isDark }: { isDark: boolean }) => {
  const [activeTab, setActiveTab] = useState<TabType>("characters");
  const [characters, setCharacters] = useState<WuwaCharacter[]>([]);
  const [weapons, setWeapons] = useState<WuwaWeapon[]>([]);
  const [echoes, setEchoes] = useState<WuwaEcho[]>([]);
  const [attributes, setAttributes] = useState<WuwaAttribute[]>([]);
  const [sonatas, setSonatas] = useState<WuwaSonata[]>([]);
  const [stats, setStats] = useState<WuwaStat[]>([]);
  const [substats, setSubstats] = useState<WuwaSubstat[]>([]);
  const [codes, setCodes] = useState<WuwaCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [filterElement, setFilterElement] = useState("all");
  const [filterRarity, setFilterRarity] = useState(0);
  const [filterWeaponType, setFilterWeaponType] = useState("all");
  const [loadedTabs, setLoadedTabs] = useState<Set<TabType>>(new Set());

  const fetchData = useCallback(async (tab: TabType) => {
    if (loadedTabs.has(tab)) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/${tab}`);
      if (!res.ok) throw new Error("API error");
      const json = await res.json();
      switch (tab) {
        case "characters": setCharacters(json.characters || []); break;
        case "weapons": setWeapons(json.weapons || []); break;
        case "echoes": setEchoes(json.echoes || []); break;
        case "attributes": setAttributes(json.attributes || []); break;
        case "sonatas": setSonatas(json.sonatas || []); break;
        case "stats": setStats(json.stats || []); break;
        case "substats": setSubstats(json.substats || []); break;
        case "codes": setCodes(json.codes || []); break;
      }
      setLoadedTabs(prev => new Set(prev).add(tab));
    } catch (err) { console.error(`Failed to fetch WuWa ${tab}:`, err); }
    setLoading(false);
  }, [loadedTabs]);

  useEffect(() => {
    fetchData(activeTab);
  }, [activeTab, fetchData]);

  const cardBg = isDark ? "bg-gray-800/60 border-gray-700/50" : "bg-white/80 border-gray-200/60";
  const textPrimary = isDark ? "text-gray-100" : "text-gray-900";
  const textSecondary = isDark ? "text-gray-400" : "text-gray-500";
  const pillBg = isDark ? "bg-gray-700/50" : "bg-gray-100";
  const pillActive = isDark ? "bg-indigo-600 text-white" : "bg-indigo-500 text-white";

  const renderStars = (r: number) => (
    <div className="flex gap-0.5">
      {Array.from({ length: r }).map((_, i) => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
    </div>
  );

  const getRarityBg = (r: number) => {
    if (r === 5) return "from-yellow-600/30 to-amber-500/10 border-yellow-500/30";
    if (r === 4) return "from-purple-600/30 to-indigo-500/10 border-purple-500/30";
    if (r === 3) return "from-blue-600/30 to-cyan-500/10 border-blue-500/30";
    return "from-gray-600/30 to-gray-500/10 border-gray-500/30";
  };

  const uniqueElements = [...new Set(characters.map(c => c.attribute))].sort();
  const uniqueWeaponTypes = [...new Set(weapons.map(w => w.type).filter(Boolean))].sort();

  const filteredCharacters = characters.filter(c => {
    if (searchQuery && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterElement !== "all" && c.attribute?.toLowerCase() !== filterElement) return false;
    if (filterRarity > 0 && c.rarity !== filterRarity) return false;
    return true;
  });

  const filteredWeapons = weapons.filter(w => {
    if (searchQuery && !w.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterRarity > 0 && w.rarity !== filterRarity) return false;
    if (filterWeaponType !== "all" && w.type?.toLowerCase() !== filterWeaponType.toLowerCase()) return false;
    return true;
  });

  const filteredEchoes = echoes.filter(e => {
    if (searchQuery && !e.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterRarity > 0 && e.rarity !== filterRarity) return false;
    return true;
  });

  const tabs: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: "characters", label: "Nhân vật", icon: <Swords className="h-3 w-3" /> },
    { key: "weapons", label: "Vũ khí", icon: <Shield className="h-3 w-3" /> },
    { key: "echoes", label: "Echoes", icon: <CircleDot className="h-3 w-3" /> },
    { key: "attributes", label: "Thuộc tính", icon: <Zap className="h-3 w-3" /> },
    { key: "sonatas", label: "Sonatas", icon: <Music className="h-3 w-3" /> },
    { key: "stats", label: "Stats", icon: <BarChart3 className="h-3 w-3" /> },
    { key: "substats", label: "Substats", icon: <Activity className="h-3 w-3" /> },
    { key: "codes", label: "Codes", icon: <Gift className="h-3 w-3" /> },
  ];

  // ── Character detail ──
  const renderCharacterDetail = (char: WuwaCharacter) => (
    <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg} mb-3`}>
      <div className={`relative bg-gradient-to-br ${getRarityBg(char.rarity)} p-4`}>
        <button onClick={() => setSelectedItem(null)} className={`absolute top-2 right-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs`}>✕</button>
        <div className="flex gap-4 items-start">
          {char.imageUrl && <img src={char.imageUrl} alt={char.name} className="h-48 w-auto rounded-lg object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
          <div className="flex-1 min-w-0">
            <h3 className={`text-xl font-bold ${textPrimary}`}>{char.name}</h3>
            {renderStars(char.rarity)}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-xs font-medium text-white" style={{ backgroundColor: getElementColor(char.attribute) + "CC" }}>
                {ELEMENT_ICONS[char.attribute?.toLowerCase()] || "●"} {char.attribute}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>{char.weapon}</span>
              {char.version && <span className={`px-2 py-0.5 rounded-full text-xs ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>v{char.version}</span>}
            </div>
            {char.quote && <p className={`text-xs italic mt-2 ${textSecondary}`}>"{char.quote}"</p>}
            {char.description && <p className={`text-xs mt-2 ${textSecondary} line-clamp-3`}>{char.description}</p>}
            {char.skills && char.skills.length > 0 && (
              <div className="mt-3 space-y-1">
                <p className={`text-xs font-semibold ${textPrimary}`}>Skills:</p>
                {char.skills.map((s, i) => (
                  <div key={i} className={`text-xs ${textSecondary}`}>
                    <span className="font-medium">{s.name}</span> ({s.type}){s.description ? ` — ${s.description}` : ""}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // ── Weapon detail ──
  const renderWeaponDetail = (w: WuwaWeapon) => (
    <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg} mb-3`}>
      <div className={`relative bg-gradient-to-br ${getRarityBg(w.rarity)} p-4`}>
        <button onClick={() => setSelectedItem(null)} className={`absolute top-2 right-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs`}>✕</button>
        <div className="flex gap-4 items-start">
          {w.imageUrl && <img src={w.imageUrl} alt={w.name} className="h-24 w-24 rounded-lg object-contain" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
          <div className="flex-1 min-w-0">
            <h3 className={`text-lg font-bold ${textPrimary}`}>{w.name}</h3>
            {renderStars(w.rarity)}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>{w.type}</span>
              {w.stats?.subStat && <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-indigo-900/50 text-indigo-300" : "bg-indigo-100 text-indigo-700"}`}>{w.stats.subStat} {w.stats.subStatValue}</span>}
              {w.version && <span className={`px-2 py-0.5 rounded-full text-xs ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>v{w.version}</span>}
            </div>
            {w.stats && <p className={`text-xs mt-2 ${textSecondary}`}>Base ATK: {w.stats.baseAtk} → Max ATK: {w.stats.maxAtk}</p>}
            {w.description && <p className={`text-xs mt-2 ${textSecondary} line-clamp-3`}>{w.description}</p>}
            {w.availability && <p className={`text-xs mt-1 ${textSecondary}`}>📍 {w.availability}</p>}
          </div>
        </div>
      </div>
    </div>
  );

  // ── Echo detail ──
  const renderEchoDetail = (e: WuwaEcho) => (
    <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg} mb-3`}>
      <div className={`relative bg-gradient-to-br ${getRarityBg(e.rarity)} p-4`}>
        <button onClick={() => setSelectedItem(null)} className={`absolute top-2 right-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs`}>✕</button>
        <div className="flex gap-4 items-start">
          {e.imageUrl && <img src={e.imageUrl} alt={e.name} className="h-20 w-20 rounded-lg object-contain" onError={ev => { (ev.target as HTMLImageElement).style.display = "none"; }} />}
          <div className="flex-1 min-w-0">
            <h3 className={`text-lg font-bold ${textPrimary}`}>{e.name}</h3>
            {renderStars(e.rarity)}
            {e.stats && <p className={`text-xs mt-2 ${textSecondary}`}>HP: {e.stats.hp} | ATK: {e.stats.atk} | DEF: {e.stats.def}</p>}
            {e.description && <p className={`text-xs mt-2 ${textSecondary} line-clamp-3`}>{e.description}</p>}
            {e.effects && (
              <div className="mt-2 space-y-1">
                {e.effects["2piece"] && <p className={`text-xs ${textSecondary}`}><span className="font-medium text-green-400">2-Piece:</span> {e.effects["2piece"]}</p>}
                {e.effects["4piece"] && <p className={`text-xs ${textSecondary}`}><span className="font-medium text-yellow-400">4-Piece:</span> {e.effects["4piece"]}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className={`rounded-xl p-4 backdrop-blur-lg border ${cardBg}`}>
        <div className="flex items-center gap-3 mb-4">
          <img src={wuwaLogo} alt="Wuthering Waves" className="h-8 w-auto object-contain" />
          <div>
            <h2 className={`text-lg font-bold ${textPrimary}`}>Wuthering Waves</h2>
            <p className={`text-xs ${textSecondary}`}>Database toàn diện</p>
          </div>
        </div>

        {/* Tabs - scrollable */}
        <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1 scrollbar-none">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearchQuery(""); setSelectedItem(null); }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap ${
                activeTab === tab.key ? pillActive : `${pillBg} ${textSecondary} hover:opacity-80`
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search for searchable tabs */}
        {["characters", "weapons", "echoes"].includes(activeTab) && (
          <div className="relative">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 ${textSecondary}`} />
            <input
              type="text"
              placeholder="Tìm kiếm..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className={`w-full pl-9 pr-3 py-2 rounded-lg text-xs border ${isDark ? "bg-gray-700/50 border-gray-600 text-gray-200 placeholder:text-gray-500" : "bg-gray-50 border-gray-200 text-gray-700 placeholder:text-gray-400"} focus:outline-none focus:ring-1 focus:ring-indigo-500`}
            />
          </div>
        )}

        {/* Filters */}
        {activeTab === "characters" && uniqueElements.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button onClick={() => setFilterElement("all")} className={`px-2 py-1 rounded-md text-xs transition-all ${filterElement === "all" ? pillActive : `${pillBg} ${textSecondary}`}`}>Tất cả</button>
            {uniqueElements.map(el => (
              <button key={el} onClick={() => setFilterElement(filterElement === el.toLowerCase() ? "all" : el.toLowerCase())}
                className={`px-2 py-1 rounded-md text-xs transition-all flex items-center gap-1 ${filterElement === el.toLowerCase() ? pillActive : `${pillBg} ${textSecondary}`}`}>
                <span style={{ color: getElementColor(el) }}>{ELEMENT_ICONS[el.toLowerCase()] || "●"}</span>{el}
              </button>
            ))}
            <div className="flex gap-1 ml-auto">
              {[5, 4, 3].map(r => (
                <button key={r} onClick={() => setFilterRarity(filterRarity === r ? 0 : r)}
                  className={`px-2 py-1 rounded-md text-xs transition-all ${filterRarity === r ? pillActive : `${pillBg} ${textSecondary}`}`}>{r}★</button>
              ))}
            </div>
          </div>
        )}

        {activeTab === "weapons" && uniqueWeaponTypes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button onClick={() => setFilterWeaponType("all")} className={`px-2 py-1 rounded-md text-xs transition-all ${filterWeaponType === "all" ? pillActive : `${pillBg} ${textSecondary}`}`}>Tất cả</button>
            {uniqueWeaponTypes.map(wt => (
              <button key={wt} onClick={() => setFilterWeaponType(filterWeaponType === wt.toLowerCase() ? "all" : wt.toLowerCase())}
                className={`px-2 py-1 rounded-md text-xs transition-all ${filterWeaponType === wt.toLowerCase() ? pillActive : `${pillBg} ${textSecondary}`}`}>{wt}</button>
            ))}
            <div className="flex gap-1 ml-auto">
              {[5, 4, 3].map(r => (
                <button key={r} onClick={() => setFilterRarity(filterRarity === r ? 0 : r)}
                  className={`px-2 py-1 rounded-md text-xs transition-all ${filterRarity === r ? pillActive : `${pillBg} ${textSecondary}`}`}>{r}★</button>
              ))}
            </div>
          </div>
        )}

        {activeTab === "echoes" && (
          <div className="flex gap-1.5 mt-3 ml-auto">
            {[5, 4, 3].map(r => (
              <button key={r} onClick={() => setFilterRarity(filterRarity === r ? 0 : r)}
                className={`px-2 py-1 rounded-md text-xs transition-all ${filterRarity === r ? pillActive : `${pillBg} ${textSecondary}`}`}>{r}★</button>
            ))}
          </div>
        )}
      </div>

      {/* Selected item detail */}
      {selectedItem && activeTab === "characters" && renderCharacterDetail(selectedItem)}
      {selectedItem && activeTab === "weapons" && renderWeaponDetail(selectedItem)}
      {selectedItem && activeTab === "echoes" && renderEchoDetail(selectedItem)}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      )}

      {/* ═══ CHARACTERS GRID ═══ */}
      {!loading && activeTab === "characters" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredCharacters.map(char => (
            <button key={char.name} onClick={() => setSelectedItem(char)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(char.rarity)} ${selectedItem?.name === char.name ? "ring-2 ring-indigo-500" : ""}`}>
              <div className="aspect-[3/4] relative">
                {char.imageUrl ? (
                  <img src={char.imageUrl} alt={char.name} className="absolute inset-0 w-full h-full object-cover" loading="lazy" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-2xl">{ELEMENT_ICONS[char.attribute?.toLowerCase()] || "?"}</div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-6">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-3 h-3 rounded-full flex items-center justify-center text-[8px]" style={{ backgroundColor: getElementColor(char.attribute) + "80", color: getElementColor(char.attribute) }}>
                      {ELEMENT_ICONS[char.attribute?.toLowerCase()] || "●"}
                    </span>
                    <span className="text-[9px] text-gray-300">{char.weapon}</span>
                  </div>
                  <p className="text-[10px] font-semibold text-white leading-tight truncate">{char.name}</p>
                  <div className="flex gap-0.5 mt-0.5">
                    {Array.from({ length: char.rarity }).map((_, i) => <Star key={i} className="h-2 w-2 fill-yellow-400 text-yellow-400" />)}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filteredCharacters.length === 0 && <div className={`col-span-full text-center py-8 ${textSecondary}`}><p className="text-sm">Không tìm thấy nhân vật</p></div>}
        </div>
      )}

      {/* ═══ WEAPONS GRID ═══ */}
      {!loading && activeTab === "weapons" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredWeapons.map(w => (
            <button key={w.name} onClick={() => setSelectedItem(w)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(w.rarity)} ${selectedItem?.name === w.name ? "ring-2 ring-indigo-500" : ""}`}>
              <div className="aspect-square relative p-2 flex items-center justify-center">
                {w.imageUrl && <img src={w.imageUrl} alt={w.name} className="w-full h-full object-contain" loading="lazy" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-4">
                  <p className="text-[10px] font-semibold text-white leading-tight truncate">{w.name}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-[8px] text-gray-300">{w.type}</span>
                    <div className="flex gap-0.5">
                      {Array.from({ length: w.rarity }).map((_, i) => <Star key={i} className="h-2 w-2 fill-yellow-400 text-yellow-400" />)}
                    </div>
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filteredWeapons.length === 0 && <div className={`col-span-full text-center py-8 ${textSecondary}`}><p className="text-sm">Không tìm thấy vũ khí</p></div>}
        </div>
      )}

      {/* ═══ ECHOES GRID ═══ */}
      {!loading && activeTab === "echoes" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {filteredEchoes.map(e => (
            <button key={e.name} onClick={() => setSelectedItem(e)}
              className={`rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-lg bg-gradient-to-br ${getRarityBg(e.rarity)} p-3 text-left ${selectedItem?.name === e.name ? "ring-2 ring-indigo-500" : ""}`}>
              <div className="flex items-center gap-2">
                {e.imageUrl && <img src={e.imageUrl} alt={e.name} className="h-10 w-10 rounded-lg object-contain" loading="lazy" onError={ev => { (ev.target as HTMLImageElement).style.display = "none"; }} />}
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-semibold ${textPrimary} truncate`}>{e.name}</p>
                  {renderStars(e.rarity)}
                </div>
              </div>
              {e.effects?.["2piece"] && <p className={`text-[10px] mt-1.5 ${textSecondary} line-clamp-2`}>{e.effects["2piece"]}</p>}
            </button>
          ))}
          {filteredEchoes.length === 0 && <div className={`col-span-full text-center py-8 ${textSecondary}`}><p className="text-sm">Không tìm thấy echo</p></div>}
        </div>
      )}

      {/* ═══ ATTRIBUTES ═══ */}
      {!loading && activeTab === "attributes" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {attributes.map(attr => (
            <div key={attr.name} className={`rounded-xl border backdrop-blur-sm p-4 ${cardBg}`}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-lg" style={{ backgroundColor: attr.color + "30", color: attr.color }}>
                  {ELEMENT_ICONS[attr.name.toLowerCase()] || "●"}
                </div>
                <h3 className={`font-bold ${textPrimary}`} style={{ color: attr.color }}>{attr.name}</h3>
              </div>
              <p className={`text-xs ${textSecondary} line-clamp-2 mb-2`}>{attr.description}</p>
              {attr.strengths?.length ? <p className={`text-[10px] ${textSecondary}`}>💪 Mạnh: <span className="font-medium">{attr.strengths.join(", ")}</span></p> : null}
              {attr.weaknesses?.length ? <p className={`text-[10px] ${textSecondary}`}>⚠️ Yếu: <span className="font-medium">{attr.weaknesses.join(", ")}</span></p> : null}
              {attr.resonators?.length ? (
                <div className="mt-2">
                  <p className={`text-[10px] font-medium ${textPrimary}`}>Resonators:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {attr.resonators.map(r => (
                      <span key={r} className={`px-1.5 py-0.5 rounded text-[9px] ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>{r}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {/* ═══ SONATAS ═══ */}
      {!loading && activeTab === "sonatas" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sonatas.map(s => (
            <div key={s.name} className={`rounded-xl border backdrop-blur-sm p-4 ${cardBg}`}>
              <div className="flex items-center gap-2 mb-2">
                {s.imageUrl && <img src={s.imageUrl} alt={s.name} className="h-10 w-10 rounded-lg object-contain" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
                <div>
                  <h3 className={`font-bold text-sm ${textPrimary}`}>{s.name}</h3>
                  {renderStars(s.rarity)}
                </div>
              </div>
              {s.description && <p className={`text-xs ${textSecondary} line-clamp-2 mb-2`}>{s.description}</p>}
              {s.effects?.["2piece"] && <p className={`text-xs ${textSecondary}`}><span className="font-medium text-green-400">2-Piece:</span> {s.effects["2piece"]}</p>}
              {s.effects?.["4piece"] && <p className={`text-xs ${textSecondary} mt-1`}><span className="font-medium text-yellow-400">4-Piece:</span> {s.effects["4piece"]}</p>}
              {s.recommendedFor?.length ? (
                <div className="flex flex-wrap gap-1 mt-2">
                  {s.recommendedFor.map(r => (
                    <span key={r} className={`px-1.5 py-0.5 rounded text-[9px] ${isDark ? "bg-indigo-900/40 text-indigo-300" : "bg-indigo-100 text-indigo-700"}`}>{r}</span>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {/* ═══ STATS ═══ */}
      {!loading && activeTab === "stats" && (
        <div className="space-y-3">
          {stats.map(s => (
            <div key={s.cost} className={`rounded-xl border backdrop-blur-sm p-4 ${cardBg}`}>
              <h3 className={`font-bold text-sm mb-2 ${textPrimary}`}>Cost {s.cost} — {s.name}</h3>
              <div className="space-y-2">
                <div>
                  <p className={`text-xs font-semibold ${textPrimary} mb-1`}>Primary Stats</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[10px]">
                      <thead><tr className={textSecondary}><th className="text-left pr-2 py-0.5">Stat</th>{["Rank 1", "Rank 2", "Rank 3", "Rank 4"].map(r => <th key={r} className="text-right px-1 py-0.5">{r}</th>)}</tr></thead>
                      <tbody>
                        {s.primary.map(p => (
                          <tr key={p.name} className={`border-t ${isDark ? "border-gray-700" : "border-gray-200"}`}>
                            <td className={`pr-2 py-0.5 font-medium ${textPrimary}`}>{p.name}</td>
                            {p.ranks.map((v, i) => <td key={i} className={`text-right px-1 py-0.5 ${textSecondary}`}>{v}%</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <p className={`text-xs font-semibold ${textPrimary} mb-1`}>Secondary Stats</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[10px]">
                      <thead><tr className={textSecondary}><th className="text-left pr-2 py-0.5">Stat</th>{["Rank 1", "Rank 2", "Rank 3", "Rank 4"].map(r => <th key={r} className="text-right px-1 py-0.5">{r}</th>)}</tr></thead>
                      <tbody>
                        {s.secondary.map(p => (
                          <tr key={p.name} className={`border-t ${isDark ? "border-gray-700" : "border-gray-200"}`}>
                            <td className={`pr-2 py-0.5 font-medium ${textPrimary}`}>{p.name}</td>
                            {p.ranks.map((v, i) => <td key={i} className={`text-right px-1 py-0.5 ${textSecondary}`}>{v}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ═══ SUBSTATS ═══ */}
      {!loading && activeTab === "substats" && (
        <div className={`rounded-xl border backdrop-blur-sm p-4 ${cardBg}`}>
          <h3 className={`font-bold text-sm mb-3 ${textPrimary}`}>Echo Substats Range</h3>
          <div className="space-y-2">
            {substats.map(s => (
              <div key={s.name} className={`flex items-center justify-between py-1.5 border-b ${isDark ? "border-gray-700" : "border-gray-200"} last:border-0`}>
                <span className={`text-xs font-medium ${textPrimary}`}>{s.name}</span>
                <div className="flex items-center gap-3">
                  <span className={`text-xs ${textSecondary}`}>Min: <span className="font-medium">{s.min}</span></span>
                  <div className="w-24 h-1.5 rounded-full overflow-hidden" style={{ background: isDark ? "#374151" : "#e5e7eb" }}>
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(s.min / s.max) * 100}%` }} />
                  </div>
                  <span className={`text-xs ${textSecondary}`}>Max: <span className="font-semibold text-indigo-400">{s.max}</span></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ═══ CODES ═══ */}
      {!loading && activeTab === "codes" && (
        <div className={`rounded-xl border backdrop-blur-sm p-4 ${cardBg}`}>
          <h3 className={`font-bold text-sm mb-3 ${textPrimary}`}>Mã quà tặng</h3>
          {codes.length === 0 ? (
            <div className={`text-center py-8 ${textSecondary}`}>
              <Gift className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Hiện không có mã quà tặng nào</p>
            </div>
          ) : (
            <div className="space-y-2">
              {codes.map((c, i) => (
                <div key={i} className={`flex items-center justify-between p-3 rounded-lg ${isDark ? "bg-gray-700/50" : "bg-gray-50"}`}>
                  <div>
                    <p className={`text-sm font-mono font-bold ${textPrimary}`}>{c.code}</p>
                    {c.rewards && <p className={`text-xs ${textSecondary}`}>{c.rewards}</p>}
                  </div>
                  <button
                    onClick={() => { navigator.clipboard.writeText(c.code); }}
                    className={`px-3 py-1 rounded-lg text-xs font-medium ${pillActive} hover:opacity-90`}
                  >
                    Copy
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className={`text-center py-2 ${textSecondary}`}>
        <p className="text-[10px]">
          Dữ liệu từ{" "}
          <a href="https://wuwa-api.vercel.app/documentation" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-400">
            wuwa-api.vercel.app
          </a>
        </p>
      </div>
    </div>
  );
};

export default SpaceWutheringWavesTab;
