import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, Clock } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { FancySpinner } from "@/components/FancySpinner";
interface Row {
  user_id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  collected: number;
  total: number;
  completed: boolean;
  last_claim_at: string | null;
}

interface Props {
  campaignId: string;
  totalStamps: number;
}

export default function StampLeaderboard({ campaignId, totalStamps }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "completed" | "in_progress">("all");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: claims }, { data: completions }] = await Promise.all([
      supabase
        .from("stamp_claims")
        .select("user_id, claimed_at")
        .eq("campaign_id", campaignId),
      supabase
        .from("stamp_completions")
        .select("user_id, completed_at")
        .eq("campaign_id", campaignId),
    ]);

    const byUser = new Map<string, { count: number; last: string }>();
    (claims ?? []).forEach((c: any) => {
      const ex = byUser.get(c.user_id);
      if (!ex || ex.last < c.claimed_at) {
        byUser.set(c.user_id, { count: (ex?.count ?? 0) + 1, last: c.claimed_at });
      } else {
        byUser.set(c.user_id, { count: ex.count + 1, last: ex.last });
      }
    });

    const userIds = Array.from(byUser.keys());
    if (userIds.length === 0) {
      setRows([]);
      setLoading(false);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url")
      .in("id", userIds);

    const completedSet = new Set((completions ?? []).map((c: any) => c.user_id));

    const out: Row[] = userIds.map((uid) => {
      const p = profiles?.find((x: any) => x.id === uid);
      const data = byUser.get(uid)!;
      return {
        user_id: uid,
        full_name: p?.full_name ?? null,
        email: p?.email ?? "",
        avatar_url: p?.avatar_url ?? null,
        collected: data.count,
        total: totalStamps,
        completed: completedSet.has(uid),
        last_claim_at: data.last,
      };
    });
    out.sort((a, b) => b.collected - a.collected || (a.last_claim_at ?? "").localeCompare(b.last_claim_at ?? ""));
    setRows(out);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`stamp-leaderboard-${campaignId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "stamp_claims", filter: `campaign_id=eq.${campaignId}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "stamp_completions", filter: `campaign_id=eq.${campaignId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, totalStamps]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (filter === "completed" && !r.completed) return false;
      if (filter === "in_progress" && r.completed) return false;
      if (search && !`${r.full_name} ${r.email}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [rows, filter, search]);

  const stats = useMemo(() => ({
    total: rows.length,
    completed: rows.filter((r) => r.completed).length,
  }), [rows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Tìm theo tên hoặc email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList>
            <TabsTrigger value="all">Tất cả ({stats.total})</TabsTrigger>
            <TabsTrigger value="completed">Hoàn thành ({stats.completed})</TabsTrigger>
            <TabsTrigger value="in_progress">Đang chơi ({stats.total - stats.completed})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><FancySpinner className="h-6 w-6" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-white/5 py-12 text-center text-sm text-muted-foreground">
          Chưa có người chơi nào.
        </div>
      ) : (
        <div className="rounded-lg border border-white/10 bg-white/5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Người chơi</TableHead>
                <TableHead>Tiến độ</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Lần cuối</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r, i) => (
                <TableRow key={r.user_id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{i + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={r.avatar_url ?? undefined} />
                        <AvatarFallback>{(r.full_name ?? r.email).charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{r.full_name ?? "—"}</div>
                        <div className="truncate text-xs text-muted-foreground">{r.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={(r.collected / Math.max(r.total, 1)) * 100} className="h-2 w-32" />
                      <span className="text-xs tabular-nums text-muted-foreground">{r.collected}/{r.total}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {r.completed ? (
                      <Badge className="bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/20">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Hoàn thành
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <Clock className="mr-1 h-3 w-3" /> Đang chơi
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {r.last_claim_at ? new Date(r.last_claim_at).toLocaleString("vi-VN") : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}