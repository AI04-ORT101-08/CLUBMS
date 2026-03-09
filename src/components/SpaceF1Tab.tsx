import { useState, useEffect, useCallback } from "react";
import { Loader2, Trophy, Users, Calendar, Timer, Flag, ChevronDown, Zap, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import f1Logo from "@/assets/f1-logo.png";

const API = "https://api.openf1.org/v1";

// Team logo mapping (2024-2025 F1 teams)
const TEAM_LOGOS: Record<string, string> = {
  "Red Bull Racing": "https://media.formula1.com/content/dam/fom-website/teams/2024/red-bull-racing-logo.png",
  "McLaren": "https://media.formula1.com/content/dam/fom-website/teams/2024/mclaren-logo.png",
  "Ferrari": "https://media.formula1.com/content/dam/fom-website/teams/2024/ferrari-logo.png",
  "Mercedes": "https://media.formula1.com/content/dam/fom-website/teams/2024/mercedes-logo.png",
  "Aston Martin": "https://media.formula1.com/content/dam/fom-website/teams/2024/aston-martin-logo.png",
  "Alpine": "https://media.formula1.com/content/dam/fom-website/teams/2024/alpine-logo.png",
  "Williams": "https://media.formula1.com/content/dam/fom-website/teams/2024/williams-logo.png",
  "RB": "https://media.formula1.com/content/dam/fom-website/teams/2024/rb-logo.png",
  "Kick Sauber": "https://media.formula1.com/content/dam/fom-website/teams/2024/kick-sauber-logo.png",
  "Haas F1 Team": "https://media.formula1.com/content/dam/fom-website/teams/2024/haas-f1-team-logo.png",
  // Alternate names
  "Sauber": "https://media.formula1.com/content/dam/fom-website/teams/2024/kick-sauber-logo.png",
  "AlphaTauri": "https://media.formula1.com/content/dam/fom-website/teams/2024/rb-logo.png",
  "Visa Cash App RB F1 Team": "https://media.formula1.com/content/dam/fom-website/teams/2024/rb-logo.png",
  "Cadillac": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Cadillac_logo.svg/200px-Cadillac_logo.svg.png",
};

const getTeamLogo = (teamName: string | null | undefined): string | null => {
  if (!teamName) return null;
  // Try exact match first
  if (TEAM_LOGOS[teamName]) return TEAM_LOGOS[teamName];
  // Try partial match
  const key = Object.keys(TEAM_LOGOS).find(k => teamName.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(teamName.toLowerCase()));
  return key ? TEAM_LOGOS[key] : null;
};

interface Driver {
  driver_number: number;
  broadcast_name: string;
  full_name: string;
  name_acronym: string;
  team_name: string;
  team_colour: string;
  headshot_url: string;
  session_key: number;
}

interface DriverStanding {
  driver_number: number;
  points_current: number;
  position_current: number;
  session_key: number;
}

interface TeamStanding {
  team_name: string;
  points_current: number;
  position_current: number;
  session_key: number;
}

interface Meeting {
  meeting_key: number;
  meeting_name: string;
  meeting_official_name: string;
  circuit_short_name: string;
  country_name: string;
  country_flag: string;
  circuit_image: string;
  date_start: string;
  date_end: string;
  location: string;
  year: number;
}

interface SessionResult {
  driver_number: number;
  position: number;
  points: number;
  session_key: number;
}

interface Session {
  session_key: number;
  session_name: string;
  session_type: string;
  meeting_key: number;
  date_start: string;
  date_end: string;
}

type TabType = "standings" | "schedule" | "drivers";

interface SpaceF1TabProps {
  isDark: boolean;
}

const SpaceF1Tab = ({ isDark }: SpaceF1TabProps) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>("standings");
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driverStandings, setDriverStandings] = useState<DriverStanding[]>([]);
  const [teamStandings, setTeamStandings] = useState<TeamStanding[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [standingsView, setStandingsView] = useState<"drivers" | "teams">("drivers");
  const [driverMap, setDriverMap] = useState<Record<number, Driver>>({});

  // Helper to find the latest race session key
  const getLatestRaceSessionKey = useCallback(async (): Promise<number | null> => {
    try {
      const meetingsRes = await fetch(`${API}/meetings?year=2025`);
      if (!meetingsRes.ok) return null;
      const meetingsData: Meeting[] = await meetingsRes.json();
      if (meetingsData.length === 0) return null;
      const latestMeeting = meetingsData[meetingsData.length - 1];
      const sessionsRes = await fetch(`${API}/sessions?meeting_key=${latestMeeting.meeting_key}&session_type=Race`);
      if (!sessionsRes.ok) return null;
      const sessions: Session[] = await sessionsRes.json();
      if (sessions.length === 0) return null;
      return sessions[sessions.length - 1].session_key;
    } catch {
      return null;
    }
  }, []);

  const fetchDrivers = useCallback(async (): Promise<Record<number, Driver>> => {
    try {
      let res = await fetch(`${API}/drivers?session_key=latest`);
      if (!res.ok) {
        const sessionKey = await getLatestRaceSessionKey();
        if (sessionKey) {
          res = await fetch(`${API}/drivers?session_key=${sessionKey}`);
        }
      }
      if (!res.ok) return {};
      const data: Driver[] = await res.json();
      const map: Record<number, Driver> = {};
      data.forEach(d => { map[d.driver_number] = d; });
      setDrivers(Object.values(map));
      setDriverMap(map);
      return map;
    } catch {
      return {};
    }
  }, [getLatestRaceSessionKey]);

  const fetchTabData = useCallback(async (tab: TabType) => {
    try {
      if (tab === "standings") {
        let driversRes = await fetch(`${API}/championship_drivers?session_key=latest`);
        let teamsRes = await fetch(`${API}/championship_teams?session_key=latest`);
        
        if (!driversRes.ok || !teamsRes.ok) {
          const sessionKey = await getLatestRaceSessionKey();
          if (sessionKey) {
            if (!driversRes.ok) {
              driversRes = await fetch(`${API}/championship_drivers?session_key=${sessionKey}`);
            }
            if (!teamsRes.ok) {
              teamsRes = await fetch(`${API}/championship_teams?session_key=${sessionKey}`);
            }
          }
        }

        if (driversRes.ok) {
          const data: DriverStanding[] = await driversRes.json();
          if (Array.isArray(data) && data.length > 0) {
            const bestByDriver = new Map<number, DriverStanding>();
            data.forEach(d => {
              const existing = bestByDriver.get(d.driver_number);
              if (!existing || d.session_key > existing.session_key) {
                bestByDriver.set(d.driver_number, d);
              }
            });
            setDriverStandings(
              Array.from(bestByDriver.values()).sort((a, b) => a.position_current - b.position_current)
            );
          }
        }
        if (teamsRes.ok) {
          const data: TeamStanding[] = await teamsRes.json();
          if (Array.isArray(data) && data.length > 0) {
            const bestByTeam = new Map<string, TeamStanding>();
            data.forEach(t => {
              const existing = bestByTeam.get(t.team_name);
              if (!existing || t.session_key > existing.session_key) {
                bestByTeam.set(t.team_name, t);
              }
            });
            setTeamStandings(
              Array.from(bestByTeam.values()).sort((a, b) => a.position_current - b.position_current)
            );
          }
        }
      } else if (tab === "schedule") {
        const currentYear = new Date().getFullYear();
        let res = await fetch(`${API}/meetings?year=${currentYear}`);
        let data: Meeting[] = [];
        if (res.ok) {
          data = await res.json();
        }
        if (data.length === 0) {
          const res2 = await fetch(`${API}/meetings?year=2025`);
          if (res2.ok) {
            data = await res2.json();
          }
        }
        setMeetings(data);
      }
    } catch (err) {
      console.error("F1 API error:", err);
      toast({ title: "Không thể tải dữ liệu F1", variant: "destructive" });
    }
  }, [toast, getLatestRaceSessionKey]);

  // Initial load: fetch drivers first, then tab data
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      await fetchDrivers();
      if (!cancelled) {
        await fetchTabData("standings");
        setInitialLoaded(true);
        setLoading(false);
      }
    };
    init();
    return () => { cancelled = true; };
  }, [fetchDrivers, fetchTabData]);

  // When tab changes after initial load, fetch new tab data
  useEffect(() => {
    if (!initialLoaded) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      await fetchTabData(activeTab);
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [activeTab, initialLoaded, fetchTabData]);

  const cardClass = isDark
    ? "bg-white/[0.04] backdrop-blur-sm border border-white/[0.08] hover:border-white/[0.15]"
    : "bg-white/70 backdrop-blur-sm border border-red-100/60 shadow-sm hover:shadow-md";

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: "standings", label: "BXH", icon: <Trophy className="h-3.5 w-3.5" /> },
    { id: "schedule", label: "Lịch đua", icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "drivers", label: "Tay đua", icon: <Users className="h-3.5 w-3.5" /> },
  ];

  const getPositionColor = (pos: number) => {
    if (pos === 1) return isDark ? "text-yellow-400" : "text-yellow-600";
    if (pos === 2) return isDark ? "text-gray-300" : "text-gray-500";
    if (pos === 3) return isDark ? "text-amber-600" : "text-amber-700";
    return isDark ? "text-gray-400" : "text-gray-600";
  };

  const getPositionBg = (pos: number) => {
    if (pos === 1) return isDark ? "bg-yellow-500/15" : "bg-yellow-50";
    if (pos === 2) return isDark ? "bg-gray-500/10" : "bg-gray-50";
    if (pos === 3) return isDark ? "bg-amber-500/10" : "bg-amber-50";
    return "";
  };

  const isUpcoming = (dateStart: string) => new Date(dateStart) > new Date();
  const isPast = (dateEnd: string) => new Date(dateEnd) < new Date();

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });

  return (
    <div className="px-3 py-4 space-y-4 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <img src={f1Logo} alt="F1" className="h-7 object-contain" />
        <div>
          <h2 className={`text-lg font-bold leading-tight ${isDark ? "text-gray-100" : "text-gray-900"}`}>
            Formula 1
          </h2>
          <p className={`text-[11px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
            Powered by OpenF1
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
                  ? "bg-gradient-to-r from-red-500/30 to-orange-500/20 text-red-300 shadow-sm"
                  : "bg-white text-red-700 shadow-sm"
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
          <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isDark ? "bg-red-500/10" : "bg-red-50"}`}>
            <Loader2 className={`h-5 w-5 animate-spin ${isDark ? "text-red-400" : "text-red-500"}`} />
          </div>
          <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Đang tải...</p>
        </div>
      ) : (
        <>
          {/* ── STANDINGS TAB ── */}
          {activeTab === "standings" && (
            <div className="space-y-3">
              {/* Toggle drivers/teams */}
              <div className={`flex gap-1 p-0.5 rounded-lg ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                {(["drivers", "teams"] as const).map(v => (
                  <button
                    key={v}
                    onClick={() => setStandingsView(v)}
                    className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold transition-all ${
                      standingsView === v
                        ? isDark ? "bg-red-500/20 text-red-300" : "bg-white text-red-600 shadow-sm"
                        : isDark ? "text-gray-500" : "text-gray-400"
                    }`}
                  >
                    {v === "drivers" ? "Tay đua" : "Đội đua"}
                  </button>
                ))}
              </div>

              {standingsView === "drivers" ? (
                <div className="space-y-1.5">
                  {driverStandings.length === 0 ? (
                    <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                      Chưa có dữ liệu bảng xếp hạng
                    </p>
                  ) : (
                     driverStandings.map((s) => {
                       const driver = driverMap[s.driver_number];
                       const teamLogo = driver ? getTeamLogo(driver.team_name) : null;
                       return (
                         <div
                           key={s.driver_number}
                           className={`rounded-xl p-3 flex items-center gap-3 transition-all ${cardClass} ${getPositionBg(s.position_current)}`}
                         >
                           <span className={`text-lg font-black w-7 text-center ${getPositionColor(s.position_current)}`}>
                             {s.position_current}
                           </span>
                           {driver?.headshot_url ? (
                             <img src={driver.headshot_url} alt="" className="h-9 w-9 rounded-full object-cover bg-gray-200" />
                           ) : (
                             <div className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold ${isDark ? "bg-gray-800 text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                               {s.driver_number}
                             </div>
                           )}
                           <div className="flex-1 min-w-0">
                             <p className={`text-sm font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                               {driver?.full_name || `#${s.driver_number}`}
                             </p>
                             <div className="flex items-center gap-1.5">
                               {teamLogo ? (
                                 <img src={teamLogo} alt="" className="h-3.5 w-auto object-contain" />
                               ) : driver?.team_colour ? (
                                 <div className="h-2 w-2 rounded-full" style={{ backgroundColor: `#${driver.team_colour}` }} />
                               ) : null}
                               <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                 {driver?.team_name || ""}
                               </span>
                             </div>
                           </div>
                           <div className="text-right">
                             <p className={`text-sm font-black ${isDark ? "text-white" : "text-gray-900"}`}>
                               {s.points_current}
                             </p>
                             <p className={`text-[9px] uppercase tracking-wider ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                               PTS
                             </p>
                           </div>
                         </div>
                       );
                     })
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {teamStandings.length === 0 ? (
                    <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                      Chưa có dữ liệu bảng xếp hạng
                    </p>
                  ) : (
                     teamStandings.map((s) => {
                       const teamDrivers = drivers.filter(d => d.team_name === s.team_name);
                       const teamLogo = getTeamLogo(s.team_name);
                       const teamColour = teamDrivers[0]?.team_colour || "666";
                       return (
                         <div
                           key={s.team_name}
                           className={`rounded-xl p-3 transition-all ${cardClass} ${getPositionBg(s.position_current)}`}
                         >
                           <div className="flex items-center gap-3">
                             <span className={`text-lg font-black w-7 text-center ${getPositionColor(s.position_current)}`}>
                               {s.position_current}
                             </span>
                             {teamLogo ? (
                               <img src={teamLogo} alt={s.team_name} className="h-8 w-8 object-contain" />
                             ) : (
                               <div
                                 className="h-9 w-1 rounded-full"
                                 style={{ backgroundColor: `#${teamColour}` }}
                               />
                             )}
                             <div className="flex-1 min-w-0">
                               <p className={`text-sm font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                                 {s.team_name}
                               </p>
                             </div>
                             <div className="text-right">
                               <p className={`text-sm font-black ${isDark ? "text-white" : "text-gray-900"}`}>
                                 {s.points_current}
                               </p>
                               <p className={`text-[9px] uppercase tracking-wider ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                                 PTS
                               </p>
                             </div>
                           </div>
                           {/* Team drivers */}
                           {teamDrivers.length > 0 && (
                             <div className={`mt-2 pt-2 flex gap-3 ${isDark ? "border-t border-white/[0.06]" : "border-t border-gray-100"}`}>
                               {teamDrivers.slice(0, 2).map(d => (
                                 <div key={d.driver_number} className="flex items-center gap-1.5">
                                   {d.headshot_url ? (
                                     <img src={d.headshot_url} alt="" className="h-5 w-5 rounded-full object-cover bg-gray-200" />
                                   ) : (
                                     <div className={`h-5 w-5 rounded-full flex items-center justify-center text-[8px] font-bold ${isDark ? "bg-gray-700 text-gray-400" : "bg-gray-100 text-gray-500"}`}>
                                       {d.driver_number}
                                     </div>
                                   )}
                                   <span className={`text-[10px] ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                     {d.name_acronym}
                                   </span>
                                   <span className={`text-[9px] font-mono ${isDark ? "text-gray-600" : "text-gray-400"}`}>
                                     #{d.driver_number}
                                   </span>
                                 </div>
                               ))}
                             </div>
                           )}
                         </div>
                       );
                     })
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── SCHEDULE TAB ── */}
          {activeTab === "schedule" && (
            <div className="space-y-2.5">
              {meetings.length === 0 ? (
                <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  Chưa có lịch đua
                </p>
              ) : (
                <>
                  {/* Upcoming races first, then past */}
                  {(() => {
                    const upcoming = meetings.filter(m => !isPast(m.date_end));
                    const past = meetings.filter(m => isPast(m.date_end)).reverse();
                    return (
                      <>
                        {upcoming.length > 0 && (
                          <>
                            <div className="flex items-center gap-2 mb-1">
                              <div className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                              <p className={`text-xs font-semibold ${isDark ? "text-green-400" : "text-green-600"}`}>
                                Sắp diễn ra ({upcoming.length})
                              </p>
                            </div>
                            {upcoming.slice(0, 5).map(m => (
                              <MeetingCard key={m.meeting_key} meeting={m} isDark={isDark} cardClass={cardClass} isUpcoming={true} />
                            ))}
                          </>
                        )}
                        {past.length > 0 && (
                          <>
                            <div className="flex items-center gap-2 mt-4 mb-1">
                              <Flag className={`h-3.5 w-3.5 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                              <p className={`text-xs font-semibold ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                Đã hoàn thành ({past.length})
                              </p>
                            </div>
                            {past.slice(0, 5).map(m => (
                              <MeetingCard key={m.meeting_key} meeting={m} isDark={isDark} cardClass={cardClass} isUpcoming={false} />
                            ))}
                          </>
                        )}
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          )}

          {/* ── DRIVERS TAB ── */}
          {activeTab === "drivers" && (
            <div className="space-y-2">
              {drivers.length === 0 ? (
                <p className={`text-center py-8 text-sm ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  Đang tải danh sách tay đua...
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {drivers
                    .sort((a, b) => a.driver_number - b.driver_number)
                    .map(driver => (
                      <div
                        key={driver.driver_number}
                        className={`rounded-xl p-3 transition-all ${cardClass}`}
                      >
                        <div className="flex items-center gap-2.5">
                          {driver.headshot_url ? (
                            <img src={driver.headshot_url} alt={driver.full_name} className="h-12 w-12 rounded-full object-cover bg-gray-200" />
                          ) : (
                            <div className={`h-12 w-12 rounded-full flex items-center justify-center text-lg font-black ${isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-600"}`}>
                              {driver.driver_number}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
                              {driver.full_name}
                            </p>
                            <p className={`text-[10px] font-mono font-bold ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                              #{driver.driver_number} • {driver.name_acronym}
                            </p>
                            <div className="flex items-center gap-1 mt-0.5">
                              <div
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: `#${driver.team_colour}` }}
                              />
                              <span className={`text-[9px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                {driver.team_name}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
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

// Session display helpers
const SESSION_ORDER: Record<string, number> = {
  "Practice 1": 1, "Practice 2": 2, "Practice 3": 3,
  "Sprint Qualifying": 4, "Sprint Shootout": 4, "Sprint": 5, "Sprint Race": 5,
  "Qualifying": 6, "Race": 7,
};

const getSessionIcon = (name: string) => {
  if (name.includes("Practice")) return "🏁";
  if (name.includes("Sprint") && name.includes("Qual")) return "⚡";
  if (name.includes("Sprint") || name.includes("Sprint Race")) return "🏎️";
  if (name.includes("Qualifying")) return "🔥";
  if (name === "Race") return "🏆";
  return "📋";
};

const getSessionLabel = (name: string) => {
  const map: Record<string, string> = {
    "Practice 1": "FP1", "Practice 2": "FP2", "Practice 3": "FP3",
    "Sprint Qualifying": "Sprint Quali", "Sprint Shootout": "Sprint Quali",
    "Sprint": "Sprint Race", "Sprint Race": "Sprint Race",
    "Qualifying": "Qualifying", "Race": "Main Race",
  };
  return map[name] || name;
};

// Meeting card sub-component
const MeetingCard = ({
  meeting: m,
  isDark,
  cardClass,
  isUpcoming,
}: {
  meeting: Meeting;
  isDark: boolean;
  cardClass: string;
  isUpcoming: boolean;
}) => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const now = new Date();
  const start = new Date(m.date_start);
  const end = new Date(m.date_end);
  const isLive = now >= start && now <= end;

  const formatRange = () => {
    const s = start.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
    const e = end.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
    return `${s} – ${e}`;
  };

  const daysUntil = () => {
    const diff = Math.ceil((start.getTime() - now.getTime()) / 86400000);
    if (diff <= 0) return null;
    return `${diff} ngày nữa`;
  };

  const loadSessions = async () => {
    if (sessions.length > 0) { setExpanded(!expanded); return; }
    setLoadingSessions(true);
    setExpanded(true);
    try {
      const res = await fetch(`${API}/sessions?meeting_key=${m.meeting_key}`);
      if (res.ok) {
        const data: Session[] = await res.json();
        const sorted = data.sort((a, b) => {
          const orderA = SESSION_ORDER[a.session_name] ?? 99;
          const orderB = SESSION_ORDER[b.session_name] ?? 99;
          return orderA - orderB;
        });
        setSessions(sorted);
      }
    } catch { /* ignore */ }
    setLoadingSessions(false);
  };

  const formatSessionTime = (d: string) =>
    new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  const isSessionPast = (d: string) => new Date(d) < now;
  const isSessionLive = (s: Session) => {
    const sStart = new Date(s.date_start);
    const sEnd = new Date(s.date_end);
    return now >= sStart && now <= sEnd;
  };

  return (
    <div className={`rounded-xl overflow-hidden transition-all ${cardClass} ${!isUpcoming ? "opacity-60" : ""}`}>
      {m.circuit_image && isUpcoming && (
        <div className="relative">
          <div className={`w-full h-20 flex items-center justify-center ${isDark ? "bg-gray-800/50" : "bg-gray-50"}`}>
            <img src={m.circuit_image} alt={m.circuit_short_name} className="h-16 object-contain opacity-70" />
          </div>
          {isLive && (
            <div className="absolute top-2 right-2">
              <span className="text-[9px] px-2 py-1 rounded-md font-bold bg-red-500/90 text-white backdrop-blur-sm flex items-center gap-1">
                <Zap className="h-2.5 w-2.5" /> LIVE
              </span>
            </div>
          )}
          {!isLive && isUpcoming && daysUntil() && (
            <div className="absolute top-2 right-2">
              <span className={`text-[9px] px-2 py-1 rounded-md font-bold backdrop-blur-sm ${isDark ? "bg-white/10 text-gray-300" : "bg-black/5 text-gray-600"}`}>
                {daysUntil()}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="p-3">
        <div className="flex items-start gap-2">
          {m.country_flag && (
            <img src={m.country_flag} alt="" className="h-4 w-6 rounded-sm object-cover mt-0.5 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-bold truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>
              {m.meeting_name}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <MapPin className={`h-3 w-3 shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
              <span className={`text-[10px] truncate ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {m.location}, {m.country_name}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <Clock className={`h-3 w-3 shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
              <span className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {formatRange()}
              </span>
            </div>
          </div>
        </div>

        {/* Expand button */}
        <button
          onClick={loadSessions}
          className={`mt-2 w-full flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
            isDark
              ? "bg-white/[0.04] hover:bg-white/[0.08] text-gray-400"
              : "bg-gray-50 hover:bg-gray-100 text-gray-500"
          }`}
        >
          {loadingSessions ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <>
              <Timer className="h-3 w-3" />
              {expanded ? "Ẩn phiên đua" : "Xem chi tiết phiên đua"}
              <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </>
          )}
        </button>

        {/* Session details */}
        {expanded && sessions.length > 0 && (
          <div className={`mt-2 pt-2 space-y-1.5 ${isDark ? "border-t border-white/[0.06]" : "border-t border-gray-100"}`}>
            {sessions.map((s) => {
              const live = isSessionLive(s);
              const past = isSessionPast(s.date_end);
              return (
                <div
                  key={s.session_key}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] transition-all ${
                    live
                      ? isDark
                        ? "bg-red-500/15 border border-red-500/30"
                        : "bg-red-50 border border-red-200"
                      : past
                        ? isDark ? "bg-white/[0.02] opacity-50" : "bg-gray-50/50 opacity-50"
                        : isDark ? "bg-white/[0.03]" : "bg-gray-50"
                  }`}
                >
                  <span className="text-sm">{getSessionIcon(s.session_name)}</span>
                  <span className={`font-semibold flex-1 ${
                    live
                      ? isDark ? "text-red-300" : "text-red-600"
                      : isDark ? "text-gray-300" : "text-gray-700"
                  }`}>
                    {getSessionLabel(s.session_name)}
                    {live && (
                      <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-red-500 text-white font-bold animate-pulse">
                        LIVE
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] font-mono ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    {formatSessionTime(s.date_start)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {expanded && sessions.length === 0 && !loadingSessions && (
          <p className={`mt-2 text-center text-[10px] ${isDark ? "text-gray-600" : "text-gray-400"}`}>
            Chưa có thông tin phiên đua
          </p>
        )}
      </div>
    </div>
  );
};

export default SpaceF1Tab;
