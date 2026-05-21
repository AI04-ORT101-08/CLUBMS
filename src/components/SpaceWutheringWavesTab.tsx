import { useState, useEffect, useCallback } from "react";
import { Search, Star, Swords, Shield, ChevronLeft, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import wuwaLogo from "@/assets/wuthering-waves-logo.png";

import { FancySpinner } from "@/components/FancySpinner";
const IMG_BASE = "https://wuwa-api.projektcode.com";

type TabType = "characters" | "weapons";

interface WuwaSkill {
  id: string;
  name: string;
  type: string;
  category: string;
  descriptionMd: string;
  scalingMdByRank?: Record<string, string>;
}

interface WuwaCharacter {
  id: string;
  name: string;
  rarity: number;
  element: string;
  weaponType: string;
  statsByLevel?: Record<string, { hp: number; atk: number; def: number }>;
  skills: WuwaSkill[];
  images: { icon: string; card: string; splash: string; attribute: string };
}

interface WuwaWeapon {
  id: string;
  name: string;
  rarity: number;
  type: string;
  secondaryStatType?: string;
  statsByLevel?: Record<string, { atk: number }>;
  passive?: { name: string; descriptionMdByRank?: Record<string, string> };
  images: { icon: string };
}

const ELEMENT_COLORS: Record<string, string> = {
  aero: "#4DFFB8", electro: "#A64DFF", fusion: "#FF4D4D",
  glacio: "#4DD2FF", havoc: "#FF4DA6", spectro: "#FFD700",
};
const ELEMENT_ICONS: Record<string, string> = {
  aero: "🌀", electro: "⚡", fusion: "🔥", glacio: "❄️", havoc: "◆", spectro: "✦",
};

const SKILL_TYPE_COLORS: Record<string, string> = {
  "Basic Attack": "bg-blue-500/20 text-blue-300 border-blue-500/30",
  "Resonance Skill": "bg-green-500/20 text-green-300 border-green-500/30",
  "Resonance Liberation": "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  "Forte Circuit": "bg-purple-500/20 text-purple-300 border-purple-500/30",
  "Inherent Skill": "bg-gray-500/20 text-gray-300 border-gray-500/30",
  "Intro Skill": "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  "Outro Skill": "bg-orange-500/20 text-orange-300 border-orange-500/30",
};

const SKILL_TYPE_COLORS_LIGHT: Record<string, string> = {
  "Basic Attack": "bg-blue-100 text-blue-700 border-blue-200",
  "Resonance Skill": "bg-green-100 text-green-700 border-green-200",
  "Resonance Liberation": "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Forte Circuit": "bg-purple-100 text-purple-700 border-purple-200",
  "Inherent Skill": "bg-gray-100 text-gray-700 border-gray-200",
  "Intro Skill": "bg-cyan-100 text-cyan-700 border-cyan-200",
  "Outro Skill": "bg-orange-100 text-orange-700 border-orange-200",
};

const getElementColor = (el: string) => ELEMENT_COLORS[el?.toLowerCase()] || "#888";

const SpaceWutheringWavesTab = ({ isDark }: { isDark: boolean }) => {
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [activeTab, setActiveTab] = useState<TabType>("characters");
  const [characters, setCharacters] = useState<WuwaCharacter[]>([]);
  const [weapons, setWeapons] = useState<WuwaWeapon[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<WuwaCharacter | WuwaWeapon | null>(null);
  const [filterElement, setFilterElement] = useState("all");
  const [filterRarity, setFilterRarity] = useState(0);
  const [filterWeaponType, setFilterWeaponType] = useState("all");
  const [loadedTabs, setLoadedTabs] = useState<Set<TabType>>(new Set());
  const [expandedSkills, setExpandedSkills] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const fetchViaProxy = async (endpoint: string) => {
    const { data, error } = await supabase.functions.invoke("wuwa-proxy", {
      body: { endpoint },
    });
    if (error) throw error;
    return data;
  };

  const fetchData = useCallback(async (tab: TabType) => {
    if (loadedTabs.has(tab)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchViaProxy(`/${tab}`);
      const items = data?.items || [];
      if (tab === "characters") setCharacters(items);
      else setWeapons(items);
      setLoadedTabs(prev => new Set(prev).add(tab));
      if (data?.unavailable || items.length === 0) {
        setError(T("wuwa.cantLoad"));
      }
    } catch (err) {
      console.error(`Failed to fetch WuWa ${tab}:`, err);
      setError(T("wuwa.cantLoad"));
    }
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

  const getRarityBg = (r: number) => {
    if (r === 5) return "from-yellow-600/30 to-amber-500/10 border-yellow-500/30";
    if (r === 4) return "from-purple-600/30 to-indigo-500/10 border-purple-500/30";
    if (r === 3) return "from-blue-600/30 to-cyan-500/10 border-blue-500/30";
    return "from-gray-600/30 to-gray-500/10 border-gray-500/30";
  };

  const uniqueElements = [...new Set(characters.map(c => c.element).filter(Boolean))].sort();
  const uniqueWeaponTypes = [...new Set(weapons.map(w => w.type).filter(Boolean))].sort();

  const filteredCharacters = characters.filter(c => {
    if (searchQuery && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterElement !== "all" && c.element?.toLowerCase() !== filterElement) return false;
    if (filterRarity > 0 && c.rarity !== filterRarity) return false;
    return true;
  });

  const filteredWeapons = weapons.filter(w => {
    if (searchQuery && !w.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterRarity > 0 && w.rarity !== filterRarity) return false;
    if (filterWeaponType !== "all" && w.type?.toLowerCase() !== filterWeaponType.toLowerCase()) return false;
    return true;
  });

  const toggleSkill = (skillId: string) => {
    setExpandedSkills(prev => {
      const next = new Set(prev);
      if (next.has(skillId)) next.delete(skillId);
      else next.add(skillId);
      return next;
    });
  };

  const renderMarkdown = (md: string) => {
    // Simple markdown to text: bold, newlines
    return md
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .split('\n')
      .filter(line => !line.startsWith('|') && !line.startsWith('---'))
      .map((line, i) => line.trim() ? <p key={i} className="mb-1">{line}</p> : null);
  };

  const renderScalingTable = (md: string) => {
    const lines = md.split('\n').filter(l => l.startsWith('|') && !l.startsWith('| ---'));
    if (lines.length < 2) return null;
    const rows = lines.slice(1); // skip header
    return (
      <div className="overflow-x-auto mt-2">
        <table className="w-full text-[10px]">
          <tbody>
            {rows.map((row, i) => {
              const cells = row.split('|').filter(c => c.trim()).map(c => c.trim());
              return (
                <tr key={i} className={`border-t ${isDark ? "border-gray-700" : "border-gray-200"}`}>
                  <td className={`pr-2 py-1 font-medium ${textPrimary} whitespace-nowrap`}>{cells[0]}</td>
                  <td className={`text-right py-1 ${textSecondary}`}>{cells[1]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // ── Character detail ──
  const renderCharacterDetail = (char: WuwaCharacter) => (
    <div className="space-y-3">
      {/* Header card */}
      <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg}`}>
        <div className={`relative bg-gradient-to-br ${getRarityBg(char.rarity)} p-4`}>
          <button onClick={() => { setSelectedItem(null); setExpandedSkills(new Set()); }}
            className={`absolute top-2 left-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs flex items-center gap-1`}>
            <ChevronLeft className="h-3 w-3" /> Quay lại
          </button>
          <div className="flex gap-4 items-start mt-8">
            <img
              src={`${IMG_BASE}${char.images.splash}`}
              alt={char.name}
              className="h-52 w-auto rounded-lg object-cover"
              onError={e => {
                const img = e.target as HTMLImageElement;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = "1";
                  img.src = `${IMG_BASE}${char.images.card}`;
                } else {
                  img.style.display = "none";
                }
              }}
            />
            <div className="flex-1 min-w-0">
              <h3 className={`text-xl font-bold ${textPrimary}`}>{char.name}</h3>
              <div className="flex gap-0.5 my-1">
                {Array.from({ length: char.rarity }).map((_, i) => <Star key={i} className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />)}
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-xs font-medium text-white" style={{ backgroundColor: getElementColor(char.element) + "CC" }}>
                  {ELEMENT_ICONS[char.element?.toLowerCase()] || "●"} {char.element}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>{char.weaponType}</span>
              </div>
              {/* Stats */}
              {char.statsByLevel && (
                <div className="mt-3">
                  <p className={`text-[10px] font-semibold ${textPrimary} mb-1`}>Chỉ số Lv.90</p>
                  {char.statsByLevel["90"] && (
                    <div className="flex gap-3 text-[10px]">
                      <span className={textSecondary}>HP: <span className="font-medium text-red-400">{char.statsByLevel["90"].hp}</span></span>
                      <span className={textSecondary}>ATK: <span className="font-medium text-orange-400">{char.statsByLevel["90"].atk}</span></span>
                      <span className={textSecondary}>DEF: <span className="font-medium text-blue-400">{char.statsByLevel["90"].def}</span></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Skills */}
      {char.skills && char.skills.length > 0 && (
        <div className={`rounded-xl border backdrop-blur-lg ${cardBg} p-4`}>
          <h4 className={`text-sm font-bold ${textPrimary} mb-3`}>Kỹ năng ({char.skills.length})</h4>
          <div className="space-y-2">
            {char.skills.map(skill => {
              const isExpanded = expandedSkills.has(skill.id);
              const typeColors = isDark ? SKILL_TYPE_COLORS : SKILL_TYPE_COLORS_LIGHT;
              return (
                <div key={skill.id} className={`rounded-lg border ${isDark ? "border-gray-700/50 bg-gray-800/40" : "border-gray-200 bg-gray-50/80"} overflow-hidden`}>
                  <button
                    onClick={() => toggleSkill(skill.id)}
                    className="w-full flex items-center justify-between p-3 text-left hover:opacity-80 transition-opacity"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-medium border whitespace-nowrap ${typeColors[skill.type] || (isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600")}`}>
                        {skill.type}
                      </span>
                      <span className={`text-xs font-semibold ${textPrimary} truncate`}>{skill.name}</span>
                    </div>
                    {isExpanded ? <ChevronUp className={`h-3.5 w-3.5 ${textSecondary} shrink-0`} /> : <ChevronDown className={`h-3.5 w-3.5 ${textSecondary} shrink-0`} />}
                  </button>
                  {isExpanded && (
                    <div className={`px-3 pb-3 text-xs ${textSecondary} border-t ${isDark ? "border-gray-700/50" : "border-gray-200"} pt-2`}>
                      {skill.descriptionMd && renderMarkdown(skill.descriptionMd)}
                      {skill.scalingMdByRank?.["1"] && (
                        <div className="mt-2">
                          <p className={`text-[10px] font-semibold ${textPrimary}`}>Hệ số kỹ năng (Rank 1)</p>
                          {renderScalingTable(skill.scalingMdByRank["1"])}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  // ── Weapon detail ──
  const renderWeaponDetail = (w: WuwaWeapon) => (
    <div className="space-y-3">
      <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg}`}>
        <div className={`relative bg-gradient-to-br ${getRarityBg(w.rarity)} p-4`}>
          <button onClick={() => { setSelectedItem(null); setExpandedSkills(new Set()); }}
            className={`absolute top-2 left-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs flex items-center gap-1`}>
            <ChevronLeft className="h-3 w-3" /> Quay lại
          </button>
          <div className="flex gap-4 items-start mt-8">
            <img src={`${IMG_BASE}${w.images.icon}`} alt={w.name} className="h-28 w-28 rounded-lg object-contain" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
            <div className="flex-1 min-w-0">
              <h3 className={`text-lg font-bold ${textPrimary}`}>{w.name}</h3>
              <div className="flex gap-0.5 my-1">
                {Array.from({ length: w.rarity }).map((_, i) => <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />)}
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>{w.type}</span>
                {w.secondaryStatType && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-indigo-900/50 text-indigo-300" : "bg-indigo-100 text-indigo-700"}`}>{w.secondaryStatType}</span>
                )}
              </div>
              {w.statsByLevel?.["90"] && (
                <p className={`text-xs mt-2 ${textSecondary}`}>ATK Lv.90: <span className="font-medium text-orange-400">{w.statsByLevel["90"].atk}</span></p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Passive */}
      {w.passive && (
        <div className={`rounded-xl border backdrop-blur-lg ${cardBg} p-4`}>
          <h4 className={`text-sm font-bold ${textPrimary} mb-2`}>{w.passive.name}</h4>
          {w.passive.descriptionMdByRank?.["1"] && (
            <div className={`text-xs ${textSecondary}`}>
              {renderMarkdown(w.passive.descriptionMdByRank["1"])}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const tabs: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: "characters", label: T("wuwa.characters"), icon: <Swords className="h-3 w-3" /> },
    { key: "weapons", label: T("wuwa.weapons"), icon: <Shield className="h-3 w-3" /> },
  ];

  // If detail is selected, show detail
  if (selectedItem) {
    if (activeTab === "characters") return renderCharacterDetail(selectedItem as WuwaCharacter);
    return renderWeaponDetail(selectedItem as WuwaWeapon);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className={`rounded-xl p-4 backdrop-blur-lg border ${cardBg}`}>
        <div className="flex items-center gap-3 mb-4">
          <img src={wuwaLogo} alt="Wuthering Waves" className="h-8 w-auto object-contain" />
          <div>
            <h2 className={`text-lg font-bold ${textPrimary}`}>Wuthering Waves</h2>
            <p className={`text-xs ${textSecondary}`}>Database nhân vật & vũ khí</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 mb-3">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearchQuery(""); setSelectedItem(null); setFilterElement("all"); setFilterRarity(0); setFilterWeaponType("all"); }}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.key ? pillActive : `${pillBg} ${textSecondary} hover:opacity-80`
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 ${textSecondary}`} />
          <input
            type="text"
            placeholder={T("wuwa.searchPlaceholder")}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-3 py-2 rounded-lg text-xs border ${isDark ? "bg-gray-700/50 border-gray-600 text-gray-200 placeholder:text-gray-500" : "bg-gray-50 border-gray-200 text-gray-700 placeholder:text-gray-400"} focus:outline-none focus:ring-1 focus:ring-indigo-500`}
          />
        </div>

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
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <FancySpinner className="h-6 w-6 text-indigo-500" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={`rounded-xl border p-6 text-center ${cardBg}`}>
          <p className={`text-sm ${textSecondary}`}>{error}</p>
          <button onClick={() => { setLoadedTabs(new Set()); fetchData(activeTab); }}
            className={`mt-3 px-4 py-1.5 rounded-lg text-xs font-medium ${pillActive}`}>
            Thử lại
          </button>
        </div>
      )}

      {/* ═══ CHARACTERS GRID ═══ */}
      {!loading && !error && activeTab === "characters" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredCharacters.map(char => (
            <button key={char.id} onClick={() => setSelectedItem(char)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(char.rarity)}`}>
              <div className="aspect-[3/4] relative">
                <img
                  src={`${IMG_BASE}${char.images.card}`}
                  alt={char.name}
                  className="absolute inset-0 w-full h-full object-cover"
                  loading="lazy"
                  onError={e => {
                    const img = e.target as HTMLImageElement;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = "1";
                      img.src = `${IMG_BASE}${char.images.icon}`;
                    } else {
                      img.style.display = "none";
                    }
                  }}
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-6">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="w-3 h-3 rounded-full flex items-center justify-center text-[8px]" style={{ backgroundColor: getElementColor(char.element) + "80", color: getElementColor(char.element) }}>
                      {ELEMENT_ICONS[char.element?.toLowerCase()] || "●"}
                    </span>
                    <span className="text-[9px] text-gray-300">{char.weaponType}</span>
                  </div>
                  <p className="text-[10px] font-semibold text-white leading-tight truncate">{char.name}</p>
                  <div className="flex gap-0.5 mt-0.5">
                    {Array.from({ length: char.rarity }).map((_, i) => <Star key={i} className="h-2 w-2 fill-yellow-400 text-yellow-400" />)}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filteredCharacters.length === 0 && !loading && <div className={`col-span-full text-center py-8 ${textSecondary}`}><p className="text-sm">Không tìm thấy nhân vật</p></div>}
        </div>
      )}

      {/* ═══ WEAPONS GRID ═══ */}
      {!loading && !error && activeTab === "weapons" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredWeapons.map(w => (
            <button key={w.id} onClick={() => setSelectedItem(w)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(w.rarity)}`}>
              <div className="aspect-square relative p-2 flex items-center justify-center">
                <img src={`${IMG_BASE}${w.images.icon}`} alt={w.name} className="w-full h-full object-contain" loading="lazy" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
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
          {filteredWeapons.length === 0 && !loading && <div className={`col-span-full text-center py-8 ${textSecondary}`}><p className="text-sm">Không tìm thấy vũ khí</p></div>}
        </div>
      )}

      {/* Footer */}
      <div className={`text-center py-2 ${textSecondary}`}>
        <p className="text-[10px]">
          Dữ liệu từ{" "}
          <a href="https://wuwa.projektcode.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-400">
            WuwaAPI
          </a>
        </p>
      </div>
    </div>
  );
};

export default SpaceWutheringWavesTab;
