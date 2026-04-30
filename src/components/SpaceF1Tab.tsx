import { f1Fetch } from "@/lib/openf1RateLimiter";
import { useState, useEffect, useCallback } from "react";
import { Trophy, Users, Calendar, ChevronDown, Zap, MapPin, Clock, Timer, Flag, TrendingUp, Hash, Star, X, ExternalLink, Award, Wrench, Building2, User, Activity } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import f1Logo from "@/assets/f1-logo.png";
import F1RaceResults from "@/components/f1/F1RaceResults";
import F1TelemetryTab from "@/components/f1/F1TelemetryTab";

import { FancySpinner } from "@/components/FancySpinner";
const API = "https://api.openf1.org/v1";

const TEAM_COLORS: Record<string, string> = {
  "Red Bull Racing": "#3671C6", "McLaren": "#FF8000", "Ferrari": "#E8002D",
  "Mercedes": "#27F4D2", "Aston Martin": "#229971", "Alpine": "#FF87BC",
  "Williams": "#64C4FF", "RB": "#6692FF", "Kick Sauber": "#52E252",
  "Haas F1 Team": "#B6BABD", "Sauber": "#52E252", "AlphaTauri": "#6692FF",
  "Visa Cash App RB F1 Team": "#6692FF", "Cadillac": "#C0C0C0",
};

interface TeamInfo {
  carName: string;
  principal: string;
  base: string;
  powerUnit: string;
  championships: number;
  firstEntry: number;
  carImageUrl: string;
}

const TEAM_INFO: Record<string, TeamInfo> = {
  "Red Bull Racing": {
    carName: "RB21", principal: "Christian Horner", base: "Milton Keynes, UK",
    powerUnit: "Honda RBPT", championships: 6, firstEntry: 2005,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/red-bull-racing.png",
  },
  "McLaren": {
    carName: "MCL39", principal: "Andrea Stella", base: "Woking, UK",
    powerUnit: "Mercedes", championships: 8, firstEntry: 1966,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/mclaren.png",
  },
  "Ferrari": {
    carName: "SF-25", principal: "Frédéric Vasseur", base: "Maranello, Italy",
    powerUnit: "Ferrari", championships: 16, firstEntry: 1950,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/ferrari.png",
  },
  "Mercedes": {
    carName: "W16", principal: "Toto Wolff", base: "Brackley, UK",
    powerUnit: "Mercedes", championships: 8, firstEntry: 1954,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/mercedes.png",
  },
  "Aston Martin": {
    carName: "AMR25", principal: "Andy Cowell", base: "Silverstone, UK",
    powerUnit: "Honda RBPT", championships: 0, firstEntry: 2021,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/aston-martin.png",
  },
  "Alpine": {
    carName: "A525", principal: "Oliver Oakes", base: "Enstone, UK",
    powerUnit: "Mercedes", championships: 2, firstEntry: 2021,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/alpine.png",
  },
  "Williams": {
    carName: "FW47", principal: "James Vowles", base: "Grove, UK",
    powerUnit: "Mercedes", championships: 9, firstEntry: 1978,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/williams.png",
  },
  "Visa Cash App RB F1 Team": {
    carName: "VCARB 02", principal: "Laurent Mekies", base: "Faenza, Italy",
    powerUnit: "Honda RBPT", championships: 0, firstEntry: 2024,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/rb.png",
  },
  "RB": {
    carName: "VCARB 02", principal: "Laurent Mekies", base: "Faenza, Italy",
    powerUnit: "Honda RBPT", championships: 0, firstEntry: 2024,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/rb.png",
  },
  "Kick Sauber": {
    carName: "C45", principal: "Mattia Binotto", base: "Hinwil, Switzerland",
    powerUnit: "Ferrari", championships: 0, firstEntry: 1993,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/kick-sauber.png",
  },
  "Sauber": {
    carName: "C45", principal: "Mattia Binotto", base: "Hinwil, Switzerland",
    powerUnit: "Ferrari", championships: 0, firstEntry: 1993,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/kick-sauber.png",
  },
  "Haas F1 Team": {
    carName: "VF-25", principal: "Ayao Komatsu", base: "Kannapolis, USA",
    powerUnit: "Ferrari", championships: 0, firstEntry: 2016,
    carImageUrl: "https://media.formula1.com/d_team_car_fallback_image.png/content/dam/fom-website/teams/2025/haas.png",
  },
  "Cadillac": {
    carName: "Cadillac F1", principal: "TBA", base: "USA",
    powerUnit: "Ferrari", championships: 0, firstEntry: 2026,
    carImageUrl: "",
  },
};

const getTeamInfo = (name: string): TeamInfo | null => {
  if (TEAM_INFO[name]) return TEAM_INFO[name];
  const key = Object.keys(TEAM_INFO).find(k => name.toLowerCase().includes(k.toLowerCase()));
  return key ? TEAM_INFO[key] : null;
};

const getTeamColor = (name: string | null | undefined): string => {
  if (!name) return "#666";
  if (TEAM_COLORS[name]) return TEAM_COLORS[name];
  const key = Object.keys(TEAM_COLORS).find(k => name.toLowerCase().includes(k.toLowerCase()));
  return key ? TEAM_COLORS[key] : "#666";
};

interface Driver {
  driver_number: number; broadcast_name: string; full_name: string;
  name_acronym: string; team_name: string; team_colour: string;
  headshot_url: string; session_key: number;
}
interface DriverStanding { driver_number: number; points_current: number; position_current: number; session_key: number; }
interface TeamStanding { team_name: string; points_current: number; position_current: number; session_key: number; }
interface Meeting {
  meeting_key: number; meeting_name: string; meeting_official_name: string;
  circuit_short_name: string; country_name: string; country_flag: string;
  circuit_image: string; date_start: string; date_end: string; location: string; year: number;
}
interface Session { session_key: number; session_name: string; session_type: string; meeting_key: number; date_start: string; date_end: string; }

type TabType = "standings" | "schedule" | "drivers" | "results" | "telemetry";
interface SpaceF1TabProps { isDark: boolean; }

const SpaceF1Tab = ({ isDark }: SpaceF1TabProps) => {
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);
  const [activeTab, setActiveTab] = useState<TabType>("standings");
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driverStandings, setDriverStandings] = useState<DriverStanding[]>([]);
  const [teamStandings, setTeamStandings] = useState<TeamStanding[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [standingsView, setStandingsView] = useState<"drivers" | "teams">("drivers");
  const [driverMap, setDriverMap] = useState<Record<number, Driver>>({});
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const getLatestRaceSessionKey = useCallback(async (): Promise<number | null> => {
    try {
      const yr = new Date().getFullYear();
      let r = await f1Fetch(`${API}/meetings?year=${yr}`);
      let d: Meeting[] = r.ok ? await r.json() : [];
      if (!d.length && yr !== 2025) {
        r = await f1Fetch(`${API}/meetings?year=2025`);
        d = r.ok ? await r.json() : [];
      }
      if (!d.length) return null;
      // Find the latest meeting that has already started
      const now = new Date();
      const pastMeetings = d.filter(m => new Date(m.date_start) <= now);
      const pick = pastMeetings.length ? pastMeetings[pastMeetings.length - 1] : d[d.length - 1];
      const sr = await f1Fetch(`${API}/sessions?meeting_key=${pick.meeting_key}&session_type=Race`);
      if (!sr.ok) return null;
      const ss: Session[] = await sr.json();
      return ss.length ? ss[ss.length - 1].session_key : null;
    } catch { return null; }
  }, []);

  const fetchDrivers = useCallback(async (): Promise<Record<number, Driver>> => {
    try {
      let res = await f1Fetch(`${API}/drivers?session_key=latest`);
      if (!res.ok) { const sk = await getLatestRaceSessionKey(); if (sk) res = await f1Fetch(`${API}/drivers?session_key=${sk}`); }
      if (!res.ok) return {};
      const data: Driver[] = await res.json();
      const map: Record<number, Driver> = {};
      data.forEach(d => { map[d.driver_number] = d; });
      setDrivers(Object.values(map));
      setDriverMap(map);
      return map;
    } catch { return {}; }
  }, [getLatestRaceSessionKey]);

  const fetchTabData = useCallback(async (tab: TabType) => {
    try {
      if (tab === "standings") {
        let dr = await f1Fetch(`${API}/championship_drivers?session_key=latest`);
        let tr = await f1Fetch(`${API}/championship_teams?session_key=latest`);
        if (!dr.ok || !tr.ok) {
          const sk = await getLatestRaceSessionKey();
          if (sk) { if (!dr.ok) dr = await f1Fetch(`${API}/championship_drivers?session_key=${sk}`); if (!tr.ok) tr = await f1Fetch(`${API}/championship_teams?session_key=${sk}`); }
        }
        if (dr.ok) {
          const data: DriverStanding[] = await dr.json();
          if (Array.isArray(data) && data.length) {
            const best = new Map<number, DriverStanding>();
            data.forEach(d => { const e = best.get(d.driver_number); if (!e || d.session_key > e.session_key) best.set(d.driver_number, d); });
            setDriverStandings(Array.from(best.values()).sort((a, b) => a.position_current - b.position_current));
          }
        }
        if (tr.ok) {
          const data: TeamStanding[] = await tr.json();
          if (Array.isArray(data) && data.length) {
            const best = new Map<string, TeamStanding>();
            data.forEach(t => { const e = best.get(t.team_name); if (!e || t.session_key > e.session_key) best.set(t.team_name, t); });
            setTeamStandings(Array.from(best.values()).sort((a, b) => a.position_current - b.position_current));
          }
        }
      } else if (tab === "schedule") {
        const yr = new Date().getFullYear();
        let res = await f1Fetch(`${API}/meetings?year=${yr}`);
        let data: Meeting[] = res.ok ? await res.json() : [];
        if (!data.length) { const r2 = await f1Fetch(`${API}/meetings?year=2025`); if (r2.ok) data = await r2.json(); }
        setMeetings(data);
      }
    } catch (err) { console.error("F1 API error:", err); toast({ title: T("f1.cantLoadData"), variant: "destructive" }); }
  }, [toast, getLatestRaceSessionKey]);

  useEffect(() => {
    let c = false;
    (async () => { setLoading(true); await fetchDrivers(); if (!c) { await fetchTabData("standings"); setInitialLoaded(true); setLoading(false); } })();
    return () => { c = true; };
  }, [fetchDrivers, fetchTabData]);

  useEffect(() => {
    if (!initialLoaded) return;
    let c = false;
    (async () => {
      const shouldFetch = activeTab === "standings" || activeTab === "schedule";
      if (!shouldFetch) {
        setLoading(false);
        return;
      }
      setLoading(true);
      await fetchTabData(activeTab);
      if (!c) setLoading(false);
    })();
    return () => { c = true; };
  }, [activeTab, initialLoaded, fetchTabData]);

  const isPast = (dateEnd: string) => new Date(dateEnd) < new Date();
  const maxPts = driverStandings.length && driverStandings[0].points_current > 0 ? driverStandings[0].points_current : 1;
  const maxTeamPts = teamStandings.length && teamStandings[0].points_current > 0 ? teamStandings[0].points_current : 1;

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: "standings", label: T("f1.standings"), icon: <Trophy className="h-3.5 w-3.5" /> },
    { id: "results", label: T("f1.results"), icon: <Award className="h-3.5 w-3.5" /> },
    { id: "telemetry", label: "Telemetry", icon: <Activity className="h-3.5 w-3.5" /> },
    { id: "schedule", label: T("f1.schedule"), icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "drivers", label: T("f1.drivers"), icon: <Users className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="px-3 py-4 space-y-4 max-w-2xl mx-auto">
      {/* ═══ HEADER ═══ */}
      <div className="relative overflow-hidden rounded-2xl p-4" style={{
        background: isDark
          ? "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)"
          : "linear-gradient(135deg, #e8102d 0%, #ff1801 40%, #ff6b35 100%)",
      }}>
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: "repeating-linear-gradient(90deg, transparent, transparent 20px, rgba(255,255,255,0.1) 20px, rgba(255,255,255,0.1) 21px)",
        }} />
        <div className="relative flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center p-1.5 border border-white/20">
            <img src={f1Logo} alt="F1" className="h-full w-full object-contain" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">FORMULA 1</h2>
            <p className="text-[10px] text-white/50 font-medium tracking-widest uppercase">
              {new Date().getFullYear()} Season • OpenF1
            </p>
          </div>
          <div className="ml-auto flex gap-1">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-6 w-1 rounded-full bg-white/20" style={{ height: `${12 + i * 6}px` }} />
            ))}
          </div>
        </div>
      </div>

      {/* ═══ TAB SELECTOR ═══ */}
      <div className={`flex gap-1 p-1 rounded-2xl backdrop-blur-md border ${
        isDark ? "bg-white/[0.03] border-white/[0.06]" : "bg-white/40 border-white/30"
      }`}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
              activeTab === tab.id
                ? "bg-[#e8102d] text-white shadow-lg shadow-red-500/25"
                : isDark ? "text-white/40 hover:text-white/70 hover:bg-white/[0.04]" : "text-gray-400 hover:text-gray-600 hover:bg-white/40"
            }`}>
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* ═══ CONTENT ═══ */}
      {loading && (activeTab === "standings" || activeTab === "schedule") ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="relative">
            <div className="h-14 w-14 rounded-2xl bg-[#e8102d]/10 flex items-center justify-center">
              <FancySpinner className="h-6 w-6 text-[#e8102d]" />
            </div>
            <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[#e8102d] animate-pulse" />
          </div>
          <p className={`text-xs font-medium ${isDark ? "text-white/30" : "text-gray-400"}`}>Đang tải dữ liệu...</p>
        </div>
      ) : (
        <>
          {/* ── STANDINGS ── */}
          {activeTab === "standings" && (
            <div className="space-y-3">
              <div className={`flex gap-1 p-1 rounded-xl ${isDark ? "bg-white/[0.03]" : "bg-gray-100/50"}`}>
                {(["drivers", "teams"] as const).map(v => (
                  <button key={v} onClick={() => setStandingsView(v)}
                    className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all ${
                      standingsView === v
                        ? "bg-[#e8102d] text-white shadow-sm"
                        : isDark ? "text-white/30 hover:text-white/50" : "text-gray-400"
                    }`}>
                    {v === "drivers" ? `🏎️ ${T("f1.drivers")}` : `🏢 ${T("f1.teams")}`}
                  </button>
                ))}
              </div>

              {standingsView === "drivers" ? (
                <div className="space-y-1">
                  {driverStandings.length === 0 ? (
                    <p className={`text-center py-12 text-sm ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu</p>
                  ) : driverStandings.map((s, idx) => {
                    const driver = driverMap[s.driver_number];
                    const teamColor = getTeamColor(driver?.team_name);
                    const barW = maxPts > 0 ? (s.points_current / maxPts) * 100 : 0;
                    const isTop3 = s.position_current <= 3;
                    return (
                      <div key={s.driver_number}
                        className={`group relative rounded-xl overflow-hidden transition-all duration-200 ${
                          isDark
                            ? "bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.05] hover:border-white/[0.12]"
                            : "bg-white/50 hover:bg-white/70 border border-white/30 hover:border-white/50 shadow-sm hover:shadow"
                        }`}>
                        {/* Team color accent */}
                        <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl" style={{ backgroundColor: teamColor }} />
                        
                        <div className="pl-4 pr-3 py-2.5 flex items-center gap-3">
                          {/* Position */}
                          <div className={`w-8 text-center ${isTop3 ? "" : ""}`}>
                            {isTop3 ? (
                              <div className={`h-8 w-8 rounded-lg flex items-center justify-center text-sm font-black ${
                                s.position_current === 1 ? "bg-yellow-400/20 text-yellow-400" :
                                s.position_current === 2 ? "bg-gray-300/20 text-gray-300" :
                                "bg-amber-600/20 text-amber-500"
                              }`}>
                                {s.position_current}
                              </div>
                            ) : (
                              <span className={`text-sm font-bold ${isDark ? "text-white/30" : "text-gray-400"}`}>
                                {s.position_current}
                              </span>
                            )}
                          </div>

                          {/* Avatar */}
                          {driver?.headshot_url ? (
                            <img src={driver.headshot_url} alt="" className="h-10 w-10 rounded-xl object-cover ring-2 ring-white/10" />
                          ) : (
                            <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-xs font-black ${isDark ? "bg-white/5 text-white/30" : "bg-gray-100 text-gray-400"}`}>
                              {s.driver_number}
                            </div>
                          )}

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className={`text-[13px] font-black truncate ${isDark ? "text-white/90" : "text-gray-900"}`}>
                                {driver?.broadcast_name || driver?.full_name || `#${s.driver_number}`}
                              </p>
                              {driver?.name_acronym && (
                                <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${isDark ? "bg-white/[0.06] text-white/30" : "bg-gray-100 text-gray-400"}`}>
                                  {driver.name_acronym}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <div className="h-2 w-2 rounded-full" style={{ backgroundColor: teamColor }} />
                              <span className={`text-[10px] ${isDark ? "text-white/25" : "text-gray-400"}`}>
                                {driver?.team_name || ""}
                              </span>
                            </div>
                            {/* Points bar */}
                            <div className={`mt-1.5 h-1 rounded-full overflow-hidden ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`}>
                              <div className="h-full rounded-full transition-all duration-700" style={{
                                width: `${Math.min(barW, 100)}%`,
                                backgroundColor: teamColor,
                                opacity: 0.7,
                              }} />
                            </div>
                          </div>

                          {/* Points */}
                          <div className="text-right pl-2">
                            <p className={`text-base font-black tabular-nums ${isDark ? "text-white" : "text-gray-900"}`}>
                              {s.points_current}
                            </p>
                            <p className={`text-[8px] uppercase tracking-[0.15em] font-bold ${isDark ? "text-white/20" : "text-gray-300"}`}>
                              PTS
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {teamStandings.length === 0 ? (
                    <p className={`text-center py-12 text-sm ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu</p>
                   ) : teamStandings.map((s) => {
                    const teamColor = getTeamColor(s.team_name);
                    const teamDrivers = drivers.filter(d => d.team_name === s.team_name);
                    const barW = maxTeamPts > 0 ? (s.points_current / maxTeamPts) * 100 : 0;
                    return (
                      <div key={s.team_name} onClick={() => setSelectedTeam(s.team_name)}
                        className={`relative rounded-xl overflow-hidden transition-all cursor-pointer ${
                          isDark ? "bg-white/[0.03] border border-white/[0.05] hover:border-white/[0.12]" : "bg-white/50 border border-white/30 shadow-sm hover:shadow-md"
                        }`}>
                        <div className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-xl" style={{ backgroundColor: teamColor }} />
                        
                        <div className="pl-5 pr-3 py-3">
                          <div className="flex items-center gap-3">
                            <span className={`text-lg font-black w-7 text-center ${
                              s.position_current === 1 ? "text-yellow-400" : s.position_current === 2 ? "text-gray-300" : s.position_current === 3 ? "text-amber-500" : isDark ? "text-white/25" : "text-gray-400"
                            }`}>
                              {s.position_current}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className={`text-sm font-black truncate ${isDark ? "text-white/90" : "text-gray-900"}`}>{s.team_name || "Unknown Team"}</p>
                                <ChevronDown className={`h-3 w-3 shrink-0 ${isDark ? "text-white/15" : "text-gray-300"}`} />
                              </div>
                              <div className={`mt-1 h-1.5 rounded-full overflow-hidden ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`}>
                                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(barW, 100)}%`, backgroundColor: teamColor, opacity: 0.6 }} />
                              </div>
                            </div>
                            <div className="text-right pl-2">
                              <p className={`text-lg font-black tabular-nums ${isDark ? "text-white" : "text-gray-900"}`}>{s.points_current}</p>
                              <p className={`text-[8px] uppercase tracking-[0.15em] ${isDark ? "text-white/20" : "text-gray-300"}`}>PTS</p>
                            </div>
                          </div>
                          {teamDrivers.length > 0 && (
                            <div className={`mt-2 pt-2 flex gap-3 ${isDark ? "border-t border-white/[0.05]" : "border-t border-gray-100/50"}`}>
                              {teamDrivers.slice(0, 2).map(d => (
                                <div key={d.driver_number} className="flex items-center gap-1.5">
                                  {d.headshot_url ? (
                                    <img src={d.headshot_url} alt="" className="h-5 w-5 rounded-md object-cover" />
                                  ) : (
                                    <div className={`h-5 w-5 rounded-md flex items-center justify-center text-[8px] font-bold ${isDark ? "bg-white/5 text-white/30" : "bg-gray-100 text-gray-500"}`}>{d.driver_number}</div>
                                  )}
                                  <span className={`text-[10px] font-semibold ${isDark ? "text-white/40" : "text-gray-500"}`}>{d.name_acronym}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ TEAM DETAIL DIALOG ═══ */}
          {selectedTeam && (() => {
            const teamColor = getTeamColor(selectedTeam);
            const info = getTeamInfo(selectedTeam);
            const teamDrivers = drivers.filter(d => d.team_name === selectedTeam);
            const standing = teamStandings.find(t => t.team_name === selectedTeam);
            const teamDriverStandings = driverStandings.filter(ds => {
              const d = driverMap[ds.driver_number];
              return d?.team_name === selectedTeam;
            });

            return (
              <Dialog open={!!selectedTeam} onOpenChange={() => setSelectedTeam(null)}>
                <DialogContent className="max-w-md p-0 overflow-hidden border-0 bg-transparent backdrop-blur-0 shadow-none">
                  <div className={`rounded-2xl overflow-hidden ${isDark ? "bg-[#0a0a14]" : "bg-white"} shadow-2xl`}>
                    {/* Hero banner with team color gradient */}
                    <div className="relative h-40 overflow-hidden" style={{
                      background: `linear-gradient(135deg, ${teamColor}dd 0%, ${teamColor}44 60%, ${isDark ? "#0a0a14" : "#ffffff"} 100%)`,
                    }}>
                      <div className="absolute inset-0 opacity-10" style={{
                        backgroundImage: "repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.05) 10px, rgba(255,255,255,0.05) 11px)",
                      }} />

                      {/* Car image */}
                      {info?.carImageUrl && (
                        <img src={info.carImageUrl} alt={info.carName}
                          className="absolute bottom-0 right-0 w-[75%] object-contain drop-shadow-2xl translate-x-4 translate-y-2"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      )}

                      {/* Team name overlay */}
                      <div className="absolute top-4 left-4 right-16">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">
                          {new Date().getFullYear()} SEASON
                        </p>
                        <h3 className="text-2xl font-black text-white leading-tight mt-1 drop-shadow-lg">
                          {selectedTeam}
                        </h3>
                        {info && (
                          <p className="text-sm font-bold text-white/70 mt-0.5">{info.carName}</p>
                        )}
                      </div>

                      {/* Position badge */}
                      {standing && (
                        <div className="absolute top-4 right-4 h-10 w-10 rounded-xl flex items-center justify-center text-lg font-black text-white bg-black/30 backdrop-blur-sm border border-white/20">
                          #{standing.position_current}
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-4">
                      {/* Points & Championships row */}
                      <div className="flex gap-2">
                        {standing && (
                          <div className={`flex-1 rounded-xl p-3 text-center ${isDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                            <p className={`text-2xl font-black tabular-nums ${isDark ? "text-white" : "text-gray-900"}`}>
                              {standing.points_current}
                            </p>
                            <p className={`text-[9px] uppercase tracking-[0.15em] font-bold mt-0.5 ${isDark ? "text-white/25" : "text-gray-400"}`}>
                              Điểm mùa giải
                            </p>
                          </div>
                        )}
                        {info && info.championships > 0 && (
                          <div className={`flex-1 rounded-xl p-3 text-center ${isDark ? "bg-yellow-400/[0.06]" : "bg-yellow-50"}`}>
                            <p className="text-2xl font-black text-yellow-400 tabular-nums flex items-center justify-center gap-1">
                              <Trophy className="h-4 w-4" /> {info.championships}
                            </p>
                            <p className={`text-[9px] uppercase tracking-[0.15em] font-bold mt-0.5 ${isDark ? "text-white/25" : "text-gray-400"}`}>
                              Vô địch
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Team Info grid */}
                      {info && (
                        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-white/[0.03] border border-white/[0.05]" : "bg-gray-50 border border-gray-100"}`}>
                          {[
                            { icon: <User className="h-3.5 w-3.5" />, label: T("f1.teamPrincipal"), value: info.principal },
                            { icon: <Building2 className="h-3.5 w-3.5" />, label: T("f1.base"), value: info.base },
                            { icon: <Wrench className="h-3.5 w-3.5" />, label: T("f1.engine"), value: info.powerUnit },
                            { icon: <Flag className="h-3.5 w-3.5" />, label: T("f1.firstSeason"), value: String(info.firstEntry) },
                          ].map((item, i) => (
                            <div key={i} className={`flex items-center gap-3 px-3.5 py-2.5 ${
                              i > 0 ? (isDark ? "border-t border-white/[0.04]" : "border-t border-gray-100") : ""
                            }`}>
                              <span className={isDark ? "text-white/20" : "text-gray-300"}>{item.icon}</span>
                              <span className={`text-[11px] w-24 shrink-0 ${isDark ? "text-white/30" : "text-gray-400"}`}>{item.label}</span>
                              <span className={`text-[12px] font-bold flex-1 text-right ${isDark ? "text-white/80" : "text-gray-800"}`}>{item.value}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Drivers */}
                      {teamDrivers.length > 0 && (
                        <div>
                          <p className={`text-[10px] uppercase tracking-[0.15em] font-bold mb-2 ${isDark ? "text-white/25" : "text-gray-400"}`}>
                            🏎️ Tay đua
                          </p>
                          <div className="space-y-1.5">
                            {teamDrivers.map(d => {
                              const ds = teamDriverStandings.find(s => s.driver_number === d.driver_number);
                              return (
                                <div key={d.driver_number}
                                  className={`flex items-center gap-3 p-2.5 rounded-xl ${isDark ? "bg-white/[0.03] border border-white/[0.05]" : "bg-gray-50 border border-gray-100"}`}>
                                  <div className="relative">
                                    {d.headshot_url ? (
                                      <img src={d.headshot_url} alt={d.full_name}
                                        className="h-12 w-12 rounded-xl object-cover ring-2 ring-white/20"
                                      />
                                    ) : (
                                      <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-lg font-black ${isDark ? "bg-white/5 text-white/20" : "bg-gray-100 text-gray-300"}`}>
                                        {d.driver_number}
                                      </div>
                                    )}
                                    <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-md flex items-center justify-center text-[8px] font-black text-white" style={{ backgroundColor: teamColor }}>
                                      {d.driver_number}
                                    </div>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-[13px] font-black truncate ${isDark ? "text-white/90" : "text-gray-900"}`}>
                                      {d.full_name}
                                    </p>
                                    <p className={`text-[10px] font-mono font-bold ${isDark ? "text-white/25" : "text-gray-400"}`}>
                                      {d.name_acronym}
                                    </p>
                                  </div>
                                  {ds && (
                                    <div className="text-right">
                                      <p className={`text-sm font-black tabular-nums ${isDark ? "text-white" : "text-gray-900"}`}>
                                        P{ds.position_current}
                                      </p>
                                      <p className={`text-[10px] font-bold tabular-nums ${isDark ? "text-white/30" : "text-gray-400"}`}>
                                        {ds.points_current} PTS
                                      </p>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            );
          })()}

          {/* ── SCHEDULE ── */}
          {activeTab === "schedule" && (
            <div className="space-y-3">
              {meetings.length === 0 ? (
                <p className={`text-center py-12 text-sm ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có lịch đua</p>
              ) : (() => {
                const upcoming = meetings.filter(m => !isPast(m.date_end));
                const past = meetings.filter(m => isPast(m.date_end)).reverse();
                return (
                  <>
                    {upcoming.length > 0 && (
                      <>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                          <p className={`text-xs font-bold tracking-wide uppercase ${isDark ? "text-green-400" : "text-green-600"}`}>
                            Sắp diễn ra ({upcoming.length})
                          </p>
                        </div>
                        {upcoming.slice(0, 6).map((m, i) => (
                          <MeetingCard key={m.meeting_key} meeting={m} isDark={isDark} isUpcoming isNext={i === 0} />
                        ))}
                      </>
                    )}
                    {past.length > 0 && (
                      <>
                        <div className="flex items-center gap-2 mt-4">
                          <Flag className={`h-3.5 w-3.5 ${isDark ? "text-white/20" : "text-gray-300"}`} />
                          <p className={`text-xs font-bold tracking-wide uppercase ${isDark ? "text-white/20" : "text-gray-400"}`}>
                            Đã hoàn thành ({past.length})
                          </p>
                        </div>
                        {past.slice(0, 5).map(m => (
                          <MeetingCard key={m.meeting_key} meeting={m} isDark={isDark} isUpcoming={false} isNext={false} />
                        ))}
                      </>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* ── RESULTS ── */}
          {activeTab === "results" && (
            <F1RaceResults isDark={isDark} />
          )}

          {/* ── TELEMETRY ── */}
          {activeTab === "telemetry" && (
            <F1TelemetryTab isDark={isDark} />
          )}

          {/* ── DRIVERS ── */}
          {activeTab === "drivers" && (
            <div className="space-y-2">
              {drivers.length === 0 ? (
                <p className={`text-center py-12 text-sm ${isDark ? "text-white/20" : "text-gray-400"}`}>Đang tải...</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {drivers.sort((a, b) => a.driver_number - b.driver_number).map(driver => {
                    const teamColor = getTeamColor(driver.team_name);
                    return (
                      <div key={driver.driver_number}
                        className={`group relative rounded-xl overflow-hidden transition-all ${
                          isDark ? "bg-white/[0.03] border border-white/[0.05] hover:border-white/[0.15]" : "bg-white/50 border border-white/30 hover:shadow-md"
                        }`}>
                        {/* Gradient top accent */}
                        <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${teamColor}, ${teamColor}80)` }} />
                        
                        <div className="p-3">
                          <div className="flex items-start gap-2.5">
                            <div className="relative">
                              {driver.headshot_url ? (
                                <img src={driver.headshot_url} alt={driver.full_name} className="h-14 w-14 rounded-xl object-cover ring-2 ring-white/10" />
                              ) : (
                                <div className={`h-14 w-14 rounded-xl flex items-center justify-center text-xl font-black ${isDark ? "bg-white/5 text-white/20" : "bg-gray-100 text-gray-300"}`}>
                                  {driver.driver_number}
                                </div>
                              )}
                              <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-md flex items-center justify-center text-[8px] font-black text-white" style={{ backgroundColor: teamColor }}>
                                {driver.driver_number}
                              </div>
                            </div>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <p className={`text-xs font-black truncate leading-tight ${isDark ? "text-white/90" : "text-gray-900"}`}>
                                {driver.full_name}
                              </p>
                              <p className={`text-[10px] font-mono font-bold mt-0.5 ${isDark ? "text-white/25" : "text-gray-400"}`}>
                                {driver.name_acronym}
                              </p>
                              <div className="flex items-center gap-1 mt-1">
                                <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: teamColor }} />
                                <span className={`text-[9px] truncate ${isDark ? "text-white/20" : "text-gray-400"}`}>
                                  {driver.team_name}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ════════════════════════════════════════════════════════════
   SESSION HELPERS
   ════════════════════════════════════════════════════════════ */

const SESSION_ORDER: Record<string, number> = {
  "Practice 1": 1, "Practice 2": 2, "Practice 3": 3,
  "Sprint Qualifying": 4, "Sprint Shootout": 4, "Sprint": 5, "Sprint Race": 5,
  "Qualifying": 6, "Race": 7,
};

const SESSION_META: Record<string, { label: string; emoji: string; color: string }> = {
  "Practice 1": { label: "FP1", emoji: "🔧", color: "#6B7280" },
  "Practice 2": { label: "FP2", emoji: "🔧", color: "#6B7280" },
  "Practice 3": { label: "FP3", emoji: "🔧", color: "#6B7280" },
  "Sprint Qualifying": { label: "Sprint Quali", emoji: "⚡", color: "#F59E0B" },
  "Sprint Shootout": { label: "Sprint Quali", emoji: "⚡", color: "#F59E0B" },
  "Sprint": { label: "Sprint Race", emoji: "🏎️", color: "#8B5CF6" },
  "Sprint Race": { label: "Sprint Race", emoji: "🏎️", color: "#8B5CF6" },
  "Qualifying": { label: "Qualifying", emoji: "🔥", color: "#EF4444" },
  "Race": { label: "MAIN RACE", emoji: "🏆", color: "#E8102D" },
};

const getMeta = (name: string) => SESSION_META[name] || { label: name, emoji: "📋", color: "#6B7280" };

/* ════════════════════════════════════════════════════════════
   MEETING CARD
   ════════════════════════════════════════════════════════════ */

const MeetingCard = ({ meeting: m, isDark, isUpcoming, isNext }: {
  meeting: Meeting; isDark: boolean; isUpcoming: boolean; isNext: boolean;
}) => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [expanded, setExpanded] = useState(isNext); // auto-expand next race
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const now = new Date();
  const start = new Date(m.date_start);
  const end = new Date(m.date_end);
  const isLive = now >= start && now <= end;

  // Auto-load sessions for the next race
  useEffect(() => {
    if (isNext && !loaded) {
      (async () => {
        setLoadingSessions(true);
        try {
          const res = await f1Fetch(`${API}/sessions?meeting_key=${m.meeting_key}`);
          if (res.ok) {
            const data: Session[] = await res.json();
            setSessions(data.sort((a, b) => (SESSION_ORDER[a.session_name] ?? 99) - (SESSION_ORDER[b.session_name] ?? 99)));
          }
        } catch { /* ignore */ }
        setLoadingSessions(false);
        setLoaded(true);
      })();
    }
  }, [isNext, loaded, m.meeting_key]);

  const loadSessions = async () => {
    if (loaded) { setExpanded(!expanded); return; }
    setLoadingSessions(true);
    setExpanded(true);
    try {
      const res = await f1Fetch(`${API}/sessions?meeting_key=${m.meeting_key}`);
      if (res.ok) {
        const data: Session[] = await res.json();
        setSessions(data.sort((a, b) => (SESSION_ORDER[a.session_name] ?? 99) - (SESSION_ORDER[b.session_name] ?? 99)));
      }
    } catch { /* ignore */ }
    setLoadingSessions(false);
    setLoaded(true);
  };

  const fmt = (d: string) => new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  const fmtTime = (d: string) => new Date(d).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const fmtDay = (d: string) => new Date(d).toLocaleDateString("vi-VN", { weekday: "short" });

  const daysUntil = () => {
    const diff = Math.ceil((start.getTime() - now.getTime()) / 86400000);
    return diff > 0 ? diff : null;
  };

  const isSessionLive = (s: Session) => now >= new Date(s.date_start) && now <= new Date(s.date_end);
  const isSessionPast = (s: Session) => new Date(s.date_end) < now;

  return (
    <div className={`rounded-2xl overflow-hidden transition-all ${
      isDark
        ? `bg-white/[0.03] border ${isNext ? "border-[#e8102d]/30" : "border-white/[0.05]"} hover:border-white/[0.12]`
        : `bg-white/50 border ${isNext ? "border-red-200" : "border-white/30"} shadow-sm hover:shadow`
    } ${!isUpcoming ? "opacity-50" : ""}`}>
      
      {/* Circuit banner for upcoming */}
      {isUpcoming && (
        <div className="relative h-24 overflow-hidden" style={{
          background: isDark
            ? "linear-gradient(135deg, #0f0f1a 0%, #1a1a30 100%)"
            : "linear-gradient(135deg, #fef2f2 0%, #fff7ed 100%)",
        }}>
          {m.circuit_image && (
            <img src={m.circuit_image} alt="" className="absolute inset-0 w-full h-full object-contain opacity-20 scale-90" />
          )}
          
          {/* Country flag + name overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-3 flex items-end gap-2">
            {m.country_flag && (
              <img src={m.country_flag} alt="" className="h-6 w-9 rounded object-cover shadow-lg ring-1 ring-white/20" />
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-base font-black truncate leading-tight ${isDark ? "text-white" : "text-gray-900"}`}>
                {m.meeting_name}
              </p>
            </div>
          </div>

          {/* Badges */}
          <div className="absolute top-2 right-2 flex gap-1.5">
            {isLive && (
              <span className="text-[9px] px-2.5 py-1 rounded-lg font-black bg-[#e8102d] text-white flex items-center gap-1 shadow-lg shadow-red-500/30">
                <Zap className="h-2.5 w-2.5" /> LIVE
              </span>
            )}
            {!isLive && daysUntil() && (
              <span className={`text-[9px] px-2.5 py-1 rounded-lg font-bold backdrop-blur-sm ${
                isDark ? "bg-white/10 text-white/70" : "bg-black/5 text-gray-600"
              }`}>
                {daysUntil()} ngày nữa
              </span>
            )}
            {isNext && !isLive && (
              <span className={`text-[9px] px-2.5 py-1 rounded-lg font-bold ${
                isDark ? "bg-[#e8102d]/20 text-[#e8102d]" : "bg-red-100 text-red-600"
              }`}>
                TIẾP THEO
              </span>
            )}
          </div>
        </div>
      )}

      <div className="p-3 space-y-2">
        {/* Location & date for upcoming, or full info for past */}
        {!isUpcoming && (
          <div className="flex items-center gap-2">
            {m.country_flag && <img src={m.country_flag} alt="" className="h-4 w-6 rounded-sm object-cover" />}
            <p className={`text-sm font-bold truncate ${isDark ? "text-white/60" : "text-gray-700"}`}>{m.meeting_name}</p>
          </div>
        )}
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <MapPin className={`h-3 w-3 ${isDark ? "text-white/15" : "text-gray-300"}`} />
            <span className={`text-[10px] ${isDark ? "text-white/30" : "text-gray-400"}`}>
              {m.location}, {m.country_name}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className={`h-3 w-3 ${isDark ? "text-white/15" : "text-gray-300"}`} />
            <span className={`text-[10px] ${isDark ? "text-white/30" : "text-gray-400"}`}>
              {fmt(m.date_start)} – {fmt(m.date_end)}
            </span>
          </div>
        </div>

        {/* Session toggle */}
        <button onClick={loadSessions}
          className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] font-bold transition-all ${
            isDark ? "bg-white/[0.03] hover:bg-white/[0.06] text-white/30 hover:text-white/50" : "bg-gray-50/80 hover:bg-gray-100 text-gray-400 hover:text-gray-600"
          }`}>
          {loadingSessions ? <FancySpinner className="h-3 w-3" /> : (
            <>
              <Timer className="h-3 w-3" />
              {expanded ? t("f1.hideSchedule", useLanguage().language) : t("f1.showSchedule", useLanguage().language)}
              <ChevronDown className={`h-3 w-3 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
            </>
          )}
        </button>

        {/* Sessions grid */}
        {expanded && sessions.length > 0 && (
          <div className={`pt-2 space-y-1 ${isDark ? "border-t border-white/[0.04]" : "border-t border-gray-100/50"}`}>
            {sessions.map((s) => {
              const meta = getMeta(s.session_name);
              const live = isSessionLive(s);
              const past = isSessionPast(s);
              const isRace = s.session_name === "Race";
              return (
                <div key={s.session_key}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all ${
                    live
                      ? "bg-[#e8102d]/10 border border-[#e8102d]/30 shadow-sm shadow-red-500/10"
                      : isRace
                        ? isDark ? "bg-white/[0.04] border border-white/[0.08]" : "bg-red-50/50 border border-red-100/50"
                        : past
                          ? isDark ? "bg-white/[0.01] opacity-40" : "bg-gray-50/30 opacity-40"
                          : isDark ? "bg-white/[0.02]" : "bg-gray-50/50"
                  }`}>
                  {/* Icon */}
                  <span className="text-base w-6 text-center">{meta.emoji}</span>
                  
                  {/* Label */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[11px] font-bold ${
                        live ? "text-[#e8102d]" : isRace ? (isDark ? "text-white/80" : "text-red-700") : isDark ? "text-white/50" : "text-gray-600"
                      }`}>
                        {meta.label}
                      </span>
                      {live && (
                        <span className="text-[8px] px-1.5 py-0.5 rounded-md bg-[#e8102d] text-white font-black animate-pulse">
                          LIVE
                        </span>
                      )}
                      {past && !live && (
                        <span className={`text-[8px] px-1.5 py-0.5 rounded-md font-bold ${isDark ? "bg-white/[0.04] text-white/15" : "bg-gray-100 text-gray-300"}`}>
                          XONG
                        </span>
                      )}
                    </div>
                    <span className={`text-[9px] ${isDark ? "text-white/15" : "text-gray-300"}`}>
                      {fmtDay(s.date_start)}
                    </span>
                  </div>
                  
                  {/* Time */}
                  <div className="text-right">
                    <span className={`text-[11px] font-mono font-bold ${
                      live ? "text-[#e8102d]" : isDark ? "text-white/30" : "text-gray-400"
                    }`}>
                      {fmtTime(s.date_start)}
                    </span>
                    <p className={`text-[9px] ${isDark ? "text-white/10" : "text-gray-300"}`}>
                      {fmt(s.date_start)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {expanded && sessions.length === 0 && !loadingSessions && (
          <p className={`text-center text-[10px] py-3 ${isDark ? "text-white/15" : "text-gray-300"}`}>
            Chưa có thông tin phiên đua
          </p>
        )}
      </div>
    </div>
  );
};

export default SpaceF1Tab;
