import { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Plus, Stamp as StampIcon, QrCode, Pencil, Trash2, EyeOff, Upload } from "lucide-react";
import { toast } from "sonner";
import Navigation from "@/components/Navigation";
import StampForm, { type StampFormStamp } from "@/components/stamps/admin/StampForm";
import StampQRDialog from "@/components/stamps/admin/StampQRDialog";
import StampLeaderboard from "@/components/stamps/admin/StampLeaderboard";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

import { FancySpinner } from "@/components/FancySpinner";
interface Campaign {
  id: string;
  name: string;
  description: string | null;
  cover_image_url: string | null;
  is_active: boolean;
  total_stamps: number;
  start_at: string | null;
  end_at: string | null;
  completion_message: string;
}
interface Stamp {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_hidden: boolean;
  claim_token: string;
  sort_order: number;
}

export default function StampCampaignDetail() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingStamp, setEditingStamp] = useState<StampFormStamp | null>(null);
  const [stampFormOpen, setStampFormOpen] = useState(false);
  const [qrStamp, setQrStamp] = useState<{ name: string; claim_token: string } | null>(null);
  const [deleteStampId, setDeleteStampId] = useState<string | null>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = async () => {
    if (!campaignId) return;
    setLoading(true);
    const [{ data: c }, { data: s }] = await Promise.all([
      supabase.from("stamp_campaigns").select("*").eq("id", campaignId).maybeSingle(),
      supabase.from("stamps").select("*").eq("campaign_id", campaignId).order("sort_order").order("created_at"),
    ]);
    setCampaign(c as any);
    setStamps((s as any) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [campaignId]);

  const removeStamp = async () => {
    if (!deleteStampId) return;
    const { error } = await supabase.from("stamps").delete().eq("id", deleteStampId);
    setDeleteStampId(null);
    if (error) return toast.error(error.message);
    toast.success("Đã xóa tem");
    load();
  };

  const uploadCover = async (file: File) => {
    if (!campaignId) return;
    if (file.size > 3 * 1024 * 1024) return toast.error("Tối đa 3MB");
    const ext = file.name.split(".").pop() || "jpg";
    const path = `covers/${campaignId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("stamp-images").upload(path, file, { contentType: file.type, upsert: true });
    if (error) return toast.error(error.message);
    const { data } = supabase.storage.from("stamp-images").getPublicUrl(path);
    await supabase.from("stamp_campaigns").update({ cover_image_url: data.publicUrl }).eq("id", campaignId);
    toast.success("Đã cập nhật ảnh bìa");
    load();
  };

  const saveSettings = async () => {
    if (!campaign) return;
    setSavingSettings(true);
    const { error } = await supabase
      .from("stamp_campaigns")
      .update({
        name: campaign.name,
        description: campaign.description,
        completion_message: campaign.completion_message,
        start_at: campaign.start_at,
        end_at: campaign.end_at,
      })
      .eq("id", campaign.id);
    setSavingSettings(false);
    if (error) return toast.error(error.message);
    toast.success("Đã lưu");
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center"><FancySpinner className="h-6 w-6" /></div>;
  }
  if (!campaign) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Không tìm thấy chiến dịch</div>;
  }

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto max-w-5xl px-4 pt-24 pb-24">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/stamps")} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại
        </Button>

        <div className="mb-6 flex items-center gap-4">
          {campaign.cover_image_url ? (
            <img src={campaign.cover_image_url} alt="" className="h-20 w-20 rounded-xl object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-orange-500/10">
              <StampIcon className="h-9 w-9 text-orange-400" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-bold">{campaign.name}</h1>
              {campaign.is_active && <Badge className="bg-emerald-500/20 text-emerald-300">Đang chạy</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{campaign.total_stamps} tem</p>
          </div>
        </div>

        <Tabs defaultValue="stamps">
          <TabsList>
            <TabsTrigger value="stamps">Tem ({stamps.length})</TabsTrigger>
            <TabsTrigger value="players">Người chơi</TabsTrigger>
            <TabsTrigger value="settings">Cài đặt</TabsTrigger>
          </TabsList>

          <TabsContent value="stamps" className="mt-4">
            <div className="mb-3 flex justify-end">
              <Button onClick={() => { setEditingStamp(null); setStampFormOpen(true); }}>
                <Plus className="mr-2 h-4 w-4" /> Thêm tem
              </Button>
            </div>
            {stamps.length === 0 ? (
              <Card className="bg-white/5 p-12 text-center text-muted-foreground">Chưa có tem nào</Card>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {stamps.map((s) => (
                  <Card key={s.id} className="flex items-center gap-3 bg-white/5 p-3">
                    {s.image_url ? (
                      <img src={s.image_url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/5">
                        <StampIcon className="h-7 w-7 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="truncate font-medium">{s.name}</h4>
                        {s.is_hidden && <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                      </div>
                      <p className="truncate font-mono text-[10px] text-muted-foreground">{s.claim_token}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" onClick={() => setQrStamp({ name: s.name, claim_token: s.claim_token })}>
                        <QrCode className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => { setEditingStamp(s); setStampFormOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setDeleteStampId(s.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="players" className="mt-4">
            <StampLeaderboard campaignId={campaign.id} totalStamps={campaign.total_stamps} />
          </TabsContent>

          <TabsContent value="settings" className="mt-4 space-y-4">
            <Card className="space-y-4 bg-white/5 p-4">
              <div>
                <Label>Ảnh bìa</Label>
                {campaign.cover_image_url && (
                  <img src={campaign.cover_image_url} alt="" className="mb-2 h-32 w-full rounded-lg object-cover" />
                )}
                <input
                  ref={coverFileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])}
                />
                <Button size="sm" variant="outline" onClick={() => coverFileRef.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" /> Tải ảnh bìa
                </Button>
              </div>
              <div>
                <Label>Tên</Label>
                <Input value={campaign.name} onChange={(e) => setCampaign({ ...campaign, name: e.target.value })} />
              </div>
              <div>
                <Label>Mô tả</Label>
                <Textarea value={campaign.description ?? ""} onChange={(e) => setCampaign({ ...campaign, description: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>Thông điệp hoàn thành</Label>
                <Textarea value={campaign.completion_message} onChange={(e) => setCampaign({ ...campaign, completion_message: e.target.value })} rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Bắt đầu</Label>
                  <Input type="datetime-local" value={campaign.start_at?.slice(0, 16) ?? ""} onChange={(e) => setCampaign({ ...campaign, start_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
                </div>
                <div>
                  <Label>Kết thúc</Label>
                  <Input type="datetime-local" value={campaign.end_at?.slice(0, 16) ?? ""} onChange={(e) => setCampaign({ ...campaign, end_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
                <Label>Kích hoạt</Label>
                <Switch checked={campaign.is_active} onCheckedChange={async (v) => {
                  if (v) {
                    const { data: others } = await supabase.from("stamp_campaigns").select("id").eq("is_active", true).neq("id", campaign.id);
                    for (const o of others ?? []) {
                      await supabase.from("stamp_campaigns").update({ is_active: false }).eq("id", (o as any).id);
                    }
                  }
                  await supabase.from("stamp_campaigns").update({ is_active: v }).eq("id", campaign.id);
                  toast.success(v ? "Đã kích hoạt" : "Đã tắt");
                  load();
                }} />
              </div>
              <div className="flex justify-end">
                <Button onClick={saveSettings} disabled={savingSettings}>
                  {savingSettings && <FancySpinner className="mr-2 h-4 w-4" />} Lưu
                </Button>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <StampForm
        open={stampFormOpen}
        onOpenChange={setStampFormOpen}
        campaignId={campaign.id}
        initial={editingStamp}
        onSaved={load}
      />
      <StampQRDialog open={!!qrStamp} onOpenChange={(o) => !o && setQrStamp(null)} stamp={qrStamp} />
      <AlertDialog open={!!deleteStampId} onOpenChange={(o) => !o && setDeleteStampId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tem?</AlertDialogTitle>
            <AlertDialogDescription>Tất cả lượt thu thập tem này sẽ bị xóa.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={removeStamp} className="bg-destructive">Xóa</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}