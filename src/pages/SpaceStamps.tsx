import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, QrCode, Loader2, Stamp as StampIcon, Sparkles, Gift } from "lucide-react";
import StampCard from "@/components/stamps/StampCard";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useIsMobile } from "@/hooks/use-mobile";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

interface Campaign {
  id: string;
  name: string;
  description: string | null;
  cover_image_url: string | null;
  total_stamps: number;
  end_at: string | null;
  completion_message: string;
}
interface Stamp {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_hidden: boolean;
  sort_order: number;
}

export default function SpaceStamps() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;
  const [loading, setLoading] = useState(true);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [claimedIds, setClaimedIds] = useState<Set<string>>(new Set());
  const [completed, setCompleted] = useState(false);
  const [selected, setSelected] = useState<Stamp | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/space/auth");
      return;
    }
    const { data: camp } = await supabase
      .from("stamp_campaigns")
      .select("*")
      .eq("is_active", true)
      .maybeSingle();
    if (!camp) {
      setCampaign(null);
      setLoading(false);
      return;
    }
    setCampaign(camp as any);

    const [{ data: stampList }, { data: claims }, { data: comp }] = await Promise.all([
      supabase.from("stamps").select("*").eq("campaign_id", camp.id).order("sort_order"),
      supabase.from("stamp_claims").select("stamp_id").eq("campaign_id", camp.id).eq("user_id", user.id),
      supabase.from("stamp_completions").select("id").eq("campaign_id", camp.id).eq("user_id", user.id).maybeSingle(),
    ]);
    setStamps((stampList as any) ?? []);
    setClaimedIds(new Set((claims ?? []).map((c: any) => c.stamp_id)));
    setCompleted(!!comp);
    setLoading(false);
  }, [navigate]);

  useEffect(() => { load(); }, [load]);

  // Confetti khi vừa completed
  useEffect(() => {
    if (!completed) return;
    const key = `stamp_completed_celebrated_${campaign?.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    setTimeout(() => {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      setTimeout(() => confetti({ particleCount: 80, spread: 100, origin: { y: 0.5 } }), 400);
    }, 300);
  }, [completed, campaign?.id]);

  const collectedCount = claimedIds.size;
  const total = campaign?.total_stamps ?? stamps.length;
  const progress = total > 0 ? (collectedCount / total) * 100 : 0;
  const expired = campaign?.end_at && new Date(campaign.end_at) < new Date();

  return (
    <div className="relative min-h-screen pb-32">
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat -z-10"
        style={{ backgroundImage: `url(${bgImage})` }}
      />
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm -z-10" />
      {/* Header */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Button size="icon" variant="ghost" onClick={() => navigate("/space")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="flex items-center gap-2 text-lg font-bold">
            <StampIcon className="h-5 w-5 text-orange-400" /> Stamp Collect
          </h1>
        </div>
      </div>

      <div className="container mx-auto max-w-2xl px-4 pt-4">
        {loading ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : !campaign ? (
          <Card className="bg-white/5 p-12 text-center">
            <StampIcon className="mx-auto mb-3 h-14 w-14 text-muted-foreground" />
            <h2 className="mb-1 text-lg font-semibold">Chưa có sự kiện sưu tập</h2>
            <p className="text-sm text-muted-foreground">Hãy quay lại khi MyMirai mở chiến dịch tem mới nhé!</p>
          </Card>
        ) : (
          <>
            {/* Cover + info */}
            <Card className="overflow-hidden border-white/10 bg-gradient-to-br from-orange-500/10 via-pink-500/5 to-purple-500/10">
              {campaign.cover_image_url && (
                <div className="aspect-[3/1] overflow-hidden">
                  <img src={campaign.cover_image_url} alt={campaign.name} className="h-full w-full object-cover" />
                </div>
              )}
              <div className="p-4">
                <h2 className="text-xl font-bold">{campaign.name}</h2>
                {campaign.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{campaign.description}</p>
                )}
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="font-medium">{collectedCount} / {total} tem</span>
                  <span className="text-muted-foreground">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="mt-2 h-2" />
              </div>
            </Card>

            {/* Completed banner */}
            {completed && (
              <Card className="mt-4 border-emerald-400/30 bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-cyan-500/15 p-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-emerald-500/20 p-2">
                    <Gift className="h-6 w-6 text-emerald-300" />
                  </div>
                  <div className="flex-1">
                    <h3 className="flex items-center gap-1 font-bold text-emerald-200">
                      <Sparkles className="h-4 w-4" /> Hoàn thành!
                    </h3>
                    <p className="mt-1 text-sm text-emerald-100/90">{campaign.completion_message}</p>
                  </div>
                </div>
              </Card>
            )}

            {/* Expired banner */}
            {expired && !completed && (
              <Card className="mt-4 border-white/10 bg-white/5 p-3 text-center text-sm text-muted-foreground">
                Chiến dịch đã kết thúc. Cảm ơn bạn đã tham gia!
              </Card>
            )}

            {/* Grid */}
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {stamps.map((s) => (
                <StampCard
                  key={s.id}
                  name={s.name}
                  imageUrl={s.image_url}
                  isHidden={s.is_hidden}
                  collected={claimedIds.has(s.id)}
                  onClick={() => claimedIds.has(s.id) && setSelected(s)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* FAB scan */}
      {campaign && !expired && (
        <button
          onClick={() => navigate("/space/stamps/scan")}
          className="fixed bottom-6 right-6 z-30 flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-pink-500 px-5 py-4 font-semibold text-white shadow-2xl shadow-orange-500/40 transition hover:scale-105 active:scale-95"
        >
          <QrCode className="h-5 w-5" /> Quét QR
        </button>
      )}

      {/* Detail dialog */}
      {selected && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4" onClick={() => setSelected(null)}>
          <Card className="max-w-sm overflow-hidden bg-card" onClick={(e) => e.stopPropagation()}>
            {selected.image_url && (
              <img src={selected.image_url} alt={selected.name} className="aspect-square w-full object-cover" />
            )}
            <div className="p-4">
              <h3 className="text-lg font-bold">{selected.name}</h3>
              {selected.description && <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>}
              <Button className="mt-3 w-full" variant="outline" onClick={() => setSelected(null)}>Đóng</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}