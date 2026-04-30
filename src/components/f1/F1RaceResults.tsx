import { useEffect, useMemo, useState } from "react";
import { Timer, Zap, Trophy } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
type PodiumItem = {
  position: 1 | 2 | 3;
  driverName: string;
  constructorName: string;
  displayTime?: string;
  status?: string;
};

type RoundResults = {
  round: number;
  raceName: string;
  circuitName?: string;
  country?: string;
  date?: string;
  qualifying?: PodiumItem[];
  sprint?: PodiumItem[];
  race?: PodiumItem[];
};

type ErgastRace = {
  round: string;
  raceName: string;
  date?: string;
  time?: string;
  Circuit?: { circuitName?: string; Location?: { country?: string } };
  Results?: any[];
  QualifyingResults?: any[];
  SprintResults?: any[];
};

type ErgastResponse = {
  MRData?: {
    RaceTable?: {
      season?: string;
      Races?: ErgastRace[];
    };
  };
};

const ERGAST = "https://ergast.com/api";

const fetchErgast = async (path: string): Promise<ErgastResponse> => {
  const res = await fetch(`${ERGAST}${path}`);
  if (!res.ok) throw new Error(`Ergast error ${res.status}`);
  return res.json();
};

const toDriverName = (d: any) => {
  const given = d?.Driver?.givenName ?? "";
  const family = d?.Driver?.familyName ?? "";
  return `${given} ${family}`.trim() || d?.Driver?.code || "Unknown";
};

const toConstructorName = (d: any) => d?.Constructor?.name ?? "";

const mapResultsPodium = (arr: any[] | undefined): PodiumItem[] | undefined => {
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  const top = arr.slice(0, 3);
  const mapped = top
    .map((r, idx) => ({
      position: (idx + 1) as 1 | 2 | 3,
      driverName: toDriverName(r),
      constructorName: toConstructorName(r),
      displayTime: r?.Time?.time ?? r?.time ?? undefined,
      status: r?.status ?? undefined,
    }))
    .filter((x) => x.driverName);

  return mapped.length ? mapped : undefined;
};

const mapQualifyingPodium = (arr: any[] | undefined): PodiumItem[] | undefined => {
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  const top = arr.slice(0, 3);
  const mapped = top
    .map((r, idx) => ({
      position: (idx + 1) as 1 | 2 | 3,
      driverName: toDriverName(r),
      constructorName: toConstructorName(r),
      displayTime: r?.Q3 ?? r?.Q2 ?? r?.Q1 ?? undefined,
    }))
    .filter((x) => x.driverName);

  return mapped.length ? mapped : undefined;
};

const SessionCard = ({
  title,
  icon,
  podium,
}: {
  title: string;
  icon: React.ReactNode;
  podium?: PodiumItem[];
}) => {
  return (
    <div className="rounded-xl border border-border bg-background/30 p-3">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <p className="text-xs font-bold tracking-wide text-foreground">{title}</p>
      </div>

      {!podium?.length ? (
        <p className="mt-2 text-xs text-muted-foreground">Chưa có dữ liệu</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {podium.map((p) => (
            <div key={`${title}-${p.position}-${p.driverName}`} className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-lg bg-muted text-muted-foreground flex items-center justify-center text-[11px] font-black tabular-nums">
                {p.position}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate">{p.driverName}</p>
                <p className="text-[11px] text-muted-foreground truncate">{p.constructorName}</p>
              </div>
              {(p.displayTime || p.status) && (
                <p className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                  {p.displayTime ?? p.status}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const F1RaceResults = ({ isDark }: { isDark: boolean }) => {
  const year = useMemo(() => new Date().getFullYear(), []);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<RoundResults[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [schedule, raceResults, qualiResults, sprintResults] = await Promise.all([
          fetchErgast(`/f1/${year}.json`),
          fetchErgast(`/f1/${year}/results.json?limit=1000`),
          fetchErgast(`/f1/${year}/qualifying.json?limit=1000`),
          fetchErgast(`/f1/${year}/sprint.json?limit=1000`),
        ]);

        const scheduleRaces = schedule?.MRData?.RaceTable?.Races ?? [];
        const baseByRound = new Map<number, RoundResults>();

        scheduleRaces.forEach((r) => {
          const round = Number(r.round);
          if (!Number.isFinite(round)) return;
          baseByRound.set(round, {
            round,
            raceName: r.raceName,
            circuitName: r.Circuit?.circuitName,
            country: r.Circuit?.Location?.country,
            date: r.date,
          });
        });

        const apply = (
          resp: ErgastResponse,
          key: "race" | "sprint" | "qualifying",
          extractor: (race: ErgastRace) => PodiumItem[] | undefined,
        ) => {
          const races = resp?.MRData?.RaceTable?.Races ?? [];
          races.forEach((r) => {
            const round = Number(r.round);
            if (!Number.isFinite(round)) return;
            const base = baseByRound.get(round) ?? {
              round,
              raceName: r.raceName,
              circuitName: r.Circuit?.circuitName,
              country: r.Circuit?.Location?.country,
              date: r.date,
            };

            const podium = extractor(r);
            if (!podium?.length) return;

            baseByRound.set(round, {
              ...base,
              [key]: podium,
            });
          });
        };

        apply(raceResults, "race", (r) => mapResultsPodium(r.Results));
        apply(sprintResults, "sprint", (r) => mapResultsPodium(r.SprintResults));
        apply(qualiResults, "qualifying", (r) => mapQualifyingPodium(r.QualifyingResults));

        const merged = Array.from(baseByRound.values())
          .filter((r) => r.race?.length || r.sprint?.length || r.qualifying?.length)
          .sort((a, b) => b.round - a.round);

        if (!cancelled) setItems(merged);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [year]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-background/30 p-6 flex items-center justify-center gap-2">
        <FancySpinner className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">Đang tải kết quả...</span>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-border bg-background/30 p-6 text-center">
        <p className="text-sm font-semibold text-foreground">Chưa có kết quả để hiển thị</p>
        <p className="mt-1 text-xs text-muted-foreground">(Race/Sprint/Qualifying sẽ xuất hiện khi đã có dữ liệu.)</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
          <Trophy className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-black text-foreground truncate">Kết quả đua (podium)</p>
          <p className="text-[11px] text-muted-foreground">{year} • Race / Sprint / Qualifying</p>
        </div>
      </div>

      {items.map((r) => (
        <div key={r.round} className="rounded-2xl border border-border bg-background/20 p-3">
          <div className="flex items-start gap-2">
            <div className="h-8 w-8 rounded-xl bg-muted text-muted-foreground flex items-center justify-center text-xs font-black tabular-nums">
              {r.round}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-foreground truncate">{r.raceName}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {r.circuitName}
                {r.country ? ` • ${r.country}` : ""}
                {r.date ? ` • ${r.date}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
            <SessionCard title="Qualifying" icon={<Timer className="h-4 w-4" />} podium={r.qualifying} />
            <SessionCard title="Sprint" icon={<Zap className="h-4 w-4" />} podium={r.sprint} />
            <SessionCard title="Race" icon={<Trophy className="h-4 w-4" />} podium={r.race} />
          </div>
        </div>
      ))}
    </div>
  );
};

export default F1RaceResults;
