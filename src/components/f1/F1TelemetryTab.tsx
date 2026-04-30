import { f1Fetch } from "@/lib/openf1RateLimiter";
import { useState, useEffect, useCallback, useMemo } from "react";
import { Activity, Gauge, Timer, Fuel, AlertTriangle, Flag, ChevronDown, User, Users, Radio, Disc, TrendingUp, Zap, Search } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

import { FancySpinner } from "@/components/FancySpinner";
const API = "https://api.openf1.org/v1";

// ── Types ──
interface Meeting {
  meeting_key: number; meeting_name: string; circuit_short_name: string;
  country_name: string; date_start: string; year: number;
}
interface Session {
  session_key: number; session_name: string; session_type: string;
  meeting_key: number; date_start: string; date_end: string;
}
interface Driver {
  driver_number: number; broadcast_name: string; full_name: string;
  name_acronym: string; team_name: string; team_colour: string;
  headshot_url: string;
}
interface Position {
  driver_number: number; position: number; date: string;
}
interface LapData {
  driver_number: number; lap_number: number; lap_duration: number | null;
  duration_sector_1: number | null; duration_sector_2: number | null;
  duration_sector_3: number | null; is_pit_out_lap: boolean;
  st_speed: number | null;
}
interface PitStop {
  driver_number: number; lap_number: number; pit_duration: number | null;
  date: string;
}
interface Stint {
  driver_number: number; stint_number: number; lap_start: number;
  lap_end: number; compound: string; tyre_age_at_start: number;
}
interface RaceControl {
  driver_number: number | null; category: string; flag: string | null;
  message: string; date: string; lap_number: number | null;
}
interface CarData {
  driver_number: number; speed: number; rpm: number; n_gear: number;
  throttle: number; brake: number; drs: number; date: string;
}
interface Interval {
  driver_number: number; gap_to_leader: number | null; interval: number | null;
  date: string;
}

const TEAM_COLORS: Record<string, string> = {
  "Red Bull Racing": "#3671C6", "McLaren": "#FF8000", "Ferrari": "#E8002D",
  "Mercedes": "#27F4D2", "Aston Martin": "#229971", "Alpine": "#FF87BC",
  "Williams": "#64C4FF", "RB": "#6692FF", "Kick Sauber": "#52E252",
  "Haas F1 Team": "#B6BABD", "Sauber": "#52E252",
  "Visa Cash App RB F1 Team": "#6692FF", "Cadillac": "#C0C0C0",
};

const getTeamColor = (name: string | null | undefined): string => {
  if (!name) return "#666";
  if (TEAM_COLORS[name]) return TEAM_COLORS[name];
  const key = Object.keys(TEAM_COLORS).find(k => name.toLowerCase().includes(k.toLowerCase()));
  return key ? TEAM_COLORS[key] : "#666";
};

const COMPOUND_COLORS: Record<string, string> = {
  SOFT: "#FF3333", MEDIUM: "#FFC300", HARD: "#EEEEEE",
  INTERMEDIATE: "#39B54A", WET: "#0070C0",
};

const formatDuration = (sec: number | null): string => {
  if (sec === null || sec === undefined) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(3).padStart(6, "0")}` : s.toFixed(3);
};

type SubTab = "overview" | "laps" | "pitstops" | "positions" | "penalties" | "stints" | "cardata";

const F1TelemetryTab = ({ isDark }: { isDark: boolean }) => {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driverMap, setDriverMap] = useState<Record<number, Driver>>({});

  const [selectedMeeting, setSelectedMeeting] = useState<number | null>(null);
  const [selectedSession, setSelectedSession] = useState<number | null>(null);
  const [selectedDriver, setSelectedDriver] = useState<number | null>(null);

  const [positions, setPositions] = useState<Position[]>([]);
  const [laps, setLaps] = useState<LapData[]>([]);
  const [pitStops, setPitStops] = useState<PitStop[]>([]);
  const [stints, setStints] = useState<Stint[]>([]);
  const [raceControl, setRaceControl] = useState<RaceControl[]>([]);
  const [carData, setCarData] = useState<CarData[]>([]);
  const [intervals, setIntervals] = useState<Interval[]>([]);

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [subTab, setSubTab] = useState<SubTab>("overview");
  const [showMeetingPicker, setShowMeetingPicker] = useState(false);
  const [showSessionPicker, setShowSessionPicker] = useState(false);
  const [showDriverPicker, setShowDriverPicker] = useState(false);

  // Load meetings
  useEffect(() => {
    let c = false;
    (async () => {
      try {
        const yr = new Date().getFullYear();
        let res = await f1Fetch(`${API}/meetings?year=${yr}`);
        let data: Meeting[] = res.ok ? await res.json() : [];
        if (!data.length) {
          res = await f1Fetch(`${API}/meetings?year=2025`);
          data = res.ok ? await res.json() : [];
        }
        if (!c) {
          setMeetings(data);
          if (data.length) {
            // Pick latest meeting with past date or last one
            const now = new Date();
            const past = data.filter(m => new Date(m.date_start) <= now);
            const pick = past.length ? past[past.length - 1] : data[data.length - 1];
            setSelectedMeeting(pick.meeting_key);
          }
        }
      } catch { /* ignore */ }
      if (!c) setLoading(false);
    })();
    return () => { c = true; };
  }, []);

  // Load sessions for selected meeting
  useEffect(() => {
    if (!selectedMeeting) return;
    let c = false;
    (async () => {
      try {
        const res = await f1Fetch(`${API}/sessions?meeting_key=${selectedMeeting}`);
        const data: Session[] = res.ok ? await res.json() : [];
        if (!c) {
          setSessions(data);
          // Auto-select Race, or last session
          const race = data.find(s => s.session_type === "Race");
          setSelectedSession(race ? race.session_key : data.length ? data[data.length - 1].session_key : null);
        }
      } catch { /* ignore */ }
    })();
    return () => { c = true; };
  }, [selectedMeeting]);

  // Load drivers for selected session
  useEffect(() => {
    if (!selectedSession) return;
    let c = false;
    (async () => {
      try {
        const res = await f1Fetch(`${API}/drivers?session_key=${selectedSession}`);
        const data: Driver[] = res.ok ? await res.json() : [];
        if (!c) {
          const map: Record<number, Driver> = {};
          data.forEach(d => { map[d.driver_number] = d; });
          setDrivers(Object.values(map));
          setDriverMap(map);
        }
      } catch { /* ignore */ }
    })();
    return () => { c = true; };
  }, [selectedSession]);

  // Load telemetry data for selected session
  useEffect(() => {
    if (!selectedSession) return;
    let c = false;
    (async () => {
      setDataLoading(true);
      try {
        const driverParam = selectedDriver ? `&driver_number=${selectedDriver}` : "";
        const [posRes, lapRes, pitRes, stintRes, rcRes, intRes] = await Promise.all([
          f1Fetch(`${API}/position?session_key=${selectedSession}${driverParam}`),
          f1Fetch(`${API}/laps?session_key=${selectedSession}${driverParam}`),
          f1Fetch(`${API}/pit?session_key=${selectedSession}${driverParam}`),
          f1Fetch(`${API}/stints?session_key=${selectedSession}${driverParam}`),
          f1Fetch(`${API}/race_control?session_key=${selectedSession}`),
          f1Fetch(`${API}/intervals?session_key=${selectedSession}${driverParam}`),
        ]);

        if (!c) {
          setPositions(posRes.ok ? await posRes.json() : []);
          setLaps(lapRes.ok ? await lapRes.json() : []);
          setPitStops(pitRes.ok ? await pitRes.json() : []);
          setStints(stintRes.ok ? await stintRes.json() : []);
          setRaceControl(rcRes.ok ? await rcRes.json() : []);
          setIntervals(intRes.ok ? await intRes.json() : []);
        }
      } catch { /* ignore */ }
      if (!c) setDataLoading(false);
    })();
    return () => { c = true; };
  }, [selectedSession, selectedDriver]);

  // Load car data separately (heavy, only when on cardata tab)
  useEffect(() => {
    if (subTab !== "cardata" || !selectedSession || !selectedDriver) {
      setCarData([]);
      return;
    }
    let c = false;
    (async () => {
      setDataLoading(true);
      try {
        // Only fetch latest 200 entries for performance
        const res = await f1Fetch(`${API}/car_data?session_key=${selectedSession}&driver_number=${selectedDriver}`);
        const data: CarData[] = res.ok ? await res.json() : [];
        if (!c) setCarData(data.slice(-200));
      } catch { /* ignore */ }
      if (!c) setDataLoading(false);
    })();
    return () => { c = true; };
  }, [subTab, selectedSession, selectedDriver]);

  const selectedMeetingObj = meetings.find(m => m.meeting_key === selectedMeeting);
  const selectedSessionObj = sessions.find(s => s.session_key === selectedSession);

  // Latest positions (grid snapshot)
  const latestPositions = useMemo(() => {
    const map = new Map<number, Position>();
    positions.forEach(p => {
      const existing = map.get(p.driver_number);
      if (!existing || new Date(p.date) > new Date(existing.date)) {
        map.set(p.driver_number, p);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.position - b.position);
  }, [positions]);

  // Latest intervals
  const latestIntervals = useMemo(() => {
    const map = new Map<number, Interval>();
    intervals.forEach(i => {
      const existing = map.get(i.driver_number);
      if (!existing || new Date(i.date) > new Date(existing.date)) {
        map.set(i.driver_number, i);
      }
    });
    return map;
  }, [intervals]);

  // Best laps per driver
  const bestLaps = useMemo(() => {
    const map = new Map<number, LapData>();
    laps.forEach(l => {
      if (l.lap_duration === null) return;
      const existing = map.get(l.driver_number);
      if (!existing || (existing.lap_duration !== null && l.lap_duration < existing.lap_duration)) {
        map.set(l.driver_number, l);
      }
    });
    return map;
  }, [laps]);

  const driverName = (num: number) => driverMap[num]?.broadcast_name || driverMap[num]?.name_acronym || `#${num}`;
  const driverAcronym = (num: number) => driverMap[num]?.name_acronym || `${num}`;

  const subTabs: { id: SubTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Tổng quan", icon: <Activity className="h-3 w-3" /> },
    { id: "positions", label: "Vị trí", icon: <TrendingUp className="h-3 w-3" /> },
    { id: "laps", label: "Lap Times", icon: <Timer className="h-3 w-3" /> },
    { id: "pitstops", label: "Pit Stops", icon: <Disc className="h-3 w-3" /> },
    { id: "stints", label: "Lốp", icon: <Zap className="h-3 w-3" /> },
    { id: "penalties", label: "Sự cố", icon: <AlertTriangle className="h-3 w-3" /> },
    { id: "cardata", label: "Car Data", icon: <Gauge className="h-3 w-3" /> },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2">
        <FancySpinner className="h-5 w-5 text-[#e8102d]" />
        <span className={`text-xs ${isDark ? "text-white/30" : "text-gray-400"}`}>Đang tải...</span>
      </div>
    );
  }

  const cardCls = `rounded-xl border ${isDark ? "bg-white/[0.03] border-white/[0.06]" : "bg-white/50 border-white/30 shadow-sm"}`;
  const headCls = `text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-white/30" : "text-gray-400"}`;
  const cellCls = `text-[12px] font-medium ${isDark ? "text-white/70" : "text-gray-700"}`;

  return (
    <div className="space-y-3">
      {/* ══ Selectors ══ */}
      <div className="flex flex-wrap gap-2">
        {/* Meeting picker */}
        <div className="relative flex-1 min-w-[140px]">
          <button onClick={() => setShowMeetingPicker(!showMeetingPicker)}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-bold transition-all ${cardCls}`}>
            <Flag className="h-3.5 w-3.5 text-[#e8102d] shrink-0" />
            <span className={`truncate ${isDark ? "text-white/80" : "text-gray-800"}`}>
              {selectedMeetingObj?.circuit_short_name || "Chọn chặng"}
            </span>
            <ChevronDown className={`h-3 w-3 ml-auto shrink-0 ${isDark ? "text-white/20" : "text-gray-300"}`} />
          </button>
          {showMeetingPicker && (
            <div className={`absolute z-50 top-full mt-1 left-0 right-0 max-h-60 overflow-y-auto rounded-xl border shadow-xl ${isDark ? "bg-gray-900 border-white/10" : "bg-white border-gray-200"}`}>
              {meetings.map(m => (
                <button key={m.meeting_key} onClick={() => { setSelectedMeeting(m.meeting_key); setShowMeetingPicker(false); setSelectedDriver(null); }}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                    m.meeting_key === selectedMeeting
                      ? "bg-[#e8102d]/10 text-[#e8102d] font-bold"
                      : isDark ? "text-white/60 hover:bg-white/[0.05]" : "text-gray-600 hover:bg-gray-50"
                  }`}>
                  <span className="font-semibold">{m.circuit_short_name}</span>
                  <span className={`ml-1.5 ${isDark ? "text-white/20" : "text-gray-300"}`}>• {m.country_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Session picker */}
        <div className="relative min-w-[120px]">
          <button onClick={() => setShowSessionPicker(!showSessionPicker)}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold ${cardCls}`}>
            <Radio className="h-3.5 w-3.5 text-[#e8102d] shrink-0" />
            <span className={`truncate ${isDark ? "text-white/80" : "text-gray-800"}`}>
              {selectedSessionObj?.session_name || "Session"}
            </span>
            <ChevronDown className={`h-3 w-3 ml-auto shrink-0 ${isDark ? "text-white/20" : "text-gray-300"}`} />
          </button>
          {showSessionPicker && (
            <div className={`absolute z-50 top-full mt-1 left-0 right-0 rounded-xl border shadow-xl ${isDark ? "bg-gray-900 border-white/10" : "bg-white border-gray-200"}`}>
              {sessions.map(s => (
                <button key={s.session_key} onClick={() => { setSelectedSession(s.session_key); setShowSessionPicker(false); }}
                  className={`w-full text-left px-3 py-2 text-xs ${
                    s.session_key === selectedSession ? "bg-[#e8102d]/10 text-[#e8102d] font-bold" : isDark ? "text-white/60 hover:bg-white/[0.05]" : "text-gray-600 hover:bg-gray-50"
                  }`}>
                  {s.session_name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Driver filter */}
        <div className="relative min-w-[130px]">
          <button onClick={() => setShowDriverPicker(!showDriverPicker)}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold ${cardCls}`}>
            {selectedDriver ? <User className="h-3.5 w-3.5 text-[#e8102d] shrink-0" /> : <Users className="h-3.5 w-3.5 text-[#e8102d] shrink-0" />}
            <span className={`truncate ${isDark ? "text-white/80" : "text-gray-800"}`}>
              {selectedDriver ? driverAcronym(selectedDriver) : "Toàn grid"}
            </span>
            <ChevronDown className={`h-3 w-3 ml-auto shrink-0 ${isDark ? "text-white/20" : "text-gray-300"}`} />
          </button>
          {showDriverPicker && (
            <div className={`absolute z-50 top-full mt-1 left-0 right-0 max-h-60 overflow-y-auto rounded-xl border shadow-xl ${isDark ? "bg-gray-900 border-white/10" : "bg-white border-gray-200"}`}>
              <button onClick={() => { setSelectedDriver(null); setShowDriverPicker(false); }}
                className={`w-full text-left px-3 py-2 text-xs font-bold ${!selectedDriver ? "bg-[#e8102d]/10 text-[#e8102d]" : isDark ? "text-white/60 hover:bg-white/[0.05]" : "text-gray-600 hover:bg-gray-50"}`}>
                <Users className="h-3 w-3 inline mr-1.5" />Toàn grid
              </button>
              {drivers.map(d => (
                <button key={d.driver_number} onClick={() => { setSelectedDriver(d.driver_number); setShowDriverPicker(false); }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 ${
                    d.driver_number === selectedDriver ? "bg-[#e8102d]/10 text-[#e8102d] font-bold" : isDark ? "text-white/60 hover:bg-white/[0.05]" : "text-gray-600 hover:bg-gray-50"
                  }`}>
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: getTeamColor(d.team_name) }} />
                  <span className="font-mono font-bold text-[10px] w-6">{d.name_acronym}</span>
                  <span className="truncate">{d.broadcast_name || d.full_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ══ Sub-tabs ══ */}
      <ScrollArea className="w-full">
        <div className="flex gap-1 pb-1">
          {subTabs.map(t => (
            <button key={t.id} onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-1 px-3 py-2 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all ${
                subTab === t.id
                  ? "bg-[#e8102d] text-white shadow-sm"
                  : isDark ? "text-white/30 hover:text-white/50 hover:bg-white/[0.04]" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              }`}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>
      </ScrollArea>

      {/* ══ Data Loading ══ */}
      {dataLoading && (
        <div className="flex items-center justify-center py-8 gap-2">
          <FancySpinner className="h-4 w-4 text-[#e8102d]" />
          <span className={`text-xs ${isDark ? "text-white/30" : "text-gray-400"}`}>Đang tải dữ liệu telemetry...</span>
        </div>
      )}

      {!dataLoading && (
        <>
          {/* ── OVERVIEW ── */}
          {subTab === "overview" && (
            <div className="space-y-2">
              {latestPositions.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu vị trí</p>
              ) : (
                latestPositions.map(p => {
                  const d = driverMap[p.driver_number];
                  const tc = getTeamColor(d?.team_name);
                  const bl = bestLaps.get(p.driver_number);
                  const intv = latestIntervals.get(p.driver_number);
                  const driverStints = stints.filter(s => s.driver_number === p.driver_number);
                  const lastStint = driverStints.length ? driverStints[driverStints.length - 1] : null;
                  const pits = pitStops.filter(pt => pt.driver_number === p.driver_number);

                  return (
                    <div key={p.driver_number} className={`relative rounded-xl overflow-hidden ${cardCls}`}>
                      <div className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: tc }} />
                      <div className="pl-4 pr-3 py-2.5 flex items-center gap-2">
                        {/* Position */}
                        <div className={`w-7 text-center text-sm font-black ${
                          p.position <= 3
                            ? p.position === 1 ? "text-yellow-400" : p.position === 2 ? "text-gray-300" : "text-amber-500"
                            : isDark ? "text-white/25" : "text-gray-400"
                        }`}>
                          {p.position}
                        </div>

                        {/* Avatar */}
                        {d?.headshot_url ? (
                          <img src={d.headshot_url} alt="" className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/10" />
                        ) : (
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center text-[10px] font-black ${isDark ? "bg-white/5 text-white/30" : "bg-gray-100 text-gray-400"}`}>
                            {p.driver_number}
                          </div>
                        )}

                        {/* Name & info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className={`text-[12px] font-black truncate ${isDark ? "text-white/85" : "text-gray-900"}`}>
                              {d?.name_acronym || `#${p.driver_number}`}
                            </span>
                            {lastStint?.compound && (
                              <span className="h-3.5 w-3.5 rounded-full border border-white/20 shrink-0"
                                style={{ backgroundColor: COMPOUND_COLORS[lastStint.compound] || "#999" }}
                                title={lastStint.compound} />
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {bl?.lap_duration != null && (
                              <span className={`text-[9px] font-mono ${isDark ? "text-white/25" : "text-gray-400"}`}>
                                ⏱ {formatDuration(bl.lap_duration)}
                              </span>
                            )}
                            {pits.length > 0 && (
                              <span className={`text-[9px] ${isDark ? "text-white/25" : "text-gray-400"}`}>
                                🔧 {pits.length} stop{pits.length > 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Gap */}
                        <div className="text-right">
                          {intv && p.position > 1 && (
                            <>
                              <span className={`text-[11px] font-mono font-bold ${isDark ? "text-white/50" : "text-gray-600"}`}>
                                {intv.interval != null ? `+${typeof intv.interval === 'number' ? intv.interval.toFixed(3) : intv.interval}` : "—"}
                              </span>
                              <p className={`text-[8px] ${isDark ? "text-white/15" : "text-gray-300"}`}>GAP</p>
                            </>
                          )}
                          {p.position === 1 && (
                            <span className={`text-[10px] font-bold ${isDark ? "text-yellow-400/80" : "text-yellow-600"}`}>LEADER</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ── POSITIONS ── */}
          {subTab === "positions" && (
            <div className="space-y-2">
              {latestPositions.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu</p>
              ) : (
                <div className={cardCls}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-white/[0.06]" : "border-gray-100"}`}>
                          <th className={`px-3 py-2 ${headCls}`}>P</th>
                          <th className={`px-3 py-2 ${headCls}`}>Tay đua</th>
                          <th className={`px-3 py-2 ${headCls}`}>Gap</th>
                          <th className={`px-3 py-2 ${headCls}`}>Best Lap</th>
                          <th className={`px-3 py-2 ${headCls}`}>Pit</th>
                          <th className={`px-3 py-2 ${headCls}`}>Lốp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {latestPositions.map(p => {
                          const d = driverMap[p.driver_number];
                          const tc = getTeamColor(d?.team_name);
                          const bl = bestLaps.get(p.driver_number);
                          const intv = latestIntervals.get(p.driver_number);
                          const driverStintsList = stints.filter(s => s.driver_number === p.driver_number);
                          const lastStint = driverStintsList.length ? driverStintsList[driverStintsList.length - 1] : null;
                          const pits = pitStops.filter(pt => pt.driver_number === p.driver_number);

                          return (
                            <tr key={p.driver_number} className={`border-b last:border-0 ${isDark ? "border-white/[0.03]" : "border-gray-50"}`}>
                              <td className={`px-3 py-2 ${cellCls} font-black`}>{p.position}</td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: tc }} />
                                  <span className={`${cellCls} font-bold`}>{driverAcronym(p.driver_number)}</span>
                                </div>
                              </td>
                              <td className={`px-3 py-2 ${cellCls} font-mono`}>
                                {p.position === 1 ? "—" : intv?.interval != null ? `+${typeof intv.interval === 'number' ? intv.interval.toFixed(3) : intv.interval}` : "—"}
                              </td>
                              <td className={`px-3 py-2 ${cellCls} font-mono`}>{formatDuration(bl?.lap_duration ?? null)}</td>
                              <td className={`px-3 py-2 ${cellCls}`}>{pits.length}</td>
                              <td className="px-3 py-2">
                                {lastStint?.compound ? (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="h-3 w-3 rounded-full border border-white/20"
                                      style={{ backgroundColor: COMPOUND_COLORS[lastStint.compound] || "#999" }} />
                                    <span className={`text-[10px] font-bold ${isDark ? "text-white/40" : "text-gray-500"}`}>{lastStint.compound[0]}</span>
                                  </span>
                                ) : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── LAPS ── */}
          {subTab === "laps" && (
            <div className="space-y-2">
              {laps.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu lap</p>
              ) : (
                <div className={cardCls}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-white/[0.06]" : "border-gray-100"}`}>
                          {!selectedDriver && <th className={`px-3 py-2 ${headCls}`}>Tay đua</th>}
                          <th className={`px-3 py-2 ${headCls}`}>Lap</th>
                          <th className={`px-3 py-2 ${headCls}`}>Time</th>
                          <th className={`px-3 py-2 ${headCls}`}>S1</th>
                          <th className={`px-3 py-2 ${headCls}`}>S2</th>
                          <th className={`px-3 py-2 ${headCls}`}>S3</th>
                          <th className={`px-3 py-2 ${headCls}`}>ST</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedDriver ? laps : laps.slice(-100)).map((l, i) => (
                          <tr key={`${l.driver_number}-${l.lap_number}-${i}`} className={`border-b last:border-0 ${isDark ? "border-white/[0.03]" : "border-gray-50"} ${l.is_pit_out_lap ? (isDark ? "bg-yellow-400/[0.03]" : "bg-yellow-50/50") : ""}`}>
                            {!selectedDriver && (
                              <td className="px-3 py-1.5">
                                <div className="flex items-center gap-1">
                                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: getTeamColor(driverMap[l.driver_number]?.team_name) }} />
                                  <span className={`text-[10px] font-bold ${isDark ? "text-white/50" : "text-gray-600"}`}>{driverAcronym(l.driver_number)}</span>
                                </div>
                              </td>
                            )}
                            <td className={`px-3 py-1.5 ${cellCls} font-bold`}>{l.lap_number}</td>
                            <td className={`px-3 py-1.5 ${cellCls} font-mono font-bold`}>{formatDuration(l.lap_duration)}</td>
                            <td className={`px-3 py-1.5 ${cellCls} font-mono text-[10px]`}>{l.duration_sector_1 != null ? l.duration_sector_1.toFixed(3) : "—"}</td>
                            <td className={`px-3 py-1.5 ${cellCls} font-mono text-[10px]`}>{l.duration_sector_2 != null ? l.duration_sector_2.toFixed(3) : "—"}</td>
                            <td className={`px-3 py-1.5 ${cellCls} font-mono text-[10px]`}>{l.duration_sector_3 != null ? l.duration_sector_3.toFixed(3) : "—"}</td>
                            <td className={`px-3 py-1.5 ${cellCls} font-mono text-[10px]`}>{l.st_speed ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!selectedDriver && laps.length > 100 && (
                    <p className={`text-center py-2 text-[10px] ${isDark ? "text-white/20" : "text-gray-300"}`}>
                      Hiển thị 100 lap cuối • Chọn 1 tay đua để xem tất cả
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── PIT STOPS ── */}
          {subTab === "pitstops" && (
            <div className="space-y-2">
              {pitStops.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có pit stop</p>
              ) : (
                <div className={cardCls}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-b ${isDark ? "border-white/[0.06]" : "border-gray-100"}`}>
                          <th className={`px-3 py-2 ${headCls}`}>Tay đua</th>
                          <th className={`px-3 py-2 ${headCls}`}>Lap</th>
                          <th className={`px-3 py-2 ${headCls}`}>Thời gian</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pitStops.map((p, i) => (
                          <tr key={`pit-${i}`} className={`border-b last:border-0 ${isDark ? "border-white/[0.03]" : "border-gray-50"}`}>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5">
                                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: getTeamColor(driverMap[p.driver_number]?.team_name) }} />
                                <span className={`${cellCls} font-bold`}>{driverName(p.driver_number)}</span>
                              </div>
                            </td>
                            <td className={`px-3 py-2 ${cellCls} font-mono`}>{p.lap_number}</td>
                            <td className={`px-3 py-2 ${cellCls} font-mono font-bold`}>
                              {p.pit_duration != null ? `${p.pit_duration.toFixed(1)}s` : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STINTS (Tyres) ── */}
          {subTab === "stints" && (
            <div className="space-y-2">
              {stints.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu stint</p>
              ) : (
                (() => {
                  // Group by driver
                  const byDriver = new Map<number, Stint[]>();
                  stints.forEach(s => {
                    const arr = byDriver.get(s.driver_number) || [];
                    arr.push(s);
                    byDriver.set(s.driver_number, arr);
                  });

                  return Array.from(byDriver.entries()).map(([num, driverStints]) => {
                    const d = driverMap[num];
                    return (
                      <div key={num} className={cardCls}>
                        <div className="px-3 py-2 flex items-center gap-2 border-b" style={{ borderColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }}>
                          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getTeamColor(d?.team_name) }} />
                          <span className={`text-[12px] font-black ${isDark ? "text-white/80" : "text-gray-800"}`}>
                            {driverAcronym(num)} <span className={`font-normal ${isDark ? "text-white/25" : "text-gray-400"}`}>• {d?.team_name || ""}</span>
                          </span>
                        </div>
                        <div className="px-3 py-2 flex flex-wrap gap-1.5">
                          {driverStints.sort((a, b) => a.stint_number - b.stint_number).map(s => (
                            <div key={s.stint_number}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-gray-50 border-gray-100"}`}>
                              <span className="h-4 w-4 rounded-full border-2 border-white/30 shrink-0"
                                style={{ backgroundColor: COMPOUND_COLORS[s.compound] || "#999" }} />
                              <div>
                                <span className={`text-[10px] font-bold block ${isDark ? "text-white/60" : "text-gray-700"}`}>{s.compound}</span>
                                <span className={`text-[9px] ${isDark ? "text-white/20" : "text-gray-400"}`}>
                                  L{s.lap_start}–{s.lap_end} ({s.lap_end - s.lap_start + 1} laps)
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  });
                })()
              )}
            </div>
          )}

          {/* ── PENALTIES / RACE CONTROL ── */}
          {subTab === "penalties" && (
            <div className="space-y-1.5">
              {raceControl.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Không có sự cố / penalty</p>
              ) : (
                raceControl.map((rc, i) => {
                  const isFlag = rc.flag && rc.flag !== "CLEAR";
                  const isPenalty = rc.category === "Penalty" || rc.message.toLowerCase().includes("penalty");
                  const isDel = rc.message.toLowerCase().includes("deleted") || rc.message.toLowerCase().includes("track limits");
                  const flagColor = rc.flag === "YELLOW" || rc.flag === "DOUBLE YELLOW" ? "text-yellow-400"
                    : rc.flag === "RED" ? "text-red-500"
                    : rc.flag === "BLACK AND WHITE" ? (isDark ? "text-white/60" : "text-gray-600")
                    : "text-green-400";

                  return (
                    <div key={i} className={`${cardCls} px-3 py-2`}>
                      <div className="flex items-start gap-2">
                        <div className="mt-0.5">
                          {isFlag ? <Flag className={`h-3.5 w-3.5 ${flagColor}`} />
                            : isPenalty ? <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                            : <Activity className={`h-3.5 w-3.5 ${isDark ? "text-white/20" : "text-gray-300"}`} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {rc.lap_number && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isDark ? "bg-white/[0.06] text-white/30" : "bg-gray-100 text-gray-500"}`}>
                                Lap {rc.lap_number}
                              </span>
                            )}
                            {rc.driver_number && (
                              <span className={`text-[10px] font-bold ${isDark ? "text-white/60" : "text-gray-700"}`}>
                                {driverAcronym(rc.driver_number)}
                              </span>
                            )}
                            {rc.flag && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                rc.flag === "YELLOW" || rc.flag === "DOUBLE YELLOW" ? "bg-yellow-400/15 text-yellow-400"
                                : rc.flag === "RED" ? "bg-red-500/15 text-red-400"
                                : rc.flag === "GREEN" ? "bg-green-400/15 text-green-400"
                                : isDark ? "bg-white/[0.06] text-white/30" : "bg-gray-100 text-gray-500"
                              }`}>
                                🚩 {rc.flag}
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] mt-1 ${isDark ? "text-white/50" : "text-gray-600"}`}>{rc.message}</p>
                        </div>
                        <span className={`text-[9px] font-mono shrink-0 ${isDark ? "text-white/15" : "text-gray-300"}`}>
                          {new Date(rc.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ── CAR DATA ── */}
          {subTab === "cardata" && (
            <div className="space-y-2">
              {!selectedDriver ? (
                <div className={`${cardCls} p-4 text-center`}>
                  <Gauge className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-white/15" : "text-gray-300"}`} />
                  <p className={`text-xs font-bold ${isDark ? "text-white/40" : "text-gray-500"}`}>Chọn 1 tay đua để xem Car Data</p>
                  <p className={`text-[10px] mt-1 ${isDark ? "text-white/20" : "text-gray-400"}`}>Speed, RPM, Gear, Throttle, Brake, DRS</p>
                </div>
              ) : carData.length === 0 ? (
                <p className={`text-center py-8 text-xs ${isDark ? "text-white/20" : "text-gray-400"}`}>Chưa có dữ liệu car data</p>
              ) : (
                <div className={cardCls}>
                  {/* Summary cards */}
                  <div className="grid grid-cols-3 gap-2 p-3">
                    {(() => {
                      const maxSpeed = Math.max(...carData.map(c => c.speed));
                      const avgSpeed = Math.round(carData.reduce((s, c) => s + c.speed, 0) / carData.length);
                      const maxRPM = Math.max(...carData.map(c => c.rpm));
                      const brakePercent = Math.round((carData.filter(c => c.brake > 0).length / carData.length) * 100);
                      const drsCount = carData.filter(c => c.drs >= 10).length;
                      const avgGear = (carData.reduce((s, c) => s + c.n_gear, 0) / carData.length).toFixed(1);

                      const stats = [
                        { label: "Max Speed", value: `${maxSpeed}`, unit: "km/h", color: "#e8102d" },
                        { label: "Avg Speed", value: `${avgSpeed}`, unit: "km/h", color: "#FF8000" },
                        { label: "Max RPM", value: `${maxRPM}`, unit: "", color: "#3671C6" },
                        { label: "Brake %", value: `${brakePercent}`, unit: "%", color: "#FF3333" },
                        { label: "DRS Opens", value: `${drsCount}`, unit: "", color: "#39B54A" },
                        { label: "Avg Gear", value: avgGear, unit: "", color: "#FFC300" },
                      ];

                      return stats.map(s => (
                        <div key={s.label} className={`rounded-lg p-2.5 text-center ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                          <p className={`text-[9px] font-bold uppercase tracking-wider ${isDark ? "text-white/25" : "text-gray-400"}`}>{s.label}</p>
                          <p className="text-lg font-black" style={{ color: s.color }}>{s.value}<span className={`text-[9px] font-normal ml-0.5 ${isDark ? "text-white/20" : "text-gray-400"}`}>{s.unit}</span></p>
                        </div>
                      ));
                    })()}
                  </div>

                  {/* Recent telemetry rows */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className={`border-t border-b ${isDark ? "border-white/[0.06]" : "border-gray-100"}`}>
                          <th className={`px-2 py-1.5 ${headCls}`}>Speed</th>
                          <th className={`px-2 py-1.5 ${headCls}`}>RPM</th>
                          <th className={`px-2 py-1.5 ${headCls}`}>Gear</th>
                          <th className={`px-2 py-1.5 ${headCls}`}>Throttle</th>
                          <th className={`px-2 py-1.5 ${headCls}`}>Brake</th>
                          <th className={`px-2 py-1.5 ${headCls}`}>DRS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {carData.slice(-30).map((c, i) => (
                          <tr key={i} className={`border-b last:border-0 ${isDark ? "border-white/[0.02]" : "border-gray-50"}`}>
                            <td className={`px-2 py-1 ${cellCls} font-mono font-bold`}>{c.speed}</td>
                            <td className={`px-2 py-1 ${cellCls} font-mono`}>{c.rpm}</td>
                            <td className={`px-2 py-1 ${cellCls} font-mono`}>{c.n_gear}</td>
                            <td className="px-2 py-1">
                              <div className="flex items-center gap-1">
                                <div className={`h-1.5 rounded-full ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`} style={{ width: 40 }}>
                                  <div className="h-full rounded-full bg-green-400" style={{ width: `${c.throttle}%` }} />
                                </div>
                                <span className={`text-[9px] font-mono ${isDark ? "text-white/30" : "text-gray-400"}`}>{c.throttle}%</span>
                              </div>
                            </td>
                            <td className="px-2 py-1">
                              <div className="flex items-center gap-1">
                                <div className={`h-1.5 rounded-full ${isDark ? "bg-white/[0.04]" : "bg-gray-100"}`} style={{ width: 40 }}>
                                  <div className="h-full rounded-full bg-red-400" style={{ width: `${c.brake}%` }} />
                                </div>
                                <span className={`text-[9px] font-mono ${isDark ? "text-white/30" : "text-gray-400"}`}>{c.brake > 0 ? "ON" : ""}</span>
                              </div>
                            </td>
                            <td className={`px-2 py-1 ${cellCls}`}>
                              {c.drs >= 10 ? (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-green-400/15 text-green-400 font-bold">OPEN</span>
                              ) : (
                                <span className={`text-[9px] ${isDark ? "text-white/15" : "text-gray-300"}`}>—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className={`text-center py-2 text-[9px] ${isDark ? "text-white/15" : "text-gray-300"}`}>
                    Hiển thị 30 mẫu gần nhất / {carData.length} tổng
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default F1TelemetryTab;
