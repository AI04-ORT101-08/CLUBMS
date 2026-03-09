import { useState, useEffect, useCallback } from "react";
import { Loader2, Gift, Calendar, Newspaper, Copy, Check, ExternalLink, Gamepad2, ChevronDown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import genshinImg from "@/assets/genshin-impact.png";
import starRailImg from "@/assets/honkai-star-rail.png";
import zenlessImg from "@/assets/zenless-zone-zero.png";
import honkaiImg from "@/assets/honkai-impact-3rd.png";
import themisImg from "@/assets/tears-of-themis.png";

const API_BASE = "https://api.ennead.cc/mihoyo";

interface Game {
  slug: string;
  name: string;
  image: string;
  hasCalendar: boolean;
}

const GAMES: Game[] = [
  { slug: "genshin", name: "Genshin Impact", image: genshinImg, hasCalendar: true },
  { slug: "starrail", name: "Honkai: Star Rail", image: starRailImg, hasCalendar: true },
  { slug: "zenless", name: "Zenless Zone Zero", image: zenlessImg, hasCalendar: false },
  { slug: "honkai", name: "Honkai Impact 3rd", image: honkaiImg, hasCalendar: false },
  { slug: "themis", name: "Tears of Themis", image: themisImg, hasCalendar: false },
];

type TabType = "codes" | "calendar" | "news";

interface Code {
  code: string;
  rewards: string[];
}

interface CodesData {
  active: Code[];
  inactive: Code[];
}

interface CalendarEvent {
  id: number;
  name: string;
  description?: string;
  image_url?: string;
  type_name?: string;
  start_time: number;
  end_time: number;
  rewards?: { name: string; icon?: string; amount?: number; rarity?: string }[];
}

interface CalendarBanner {
  id: number;
  name: string;
  version?: string;
  characters?: { name: string; icon?: string; element?: string; rarity: number; path?: string }[];
  weapons?: { name: string; icon?: string; rarity: number }[];
  light_cones?: { name: string; icon?: string; rarity: number; path?: string }[];
  start_time: number;
  end_time: number;
}

interface CalendarData {
  events: CalendarEvent[];
  banners: CalendarBanner[];
  challenges?: CalendarEvent[];
}

interface NewsItem {
  id: string;
  title: string;
  description?: string;
  created_at: number;
  banner?: string;
  url?: string;
  type: string;
}

interface SpaceHoyoverseTabProps {
  isDark: boolean;
}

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

  const game = GAMES.find(g => g.slug === selectedGame)!;

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "codes") {
        const res = await fetch(`${API_BASE}/${selectedGame}/codes`);
        if (!res.ok) throw new Error("Failed to fetch codes");
        const data = await res.json();
        setCodesData(data);
      } else if (activeTab === "calendar") {
        const res = await fetch(`${API_BASE}/${selectedGame}/calendar`);
        if (!res.ok) throw new Error("Failed to fetch calendar");
        const data = await res.json();
        setCalendarData(data);
      } else if (activeTab === "news") {
        const res = await fetch(`${API_BASE}/${selectedGame}/news/${newsType}?lang=vi`);
        if (!res.ok) throw new Error("Failed to fetch news");
        const data = await res.json();
        setNewsData(data);
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Không thể tải dữ liệu", variant: "destructive" });
    }
    setLoading(false);
  }, [selectedGame, activeTab, newsType, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // When switching to calendar, if game doesn't support it, switch tab
  useEffect(() => {
    if (activeTab === "calendar" && !game.hasCalendar) {
      setActiveTab("codes");
    }
  }, [selectedGame, activeTab, game.hasCalendar]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({ title: `Đã sao chép: ${code}` });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString("vi-VN", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });
  };

  const isEventActive = (start: number, end: number) => {
    const now = Date.now() / 1000;
    return now >= start && now <= end;
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: "codes", label: "Codes", icon: <Gift className="h-3.5 w-3.5" /> },
    ...(game.hasCalendar ? [{ id: "calendar" as TabType, label: "Calendar", icon: <Calendar className="h-3.5 w-3.5" /> }] : []),
    { id: "news", label: "Tin tức", icon: <Newspaper className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="px-3 py-4 space-y-3 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Gamepad2 className={`h-5 w-5 ${isDark ? "text-purple-400" : "text-purple-500"}`} />
        <h2 className={`text-lg font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>HoYoverse</h2>
      </div>

      {/* Game Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {GAMES.map(g => (
          <button
            key={g.slug}
            onClick={() => setSelectedGame(g.slug)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              selectedGame === g.slug
                ? isDark
                  ? "bg-purple-500/20 text-purple-300 ring-1 ring-purple-500/50"
                  : "bg-purple-100 text-purple-700 ring-1 ring-purple-300"
                : isDark
                  ? "bg-gray-800 text-gray-400 hover:bg-gray-700"
                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
          >
            {g.emoji} {g.name}
          </button>
        ))}
      </div>

      {/* Tab Selector */}
      <div className={`flex rounded-lg overflow-hidden ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-all ${
              activeTab === tab.id
                ? isDark
                  ? "bg-purple-500/20 text-purple-300"
                  : "bg-purple-100 text-purple-700"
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
        <div className="flex justify-center py-12">
          <Loader2 className={`h-6 w-6 animate-spin ${isDark ? "text-purple-400" : "text-purple-500"}`} />
        </div>
      ) : (
        <>
          {/* CODES TAB */}
          {activeTab === "codes" && codesData && (
            <div className="space-y-2">
              {codesData.active.length === 0 ? (
                <div className={`text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  <Gift className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Không có mã đang hoạt động</p>
                </div>
              ) : (
                <>
                  <p className={`text-xs font-semibold ${isDark ? "text-green-400" : "text-green-600"}`}>
                    ✅ Đang hoạt động ({codesData.active.length})
                  </p>
                  {codesData.active.map((code, i) => (
                    <div key={i} className={`rounded-xl p-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <code className={`text-sm font-mono font-bold ${isDark ? "text-purple-300" : "text-purple-600"}`}>
                          {code.code}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyCode(code.code)}
                          className={`h-7 px-2 ${isDark ? "text-gray-400 hover:bg-gray-800" : "text-gray-500 hover:bg-gray-100"}`}
                        >
                          {copiedCode === code.code ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
                        </Button>
                      </div>
                      {code.rewards.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {code.rewards.map((r, j) => (
                            <span key={j} className={`text-[10px] px-1.5 py-0.5 rounded-full ${isDark ? "bg-gray-800 text-gray-400" : "bg-gray-100 text-gray-500"}`}>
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
                <>
                  <button
                    onClick={() => setShowInactive(!showInactive)}
                    className={`flex items-center gap-1 text-xs font-semibold mt-3 ${isDark ? "text-gray-500" : "text-gray-400"}`}
                  >
                    <ChevronDown className={`h-3 w-3 transition-transform ${showInactive ? "rotate-180" : ""}`} />
                    Đã hết hạn ({codesData.inactive.length})
                  </button>
                  {showInactive && codesData.inactive.map((code, i) => (
                    <div key={i} className={`rounded-xl p-3 opacity-50 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200"}`}>
                      <code className={`text-sm font-mono line-through ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {code.code}
                      </code>
                      {code.rewards.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {code.rewards.map((r, j) => (
                            <span key={j} className={`text-[10px] px-1.5 py-0.5 rounded-full ${isDark ? "bg-gray-800 text-gray-600" : "bg-gray-100 text-gray-400"}`}>
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* CALENDAR TAB */}
          {activeTab === "calendar" && calendarData && (
            <div className="space-y-4">
              {/* Banners */}
              {calendarData.banners && calendarData.banners.length > 0 && (
                <div className="space-y-2">
                  <p className={`text-xs font-semibold flex items-center gap-1 ${isDark ? "text-yellow-400" : "text-yellow-600"}`}>
                    <Sparkles className="h-3 w-3" /> Banner
                  </p>
                  {calendarData.banners.map((banner) => (
                    <div key={banner.id} className={`rounded-xl p-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
                      <div className="flex items-center justify-between">
                        <p className={`text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{banner.name}</p>
                        {banner.version && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isDark ? "bg-purple-900/40 text-purple-300" : "bg-purple-100 text-purple-600"}`}>
                            v{banner.version}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {formatTime(banner.start_time)} – {formatTime(banner.end_time)}
                      </p>
                      {/* Characters */}
                      {banner.characters && banner.characters.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {banner.characters.map((char, i) => (
                            <div key={i} className="flex items-center gap-1">
                              {char.icon && <img src={char.icon} alt={char.name} className="h-6 w-6 rounded-full" />}
                              <span className={`text-[11px] font-medium ${char.rarity === 5 ? (isDark ? "text-yellow-400" : "text-yellow-600") : (isDark ? "text-purple-400" : "text-purple-600")}`}>
                                {char.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Weapons / Light Cones */}
                      {(banner.weapons || banner.light_cones) && (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {(banner.weapons || banner.light_cones || []).map((item, i) => (
                            <div key={i} className="flex items-center gap-1">
                              {item.icon && <img src={item.icon} alt={item.name} className="h-5 w-5 rounded" />}
                              <span className={`text-[10px] ${isDark ? "text-gray-400" : "text-gray-500"}`}>{item.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Events */}
              {calendarData.events && calendarData.events.length > 0 && (
                <div className="space-y-2">
                  <p className={`text-xs font-semibold ${isDark ? "text-blue-400" : "text-blue-600"}`}>
                    📅 Sự kiện ({calendarData.events.length})
                  </p>
                  {calendarData.events.map((event) => {
                    const active = isEventActive(event.start_time, event.end_time);
                    return (
                      <div key={event.id} className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
                        {event.image_url && (
                          <img src={event.image_url} alt={event.name} className="w-full h-24 object-cover" />
                        )}
                        <div className="p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{event.name}</p>
                            {active && (
                              <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-400 font-bold">LIVE</span>
                            )}
                          </div>
                          <p className={`text-[10px] mt-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                            {formatTime(event.start_time)} – {formatTime(event.end_time)}
                          </p>
                          {event.rewards && event.rewards.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {event.rewards.slice(0, 5).map((r, i) => (
                                <span key={i} className={`text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5 ${isDark ? "bg-gray-800 text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                                  {r.icon && <img src={r.icon} alt="" className="h-3 w-3" />}
                                  {r.name}{r.amount ? ` x${r.amount}` : ""}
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

              {/* Challenges */}
              {calendarData.challenges && calendarData.challenges.length > 0 && (
                <div className="space-y-2">
                  <p className={`text-xs font-semibold ${isDark ? "text-red-400" : "text-red-600"}`}>
                    ⚔️ Thử thách
                  </p>
                  {calendarData.challenges.map((ch) => (
                    <div key={ch.id} className={`rounded-xl p-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
                      <p className={`text-sm font-semibold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{ch.name}</p>
                      <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {formatTime(ch.start_time)} – {formatTime(ch.end_time)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* NEWS TAB */}
          {activeTab === "news" && (
            <div className="space-y-2">
              {/* News type selector */}
              <div className="flex gap-1.5">
                {([
                  { id: "events" as const, label: "Sự kiện" },
                  { id: "notices" as const, label: "Thông báo" },
                  { id: "info" as const, label: "Thông tin" },
                ]).map(nt => (
                  <button
                    key={nt.id}
                    onClick={() => setNewsType(nt.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                      newsType === nt.id
                        ? isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-100 text-purple-700"
                        : isDark ? "bg-gray-800 text-gray-500" : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    {nt.label}
                  </button>
                ))}
              </div>

              {newsData.length === 0 ? (
                <div className={`text-center py-8 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  <Newspaper className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Chưa có tin tức</p>
                </div>
              ) : (
                newsData.map(news => (
                  <a
                    key={news.id}
                    href={news.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block rounded-xl overflow-hidden transition-all hover:scale-[1.01] ${isDark ? "bg-gray-900 border border-gray-800 hover:border-gray-700" : "bg-white border border-gray-200 shadow-sm hover:shadow-md"}`}
                  >
                    {news.banner && (
                      <img src={news.banner} alt="" className="w-full h-32 object-cover" />
                    )}
                    <div className="p-3">
                      <p className={`text-sm font-semibold line-clamp-2 ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                        {news.title}
                      </p>
                      {news.description && (
                        <p className={`text-xs mt-1 line-clamp-2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                          {news.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <span className={`text-[10px] ${isDark ? "text-gray-600" : "text-gray-300"}`}>
                          {formatTime(news.created_at)}
                        </span>
                        <ExternalLink className={`h-3 w-3 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
                      </div>
                    </div>
                  </a>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SpaceHoyoverseTab;
