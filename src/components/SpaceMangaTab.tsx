import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Loader2, BookOpen, Star, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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

const MANGADEX_API = "https://api.mangadex.org";

const getMangaTitle = (attributes: any): string => {
  return attributes.title?.en || attributes.title?.ja || attributes.title?.["ja-ro"] || Object.values(attributes.title || {})[0] as string || "Unknown";
};

const getMangaDescription = (attributes: any): string => {
  return attributes.description?.en || attributes.description?.vi || Object.values(attributes.description || {})[0] as string || "Không có mô tả.";
};

const getCoverUrl = (mangaId: string, coverFilename: string): string => {
  return `https://uploads.mangadex.org/covers/${mangaId}/${coverFilename}.256.jpg`;
};

const parseManga = (manga: any, coverFilename?: string): MangaData => {
  const attr = manga.attributes;
  let cover = coverFilename;
  if (!cover) {
    const coverRel = manga.relationships?.find((r: any) => r.type === "cover_art");
    cover = coverRel?.attributes?.fileName;
  }
  return {
    id: manga.id,
    title: getMangaTitle(attr),
    description: getMangaDescription(attr),
    coverUrl: cover ? getCoverUrl(manga.id, cover) : "",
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
  const [activeSection, setActiveSection] = useState<"daily" | "search">("daily");
  const [dailyManga, setDailyManga] = useState<MangaData | null>(null);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MangaData[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedManga, setSelectedManga] = useState<MangaData | null>(null);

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
        const today = new Date().toDateString();
        if (date === today) {
          setDailyManga(manga);
          setDailyLoading(false);
          return;
        }
      }

      const offset = getDailyOffset();
      const res = await fetch(
        `${MANGADEX_API}/manga?limit=1&offset=${offset}&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&order[followedCount]=desc`
      );
      const data = await res.json();
      if (data.data?.length > 0) {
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
    if (activeSection === "daily") {
      fetchDailyManga();
    }
  }, [activeSection, fetchDailyManga]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setSelectedManga(null);
    try {
      const res = await fetch(
        `${MANGADEX_API}/manga?title=${encodeURIComponent(searchQuery)}&limit=10&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica&order[relevance]=desc`
      );
      const data = await res.json();
      const results = (data.data || []).map((m: any) => parseManga(m));
      setSearchResults(results);
    } catch (err) {
      console.error("Manga search failed:", err);
    } finally {
      setSearchLoading(false);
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
                <span
                  key={i}
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${isDark ? "bg-pink-900/30 text-pink-300" : "bg-pink-100 text-pink-600"}`}
                >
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

  return (
    <div className="px-3 md:px-4 py-3 space-y-3">
      {/* Section Tabs */}
      <div className={`flex rounded-lg overflow-hidden relative ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
        <div
          className={`absolute top-0 bottom-0 w-1/2 rounded-lg transition-transform duration-300 ease-in-out ${isDark ? "bg-pink-600" : "bg-pink-500"}`}
          style={{ transform: activeSection === "search" ? "translateX(100%)" : "translateX(0)" }}
        />
        <button
          onClick={() => setActiveSection("daily")}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors duration-200 relative z-10 flex items-center justify-center gap-1.5 ${activeSection === "daily" ? "text-white" : isDark ? "text-gray-400" : "text-gray-500"}`}
        >
          <Star className="h-3.5 w-3.5" /> Manga of the Day
        </button>
        <button
          onClick={() => setActiveSection("search")}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors duration-200 relative z-10 flex items-center justify-center gap-1.5 ${activeSection === "search" ? "text-white" : isDark ? "text-gray-400" : "text-gray-500"}`}
        >
          <Search className="h-3.5 w-3.5" /> Tìm kiếm Manga
        </button>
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
    </div>
  );
};

export default SpaceMangaTab;
