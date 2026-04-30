import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Stamp, Trash2, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import Navigation from "@/components/Navigation";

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

export default function StampAdmin() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [completionMessage, setCompletionMessage] = useState("Chúc mừng bạn đã hoàn thành! Hãy đến quầy reward để nhận quà 🎁");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("stamp_campaigns")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setCampaigns(data ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return toast.error("Nhập tên chiến dịch");
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("stamp_campaigns").insert({
      name: name.trim(),
      description: description.trim() || null,
      completion_message: completionMessage.trim() || "Hoàn thành!",
      created_by: user?.id,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Đã tạo chiến dịch");
    setName(""); setDescription("");
    setCreateOpen(false);
    load();
  };

  const toggleActive = async (c: Campaign, value: boolean) => {
    if (value) {
      // tắt các campaign khác trước
      const others = campaigns.filter((x) => x.id !== c.id && x.is_active);
      for (const o of others) {
        await supabase.from("stamp_campaigns").update({ is_active: false }).eq("id", o.id);
      }
    }
    const { error } = await supabase.from("stamp_campaigns").update({ is_active: value }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success(value ? "Đã kích hoạt" : "Đã tắt");
    load();
  };

  const remove = async () => {
    if (!deleteId) return;
    const { error } = await supabase.from("stamp_campaigns").delete().eq("id", deleteId);
    setDeleteId(null);
    if (error) return toast.error(error.message);
    toast.success("Đã xóa");
    load();
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto max-w-5xl px-4 pt-24 pb-24">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-bold">
              <Stamp className="h-7 w-7 text-orange-400" /> Stamp Collect
            </h1>
            <p className="text-sm text-muted-foreground">Quản lý chiến dịch sưu tập tem</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Tạo chiến dịch
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><FancySpinner className="h-6 w-6" /></div>
        ) : campaigns.length === 0 ? (
          <Card className="bg-white/5 p-12 text-center">
            <Stamp className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">Chưa có chiến dịch nào</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {campaigns.map((c) => (
              <Card key={c.id} className="flex items-center gap-4 bg-white/5 p-4 hover:bg-white/10">
                {c.cover_image_url ? (
                  <img src={c.cover_image_url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-orange-500/10">
                    <Stamp className="h-7 w-7 text-orange-400" />
                  </div>
                )}
                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => navigate(`/admin/stamps/${c.id}`)}>
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-semibold">{c.name}</h3>
                    {c.is_active && <Badge className="bg-emerald-500/20 text-emerald-300">Đang chạy</Badge>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.description || "—"}</p>
                  <p className="text-xs text-muted-foreground">{c.total_stamps} tem</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Active</span>
                    <Switch checked={c.is_active} onCheckedChange={(v) => toggleActive(c, v)} />
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => setDeleteId(c.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => navigate(`/admin/stamps/${c.id}`)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tạo chiến dịch mới</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tên *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mirai Stamp Festival" />
            </div>
            <div>
              <Label>Mô tả</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>
            <div>
              <Label>Thông điệp khi hoàn thành</Label>
              <Textarea value={completionMessage} onChange={(e) => setCompletionMessage(e.target.value)} rows={2} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Hủy</Button>
              <Button onClick={create} disabled={saving}>
                {saving && <FancySpinner className="mr-2 h-4 w-4" />} Tạo
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa chiến dịch?</AlertDialogTitle>
            <AlertDialogDescription>
              Toàn bộ tem, lượt thu thập và hoàn thành của user sẽ bị xóa vĩnh viễn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive">Xóa</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}