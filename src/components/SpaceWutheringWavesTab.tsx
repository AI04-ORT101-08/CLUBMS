import { useState, useEffect, useCallback } from "react";
import { Loader2, Search, Star, Swords, Shield, ChevronDown, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import wuwaLogo from "@/assets/wuthering-waves-logo.png";

const API_BASE = "https://wuwa-api.projektcode.com";

interface WuwaCharacter {
  id: string;
  name: string;
  rarity: number;
  element: string;
  weaponType: string;
  images: {
    icon: string;
    card: string;
    splash: string;
    attribute: string;
  };
}

interface WuwaWeapon {
  id: string;
  name: string;
  rarity: number | null;
  type: string | null;
  secondaryStatType: string | null;
  passive: {
    name: string;
    descriptionMdByRank: Record<string, string>;
  } | null;
  images: {
    icon: string;
  };
}

type TabType = "characters" | "weapons";

const ELEMENT_COLORS: Record<string, string> = {
  spectro: "#FFD700",
  havoc: "#8B008B",
  electro: "#9B59B6",
  aero: "#2ECC71",
  glacio: "#5DADE2",
  fusion: "#E74C3C",
};

const ELEMENT_ICONS: Record<string, string> = {
  spectro: "✦",
  havoc: "◆",
  electro: "⚡",
  aero: "🌀",
  glacio: "❄",
  fusion: "🔥",
};

const getElementColor = (element: string) => ELEMENT_COLORS[element?.toLowerCase()] || "#888";

interface SpaceWutheringWavesTabProps {
  isDark: boolean;
}

const SpaceWutheringWavesTab = ({ isDark }: SpaceWutheringWavesTabProps) => {
  const [activeTab, setActiveTab] = useState<TabType>("characters");
  const [characters, setCharacters] = useState<WuwaCharacter[]>([]);
  const [weapons, setWeapons] = useState<WuwaWeapon[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCharacter, setSelectedCharacter] = useState<WuwaCharacter | null>(null);
  const [selectedWeapon, setSelectedWeapon] = useState<WuwaWeapon | null>(null);
  const [filterElement, setFilterElement] = useState<string>("all");
  const [filterRarity, setFilterRarity] = useState<number>(0);
  const [filterWeaponType, setFilterWeaponType] = useState<string>("all");

  const fetchCharacters = useCallback(async () => {
    setLoading(true);
    try {
      let allItems: WuwaCharacter[] = [];
      let offset = 0;
      const limit = 50;
      let total = 999;
      while (offset < total) {
        const { data, error } = await supabase.functions.invoke("wuwa-proxy", {
          body: { endpoint: `/v1/characters?limit=${limit}&offset=${offset}` },
        });
        if (error) throw error;
        total = data.total;
        allItems = [...allItems, ...(data.items || []).map((item: any) => ({
          id: item.id,
          name: item.name,
          rarity: item.rarity,
          element: item.element,
          weaponType: item.weaponType,
          images: {
            icon: `${API_BASE}${item.images?.icon || ''}`,
            card: `${API_BASE}${item.images?.card || ''}`,
            splash: `${API_BASE}${item.images?.splash || ''}`,
            attribute: `${API_BASE}${item.images?.attribute || ''}`,
          },
        }))];
        offset += limit;
      }
      setCharacters(allItems);
    } catch (err) {
      console.error("Failed to fetch WuWa characters:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWeapons = useCallback(async () => {
    setLoading(true);
    try {
      let allItems: WuwaWeapon[] = [];
      let offset = 0;
      const limit = 50;
      let total = 999;
      while (offset < total) {
        const { data, error } = await supabase.functions.invoke("wuwa-proxy", {
          body: { endpoint: `/v1/weapons?limit=${limit}&offset=${offset}` },
        });
        if (error) throw error;
        total = data.total;
        allItems = [...allItems, ...(data.items || []).filter((w: any) => w.rarity !== null).map((item: any) => ({
          id: item.id,
          name: item.name,
          rarity: item.rarity,
          type: item.type,
          secondaryStatType: item.secondaryStatType,
          passive: item.passive,
          images: {
            icon: `${API_BASE}${item.images?.icon || ''}`,
          },
        }))];
        offset += limit;
      }
      setWeapons(allItems);
    } catch (err) {
      console.error("Failed to fetch WuWa weapons:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "characters" && characters.length === 0) fetchCharacters();
    if (activeTab === "weapons" && weapons.length === 0) fetchWeapons();
  }, [activeTab, characters.length, weapons.length, fetchCharacters, fetchWeapons]);

  const filteredCharacters = characters.filter(c => {
    if (searchQuery && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterElement !== "all" && c.element.toLowerCase() !== filterElement) return false;
    if (filterRarity > 0 && c.rarity !== filterRarity) return false;
    return true;
  });

  const filteredWeapons = weapons.filter(w => {
    if (searchQuery && !w.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterRarity > 0 && w.rarity !== filterRarity) return false;
    if (filterWeaponType !== "all" && w.type?.toLowerCase() !== filterWeaponType.toLowerCase()) return false;
    return true;
  });

  const uniqueElements = [...new Set(characters.map(c => c.element))].sort();
  const uniqueWeaponTypes = [...new Set(weapons.map(w => w.type).filter(Boolean))].sort();

  const cardBg = isDark ? "bg-gray-800/60 border-gray-700/50" : "bg-white/80 border-gray-200/60";
  const textPrimary = isDark ? "text-gray-100" : "text-gray-900";
  const textSecondary = isDark ? "text-gray-400" : "text-gray-500";
  const pillBg = isDark ? "bg-gray-700/50" : "bg-gray-100";
  const pillActive = isDark ? "bg-indigo-600 text-white" : "bg-indigo-500 text-white";

  const renderStars = (rarity: number) => (
    <div className="flex gap-0.5">
      {Array.from({ length: rarity }).map((_, i) => (
        <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
      ))}
    </div>
  );

  const getRarityBg = (rarity: number) => {
    if (rarity === 5) return "from-yellow-600/30 to-amber-500/10 border-yellow-500/30";
    if (rarity === 4) return "from-purple-600/30 to-indigo-500/10 border-purple-500/30";
    if (rarity === 3) return "from-blue-600/30 to-cyan-500/10 border-blue-500/30";
    return "from-gray-600/30 to-gray-500/10 border-gray-500/30";
  };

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

        {/* Tab Buttons */}
        <div className="flex gap-2 mb-3">
          {[
            { key: "characters" as TabType, label: "Nhân vật", icon: Swords },
            { key: "weapons" as TabType, label: "Vũ khí", icon: Shield },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearchQuery(""); setSelectedCharacter(null); setSelectedWeapon(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.key ? pillActive : `${pillBg} ${textSecondary} hover:opacity-80`
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 ${textSecondary}`} />
          <input
            type="text"
            placeholder={activeTab === "characters" ? "Tìm nhân vật..." : "Tìm vũ khí..."}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-3 py-2 rounded-lg text-xs border ${isDark ? "bg-gray-700/50 border-gray-600 text-gray-200 placeholder:text-gray-500" : "bg-gray-50 border-gray-200 text-gray-700 placeholder:text-gray-400"} focus:outline-none focus:ring-1 focus:ring-indigo-500`}
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {activeTab === "characters" && (
            <>
              <button
                onClick={() => setFilterElement("all")}
                className={`px-2 py-1 rounded-md text-xs transition-all ${filterElement === "all" ? pillActive : `${pillBg} ${textSecondary}`}`}
              >
                Tất cả
              </button>
              {uniqueElements.map(el => (
                <button
                  key={el}
                  onClick={() => setFilterElement(filterElement === el.toLowerCase() ? "all" : el.toLowerCase())}
                  className={`px-2 py-1 rounded-md text-xs transition-all flex items-center gap-1 ${
                    filterElement === el.toLowerCase() ? pillActive : `${pillBg} ${textSecondary}`
                  }`}
                >
                  <span style={{ color: getElementColor(el) }}>{ELEMENT_ICONS[el.toLowerCase()] || "●"}</span>
                  {el}
                </button>
              ))}
            </>
          )}
          {activeTab === "weapons" && (
            <>
              <button
                onClick={() => setFilterWeaponType("all")}
                className={`px-2 py-1 rounded-md text-xs transition-all ${filterWeaponType === "all" ? pillActive : `${pillBg} ${textSecondary}`}`}
              >
                Tất cả
              </button>
              {uniqueWeaponTypes.map(wt => (
                <button
                  key={wt}
                  onClick={() => setFilterWeaponType(filterWeaponType === wt!.toLowerCase() ? "all" : wt!.toLowerCase())}
                  className={`px-2 py-1 rounded-md text-xs transition-all ${
                    filterWeaponType === wt!.toLowerCase() ? pillActive : `${pillBg} ${textSecondary}`
                  }`}
                >
                  {wt}
                </button>
              ))}
            </>
          )}
          <div className="flex gap-1 ml-auto">
            {[5, 4, 3].map(r => (
              <button
                key={r}
                onClick={() => setFilterRarity(filterRarity === r ? 0 : r)}
                className={`px-2 py-1 rounded-md text-xs transition-all ${
                  filterRarity === r ? pillActive : `${pillBg} ${textSecondary}`
                }`}
              >
                {r}★
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Character Detail */}
      {selectedCharacter && (
        <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg}`}>
          <div className={`relative bg-gradient-to-br ${getRarityBg(selectedCharacter.rarity)} p-4`}>
            <button
              onClick={() => setSelectedCharacter(null)}
              className={`absolute top-2 right-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs`}
            >
              ✕
            </button>
            <div className="flex gap-4 items-start">
              <img
                src={selectedCharacter.images.card}
                alt={selectedCharacter.name}
                className="h-48 w-auto rounded-lg object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = selectedCharacter.images.icon; }}
              />
              <div className="flex-1 min-w-0">
                <h3 className={`text-xl font-bold ${textPrimary}`}>{selectedCharacter.name}</h3>
                {renderStars(selectedCharacter.rarity)}
                <div className="flex items-center gap-2 mt-2">
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                    style={{ backgroundColor: getElementColor(selectedCharacter.element) + "CC" }}
                  >
                    {ELEMENT_ICONS[selectedCharacter.element.toLowerCase()] || "●"} {selectedCharacter.element}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>
                    {selectedCharacter.weaponType}
                  </span>
                </div>
                <div className="mt-3">
                  <img
                    src={selectedCharacter.images.attribute}
                    alt="Attribute"
                    className="h-10 w-auto"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Weapon Detail */}
      {selectedWeapon && (
        <div className={`rounded-xl overflow-hidden border backdrop-blur-lg ${cardBg}`}>
          <div className={`relative bg-gradient-to-br ${getRarityBg(selectedWeapon.rarity || 3)} p-4`}>
            <button
              onClick={() => setSelectedWeapon(null)}
              className={`absolute top-2 right-2 p-1.5 rounded-lg ${isDark ? "bg-black/40 text-white" : "bg-white/60 text-gray-700"} hover:opacity-80 text-xs`}
            >
              ✕
            </button>
            <div className="flex gap-4 items-start">
              <img
                src={selectedWeapon.images.icon}
                alt={selectedWeapon.name}
                className="h-24 w-24 rounded-lg object-contain"
              />
              <div className="flex-1 min-w-0">
                <h3 className={`text-lg font-bold ${textPrimary}`}>{selectedWeapon.name}</h3>
                {selectedWeapon.rarity && renderStars(selectedWeapon.rarity)}
                <div className="flex items-center gap-2 mt-2">
                  {selectedWeapon.type && (
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"}`}>
                      {selectedWeapon.type}
                    </span>
                  )}
                  {selectedWeapon.secondaryStatType && (
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isDark ? "bg-indigo-900/50 text-indigo-300" : "bg-indigo-100 text-indigo-700"}`}>
                      {selectedWeapon.secondaryStatType}
                    </span>
                  )}
                </div>
                {selectedWeapon.passive && (
                  <div className="mt-3">
                    <p className={`text-xs font-semibold ${textPrimary}`}>{selectedWeapon.passive.name}</p>
                    <p className={`text-xs mt-1 ${textSecondary} line-clamp-4`}>
                      {selectedWeapon.passive.descriptionMdByRank?.["1"]?.replace(/\*\*/g, "") || ""}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      )}

      {/* Characters Grid */}
      {!loading && activeTab === "characters" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredCharacters.map(char => (
            <button
              key={char.id}
              onClick={() => setSelectedCharacter(char)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(char.rarity)} ${
                selectedCharacter?.id === char.id ? "ring-2 ring-indigo-500" : ""
              }`}
            >
              <div className="aspect-[3/4] relative">
                <img
                  src={char.images.card}
                  alt={char.name}
                  className="absolute inset-0 w-full h-full object-cover"
                  loading="lazy"
                  onError={(e) => { (e.target as HTMLImageElement).src = char.images.icon; }}
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-6">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span
                      className="w-3 h-3 rounded-full flex items-center justify-center text-[8px]"
                      style={{ backgroundColor: getElementColor(char.element) + "80", color: getElementColor(char.element) }}
                    >
                      {ELEMENT_ICONS[char.element.toLowerCase()] || "●"}
                    </span>
                    <span className="text-[9px] text-gray-300">{char.weaponType}</span>
                  </div>
                  <p className="text-[10px] font-semibold text-white leading-tight truncate">{char.name}</p>
                  <div className="flex gap-0.5 mt-0.5">
                    {Array.from({ length: char.rarity }).map((_, i) => (
                      <Star key={i} className="h-2 w-2 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filteredCharacters.length === 0 && !loading && (
            <div className={`col-span-full text-center py-8 ${textSecondary}`}>
              <p className="text-sm">Không tìm thấy nhân vật</p>
            </div>
          )}
        </div>
      )}

      {/* Weapons Grid */}
      {!loading && activeTab === "weapons" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {filteredWeapons.map(weapon => (
            <button
              key={weapon.id}
              onClick={() => setSelectedWeapon(weapon)}
              className={`relative rounded-xl overflow-hidden border backdrop-blur-sm transition-all hover:scale-[1.03] hover:shadow-lg bg-gradient-to-br ${getRarityBg(weapon.rarity || 3)} ${
                selectedWeapon?.id === weapon.id ? "ring-2 ring-indigo-500" : ""
              }`}
            >
              <div className="aspect-square relative p-2 flex items-center justify-center">
                <img
                  src={weapon.images.icon}
                  alt={weapon.name}
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-4">
                  <p className="text-[10px] font-semibold text-white leading-tight truncate">{weapon.name}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-[8px] text-gray-300">{weapon.type}</span>
                    <div className="flex gap-0.5">
                      {weapon.rarity && Array.from({ length: weapon.rarity }).map((_, i) => (
                        <Star key={i} className="h-2 w-2 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filteredWeapons.length === 0 && !loading && (
            <div className={`col-span-full text-center py-8 ${textSecondary}`}>
              <p className="text-sm">Không tìm thấy vũ khí</p>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className={`text-center py-2 ${textSecondary}`}>
        <p className="text-[10px]">
          Dữ liệu từ{" "}
          <a href="https://wuwa.projektcode.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-400">
            wuwa.projektcode.com
          </a>
        </p>
      </div>
    </div>
  );
};

export default SpaceWutheringWavesTab;
