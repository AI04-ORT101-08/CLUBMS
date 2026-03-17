import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, BookOpen, Star, RefreshCw, ImageIcon, Upload, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface MangaData {
  id: string;
  title: string;
  description: string;
  coverUrl: string;
  tags: string[];
  status?: string;
  year?: number;
  contentRating?: string;
}

interface SauceNaoResult {
  similarity: string;
  thumbnail: string;
  title: string;
  source: string;
  extUrls: string[];
  author?: string;
  mangadexId?: string;
}

const PROXY_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mangadex-proxy`;

const getMangaTitle = (attributes: any): string => {
  return attributes.title?.en || attributes.title?.ja || attributes.title?.["ja-ro"] || Object.values(attributes.title || {})[0] as string || "Unknown";
};

const getMangaDescription = (attributes: any): string => {
  return attributes.description?.en || attributes.description?.vi || Object.values(attributes.description || {})[0] as string || "Không có mô tả.";
};

const getProxiedCoverUrl = (mangaId: string, coverFilename: string): string => {
  const originalUrl = `https://uploads.mangadex.org/covers/${mangaId}/${coverFilename}.256.jpg`;
  return `${PROXY_BASE}?cover=${encodeURIComponent(originalUrl)}`;
};

const parseManga = (manga: any): MangaData => {
  const attr = manga.attributes;
  const coverRel = manga.relationships?.find((r: any) => r.type === "cover_art");
  const coverFilename = coverRel?.attributes?.fileName;
  return {
    id: manga.id,
    title: getMangaTitle(attr),
    description: getMangaDescription(attr),
    coverUrl: coverFilename ? getProxiedCoverUrl(manga.id, coverFilename) : "",
    tags: attr.tags?.map((t: any) => t.attributes?.name?.en || "").filter(Boolean) || [],
    status: attr.status,
    year: attr.year,
    contentRating: attr.contentRating,
  };
};

interface Props {
  isDark: boolean;
}

const SpaceMangaTab = ({ isDark }: Props) => {
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [activeSection, setActiveSection] = useState<"daily" | "search" | "sauce">("daily");
  const [dailyManga, setDailyManga] = useState<MangaData | null>(null);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MangaData[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedManga, setSelectedManga] = useState<MangaData | null>(null);
  
  // SauceNAO states
  const [sauceUrl, setSauceUrl] = useState("");
  const [sauceError, setSauceError] = useState<string | null>(null);
  const [sauceSearched, setSauceSearched] = useState(false);
  const [sauceResults, setSauceResults] = useState<SauceNaoResult[]>([]);
  const [sauceLoading, setSauceLoading] = useState(false);
  const [sauceFile, setSauceFile] = useState<File | null>(null);
  const [showBetaWarning, setShowBetaWarning] = useState(false);
  const [betaAccepted, setBetaAccepted] = useState(false);
  const [usageStats, setUsageStats] = useState<{ remaining_30s: number; remaining_24h: number; limit_24h: number } | null>(null);

  const fetchUsageStats = useCallback(async () => {
    try {
      const { data } = await supabase.functions.invoke("mangadex-proxy", {
        body: { action: "saucenao_usage" },
      });
      if (data && typeof data.remaining_24h === "number") {
        setUsageStats({
          remaining_30s: data.remaining_30s,
          remaining_24h: data.remaining_24h,
          limit_24h: data.limit_24h,
        });
      }
    } catch { /* ignore */ }
  }, []);

  // Fetch usage when sauce tab is active
  useEffect(() => {
    if (activeSection !== "sauce") return;
    fetchUsageStats();
  }, [activeSection, fetchUsageStats]);

  // Realtime subscription for usage log changes
  useEffect(() => {
    if (activeSection !== "sauce") return;
    const channel = supabase
      .channel("saucenao-usage-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "saucenao_usage_log" }, () => {
        fetchUsageStats();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeSection, fetchUsageStats]);


  const getDailyOffset = useCallback(() => {
    const today = new Date();
    const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    return seed % 9000;
  }, []);

  const fetchDailyManga = useCallback(async () => {
    setDailyLoading(true);
    try {
      const cached = localStorage.getItem("manga_of_the_day");
      if (cached) {
        const { date, manga } = JSON.parse(cached);
        if (date === new Date().toDateString()) {
          setDailyManga(manga);
          setDailyLoading(false);
          return;
        }
      }

      const offset = getDailyOffset();
      const { data, error } = await supabase.functions.invoke("mangadex-proxy", {
        body: { action: "daily", offset },
      });
      if (error) throw error;
      if (data?.data?.length > 0) {
        const manga = parseManga(data.data[0]);
        setDailyManga(manga);
        localStorage.setItem("manga_of_the_day", JSON.stringify({ date: new Date().toDateString(), manga }));
      }
    } catch (err) {
      console.error("Failed to fetch daily manga:", err);
    } finally {
      setDailyLoading(false);
    }
  }, [getDailyOffset]);

  useEffect(() => {
    if (activeSection === "daily") fetchDailyManga();
  }, [activeSection, fetchDailyManga]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSelectedManga(null);
    try {
      const { data, error } = await supabase.functions.invoke("mangadex-proxy", {
        body: { action: "search", query: searchQuery },
      });
      if (error) throw error;
      setSearchResults((data?.data || []).map((m: any) => parseManga(m)));
    } catch (err) {
      console.error("Manga search failed:", err);
    } finally {
      setSearchLoading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]); // Remove data:...;base64, prefix
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleSauceSearch = async () => {
    const imageUrl = sauceUrl.trim();
    
    if (!imageUrl && !sauceFile) return;
    setSauceLoading(true);
    setSauceResults([]);
    setSauceError(null);
    setSauceSearched(true);
    
    try {
      const body: any = { action: "saucenao" };
      
      if (sauceFile) {
        body.imageBase64 = await fileToBase64(sauceFile);
      } else {
        body.imageUrl = imageUrl;
      }
      
      const { data, error } = await supabase.functions.invoke("mangadex-proxy", { body });
      if (error) throw error;
      
      // Update usage stats from response
      if (typeof data?.remaining_24h === "number") {
        setUsageStats(prev => prev ? {
          ...prev,
          remaining_30s: data.remaining_30s,
          remaining_24h: data.remaining_24h,
        } : prev);
      }

      if (data?.rateLimited || data?.error) {
        setSauceError(data.error);
        setSauceResults([]);
        return;
      }
      
      const results: SauceNaoResult[] = (data?.results || [])
        .filter((r: any) => parseFloat(r.header?.similarity || "0") > 50)
        .map((r: any) => ({
          similarity: r.header?.similarity || "0",
          thumbnail: r.header?.thumbnail || "",
          title: r.data?.title || r.data?.source || r.data?.eng_name || r.data?.jp_name || "Unknown",
          source: r.data?.source || "",
          extUrls: r.data?.ext_urls || [],
          author: r.data?.author_name || r.data?.member_name || r.data?.creator?.join(", "),
          mangadexId: r.data?.md_id,
        }));
      setSauceResults(results);
    } catch (err) {
      console.error("SauceNAO search failed:", err);
      setSauceError("Không thể kết nối đến SauceNAO. Vui lòng thử lại sau.");
    } finally {
      setSauceLoading(false);
    }
  };

  const MangaCard = ({ manga, full = false }: { manga: MangaData; full?: boolean }) => (
    <div
      className={`rounded-xl overflow-hidden transition-colors ${isDark ? "bg-gray-800/60 border border-gray-700" : "bg-white border border-gray-200 shadow-sm"}`}
      onClick={() => !full && setSelectedManga(manga)}
      role={full ? undefined : "button"}
    >
      <div className={`flex ${full ? "flex-col sm:flex-row" : "flex-row"} gap-3 p-3`}>
        {manga.coverUrl && (
          <img
            src={manga.coverUrl}
            alt={manga.title}
            className={`${full ? "w-full sm:w-48 h-64 sm:h-auto" : "w-20 h-28 flex-shrink-0"} object-cover rounded-lg`}
            loading="lazy"
          />
        )}
        <div className="flex-1 min-w-0">
          <h3 className={`font-bold ${full ? "text-lg" : "text-sm"} line-clamp-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
            {manga.title}
          </h3>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {manga.status && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${isDark ? "bg-blue-900/40 text-blue-300" : "bg-blue-100 text-blue-700"}`}>
                {manga.status}
              </span>
            )}
            {manga.year && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600"}`}>
                {manga.year}
              </span>
            )}
          </div>
          <p className={`text-xs mt-2 ${full ? "line-clamp-6" : "line-clamp-3"} ${isDark ? "text-gray-400" : "text-gray-600"}`}>
            {manga.description}
          </p>
          {(full || manga.tags.length > 0) && (
            <div className="flex flex-wrap gap-1 mt-2">
              {manga.tags.slice(0, full ? 20 : 4).map((tag, i) => (
                <span key={i} className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${isDark ? "bg-pink-900/30 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                  {tag}
                </span>
              ))}
              {!full && manga.tags.length > 4 && (
                <span className={`px-1.5 py-0.5 text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  +{manga.tags.length - 4}
                </span>
              )}
            </div>
          )}
          {full && (
            <a
              href={`https://mangadex.org/title/${manga.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 mt-3 text-xs font-medium ${isDark ? "text-pink-400 hover:text-pink-300" : "text-pink-600 hover:text-pink-700"}`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Đọc trên MangaDex
            </a>
          )}
        </div>
      </div>
    </div>
  );

  const tabs = [
    { key: "daily" as const, icon: Star, label: "Manga of the Day" },
    { key: "search" as const, icon: Search, label: "Tìm kiếm" },
    { key: "sauce" as const, icon: ImageIcon, label: "Tìm nguồn ảnh" },
  ];

  return (
    <>
    <div className="px-3 md:px-4 py-3 space-y-3">
      {/* Section Tabs */}
      <div className={`flex rounded-lg overflow-hidden ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              if (tab.key === "sauce" && !betaAccepted) {
                setShowBetaWarning(true);
              } else {
                setActiveSection(tab.key);
              }
            }}
            className={`flex-1 py-2.5 text-xs font-medium transition-colors duration-200 flex items-center justify-center gap-1.5 ${
              activeSection === tab.key
                ? isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white"
                : isDark ? "text-gray-400" : "text-gray-500"
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" /> {tab.label}
          </button>
        ))}
      </div>

      {/* Manga of the Day */}
      {activeSection === "daily" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className={`text-lg font-bold flex items-center gap-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
              ⭐ Manga of the Day
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                localStorage.removeItem("manga_of_the_day");
                fetchDailyManga();
              }}
              className={`text-xs ${isDark ? "text-gray-400 hover:text-gray-200" : "text-gray-500 hover:text-gray-700"}`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
          {dailyLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className={`h-8 w-8 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
            </div>
          ) : dailyManga ? (
            <MangaCard manga={dailyManga} full />
          ) : (
            <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
              Không thể tải manga hôm nay.
            </p>
          )}
        </div>
      )}

      {/* Search */}
      {activeSection === "search" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Nhập tên manga..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className={`flex-1 ${isDark ? "bg-gray-800/60 border-gray-700 text-gray-100 placeholder:text-gray-500" : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"}`}
            />
            <Button
              onClick={handleSearch}
              disabled={searchLoading || !searchQuery.trim()}
              className={`${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
            >
              {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>

          {selectedManga ? (
            <div className="space-y-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedManga(null)}
                className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}
              >
                ← Quay lại kết quả
              </Button>
              <MangaCard manga={selectedManga} full />
            </div>
          ) : (
            <div className="space-y-2">
              {searchResults.map((manga) => (
                <MangaCard key={manga.id} manga={manga} />
              ))}
              {searchResults.length === 0 && !searchLoading && searchQuery && (
                <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  Không tìm thấy kết quả. Thử từ khóa khác!
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* SauceNAO Image Search */}
      {activeSection === "sauce" && (
        <div className="space-y-3">
          <h2 className={`text-lg font-bold flex items-center gap-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
            🔍 Tìm nguồn manga bằng ảnh
          </h2>
          <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Dán URL ảnh hoặc tải ảnh lên để tìm manga gốc qua SauceNAO
          </p>

          {/* Usage Counter */}
          {usageStats && (
            <div className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs ${
              usageStats.remaining_24h === 0
                ? isDark ? "bg-red-900/30 border border-red-700/50 text-red-300" : "bg-red-50 border border-red-200 text-red-600"
                : usageStats.remaining_24h <= 20
                  ? isDark ? "bg-amber-900/30 border border-amber-700/50 text-amber-300" : "bg-amber-50 border border-amber-200 text-amber-600"
                  : isDark ? "bg-gray-800/60 border border-gray-700 text-gray-300" : "bg-gray-50 border border-gray-200 text-gray-600"
            }`}>
              <div className="flex items-center gap-1.5">
                <span>📊</span>
                <span>Còn lại hôm nay:</span>
                <span className="font-bold">{usageStats.remaining_24h}/{usageStats.limit_24h}</span>
              </div>
              {usageStats.remaining_30s < 4 && (
                <div className={`ml-auto text-[10px] ${isDark ? "text-amber-400" : "text-amber-500"}`}>
                  ⏱ {usageStats.remaining_30s} lượt/30s
                </div>
              )}
              {usageStats.remaining_24h === 0 && (
                <div className="ml-auto font-medium">🚫 Đã hết lượt hôm nay</div>
              )}
            </div>
          )}
          
          <div className="space-y-2">
            <Input
              placeholder="Dán URL ảnh manga..."
              value={sauceUrl}
              onChange={(e) => { setSauceUrl(e.target.value); setSauceFile(null); }}
              onKeyDown={(e) => e.key === "Enter" && handleSauceSearch()}
              className={`${isDark ? "bg-gray-800/60 border-gray-700 text-gray-100 placeholder:text-gray-500" : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"}`}
            />
            
            <div className="flex gap-2">
              <label className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed cursor-pointer transition-colors text-xs ${
                sauceFile
                  ? isDark ? "border-pink-500 bg-pink-900/20 text-pink-300" : "border-pink-400 bg-pink-50 text-pink-600"
                  : isDark ? "border-gray-600 text-gray-400 hover:border-gray-500" : "border-gray-300 text-gray-500 hover:border-gray-400"
              }`}>
                <Upload className="h-3.5 w-3.5" />
                {sauceFile ? sauceFile.name : "Hoặc tải ảnh lên"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) { setSauceFile(f); setSauceUrl(""); }
                  }}
                />
              </label>
              <Button
                onClick={handleSauceSearch}
                disabled={sauceLoading || (!sauceUrl.trim() && !sauceFile) || (usageStats?.remaining_24h === 0)}
                className={`${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
              >
                {sauceLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {/* SauceNAO Results */}
          <div className="space-y-2">
            {sauceResults.map((result, i) => (
              <div
                key={i}
                className={`rounded-xl overflow-hidden p-3 ${isDark ? "bg-gray-800/60 border border-gray-700" : "bg-white border border-gray-200 shadow-sm"}`}
              >
                <div className="flex gap-3">
                  {result.thumbnail && (
                    <img
                      src={result.thumbnail}
                      alt={result.title}
                      className="w-16 h-20 object-cover rounded-lg flex-shrink-0"
                      loading="lazy"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`font-bold text-sm line-clamp-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                        {result.title}
                      </h3>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0 ${
                        parseFloat(result.similarity) > 85
                          ? "bg-green-900/40 text-green-300"
                          : parseFloat(result.similarity) > 70
                          ? "bg-yellow-900/40 text-yellow-300"
                          : "bg-red-900/40 text-red-300"
                      }`}>
                        {result.similarity}%
                      </span>
                    </div>
                    {result.author && (
                      <p className={`text-xs mt-1 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                        Tác giả: {result.author}
                      </p>
                    )}
                    {result.extUrls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {result.extUrls.map((url, j) => {
                          const domain = new URL(url).hostname.replace("www.", "");
                          return (
                            <a
                              key={j}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${isDark ? "bg-blue-900/30 text-blue-300 hover:bg-blue-900/50" : "bg-blue-100 text-blue-600 hover:bg-blue-200"}`}
                            >
                              {domain}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {sauceError && (
              <div className={`rounded-xl p-4 text-center ${isDark ? "bg-red-900/20 border border-red-800/40" : "bg-red-50 border border-red-200"}`}>
                <p className={`text-sm font-medium ${isDark ? "text-red-300" : "text-red-600"}`}>⚠️ Lỗi</p>
                <p className={`text-xs mt-1 ${isDark ? "text-red-400" : "text-red-500"}`}>{sauceError}</p>
              </div>
            )}
            {sauceResults.length === 0 && !sauceLoading && !sauceError && sauceSearched && (
              <div className={`rounded-xl p-6 text-center ${isDark ? "bg-gray-800/60 border border-gray-700" : "bg-gray-50 border border-gray-200"}`}>
                <p className={`text-sm font-medium ${isDark ? "text-gray-300" : "text-gray-600"}`}>😔 Không tìm thấy nguồn</p>
                <p className={`text-xs mt-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  Không tìm được kết quả phù hợp (trên 50% similarity). Thử ảnh khác hoặc ảnh rõ nét hơn.
                </p>
              </div>
            )}
            {!sauceSearched && !sauceLoading && (
              <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                Nhấn tìm kiếm để tìm nguồn ảnh manga
              </p>
            )}
          </div>
        </div>
      )}
    </div>

      {/* Beta Warning Dialog */}
      <Dialog open={showBetaWarning} onOpenChange={setShowBetaWarning}>
        <DialogContent className={`max-w-sm ${isDark ? "bg-gray-900 border-gray-700" : "bg-white"}`}>
          <DialogHeader>
            <DialogTitle className={`flex items-center gap-2 ${isDark ? "text-white" : "text-gray-900"}`}>
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Tính năng Beta
            </DialogTitle>
            <DialogDescription className={`text-sm space-y-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span className="block">
                🧪 Tính năng <strong>Tìm nguồn ảnh</strong> đang trong giai đoạn <strong>Beta</strong> và có thể phát sinh lỗi trong quá trình sử dụng.
              </span>
              <span className="block">
                ⚠️ Để tránh quá tải server, số lần sử dụng tính năng này sẽ bị <strong>giới hạn trong ngày cho toàn hệ thống</strong>. Khi đạt giới hạn, bạn sẽ cần chờ đến ngày hôm sau.
              </span>
              <span className="block">
                Vui lòng sử dụng hợp lý và báo lỗi nếu gặp vấn đề! 🙏
              </span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowBetaWarning(false)}
              className={isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : ""}>
              Quay lại
            </Button>
            <Button onClick={() => {
              setBetaAccepted(true);
              setShowBetaWarning(false);
              setActiveSection("sauce");
            }} className="bg-amber-500 hover:bg-amber-600 text-white">
              Tôi đã hiểu, tiếp tục
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

};

export default SpaceMangaTab;
