import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Upload, Tag, Image as ImageIcon, Palette } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
interface TicketTiersManagerProps {
  eventId: string;
}

interface TicketTier {
  id: string;
  event_id: string;
  name: string;
  ticket_template_url: string | null;
  background_color: string | null;
  sort_order: number;
}

const DEFAULT_COLOR = "#0a0a0f";

const TicketTiersManager = ({ eventId }: TicketTiersManagerProps) => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(DEFAULT_COLOR);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: tiers = [], isLoading } = useQuery({
    queryKey: ["ticket-tiers", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_ticket_tiers")
        .select("*")
        .eq("event_id", eventId)
        .order("sort_order");
      if (error) throw error;
      return data as TicketTier[];
    },
  });

  const uploadTemplate = async (file: File): Promise<string> => {
    const ext = file.name.split(".").pop();
    const path = `tiers/${eventId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("ticket-templates")
      .upload(path, file, { upsert: false });
    if (error) throw error;
    return path;
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      toast({ title: "Thiếu tên hạng vé", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      let templatePath: string | null = null;
      if (newFile) templatePath = await uploadTemplate(newFile);

      const { error } = await supabase.from("event_ticket_tiers").insert({
        event_id: eventId,
        name: newName.trim(),
        ticket_template_url: templatePath,
        background_color: newColor,
        sort_order: tiers.length,
      });
      if (error) throw error;

      toast({ title: "Đã tạo hạng vé" });
      setNewName("");
      setNewColor(DEFAULT_COLOR);
      setNewFile(null);
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["ticket-tiers", eventId] });
    } catch (err: any) {
      toast({ title: "Lỗi tạo hạng vé", description: err.message, variant: "destructive" });
    }
    setCreating(false);
  };

  const replaceTemplateMutation = useMutation({
    mutationFn: async ({ tier, file }: { tier: TicketTier; file: File }) => {
      const newPath = await uploadTemplate(file);
      if (tier.ticket_template_url) {
        await supabase.storage.from("ticket-templates").remove([tier.ticket_template_url]);
      }
      const { error } = await supabase
        .from("event_ticket_tiers")
        .update({ ticket_template_url: newPath })
        .eq("id", tier.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Đã cập nhật template" });
      qc.invalidateQueries({ queryKey: ["ticket-tiers", eventId] });
    },
    onError: (err: any) => toast({ title: "Lỗi", description: err.message, variant: "destructive" }),
  });

  const updateColorMutation = useMutation({
    mutationFn: async ({ tier, color }: { tier: TicketTier; color: string }) => {
      const { error } = await supabase
        .from("event_ticket_tiers")
        .update({ background_color: color })
        .eq("id", tier.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ticket-tiers", eventId] });
    },
    onError: (err: any) => toast({ title: "Lỗi cập nhật màu", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (tier: TicketTier) => {
      if (tier.ticket_template_url) {
        await supabase.storage.from("ticket-templates").remove([tier.ticket_template_url]);
      }
      const { error } = await supabase.from("event_ticket_tiers").delete().eq("id", tier.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Đã xoá hạng vé" });
      qc.invalidateQueries({ queryKey: ["ticket-tiers", eventId] });
    },
    onError: (err: any) => toast({ title: "Lỗi", description: err.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Tag className="h-4 w-4" /> Tạo hạng vé mới
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs">Tên hạng vé</Label>
            <Input
              placeholder="VD: VIP, Standard, Khách mời"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={creating}
            />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1"><Palette className="h-3 w-3" /> Màu nền trang xem vé</Label>
            <div className="flex gap-2 items-center">
              <Input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                disabled={creating}
                className="w-14 h-9 p-1 cursor-pointer"
              />
              <Input
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                disabled={creating}
                placeholder="#0a0a0f"
                className="flex-1 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Ảnh template (tuỳ chọn)</Label>
            <Input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => setNewFile(e.target.files?.[0] || null)}
              disabled={creating}
            />
          </div>
        </div>
        <Button onClick={handleCreate} disabled={creating} size="sm">
          {creating ? <FancySpinner className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
          Tạo hạng vé
        </Button>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Danh sách hạng vé ({tiers.length})</h3>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <FancySpinner className="h-5 w-5 text-muted-foreground" />
          </div>
        ) : tiers.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Chưa có hạng vé nào. Vé sẽ dùng template mặc định của sự kiện.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tiers.map((tier) => (
              <TierCard
                key={tier.id}
                tier={tier}
                onReplaceTemplate={(file) => replaceTemplateMutation.mutate({ tier, file })}
                onChangeColor={(color) => updateColorMutation.mutate({ tier, color })}
                onDelete={() => {
                  if (confirm(`Xoá hạng "${tier.name}"?`)) deleteMutation.mutate(tier);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const TierCard = ({
  tier,
  onReplaceTemplate,
  onChangeColor,
  onDelete,
}: {
  tier: TicketTier;
  onReplaceTemplate: (file: File) => void;
  onChangeColor: (color: string) => void;
  onDelete: () => void;
}) => {
  const replaceRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [color, setColor] = useState(tier.background_color || DEFAULT_COLOR);

  useEffect(() => {
    setColor(tier.background_color || DEFAULT_COLOR);
  }, [tier.background_color]);

  useEffect(() => {
    if (tier.ticket_template_url) {
      supabase.storage
        .from("ticket-templates")
        .createSignedUrl(tier.ticket_template_url, 3600)
        .then(({ data }) => setPreviewUrl(data?.signedUrl || null));
    }
  }, [tier.ticket_template_url]);

  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-4 w-4 rounded border shrink-0"
            style={{ backgroundColor: color }}
            title={color}
          />
          <span className="font-medium truncate">{tier.name}</span>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>
      </div>

      {previewUrl ? (
        <div className="rounded-md overflow-hidden border" style={{ backgroundColor: color }}>
          <img src={previewUrl} alt={tier.name} className="w-full h-32 object-contain" />
        </div>
      ) : (
        <div className="rounded-md border border-dashed h-32 flex items-center justify-center text-muted-foreground text-xs" style={{ backgroundColor: color }}>
          <ImageIcon className="h-4 w-4 mr-1" /> Chưa có template
        </div>
      )}

      <div className="flex gap-2 items-center">
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">Màu nền</Label>
        <Input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          onBlur={() => { if (color !== tier.background_color) onChangeColor(color); }}
          className="w-10 h-8 p-0.5 cursor-pointer"
        />
        <Input
          value={color}
          onChange={(e) => setColor(e.target.value)}
          onBlur={() => { if (color !== tier.background_color) onChangeColor(color); }}
          className="flex-1 h-8 font-mono text-xs"
        />
      </div>

      <div>
        <input
          ref={replaceRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onReplaceTemplate(f);
            if (replaceRef.current) replaceRef.current.value = "";
          }}
        />
        <Button variant="outline" size="sm" className="w-full" onClick={() => replaceRef.current?.click()}>
          <Upload className="h-3.5 w-3.5 mr-1.5" />
          {tier.ticket_template_url ? "Đổi template" : "Tải template"}
        </Button>
      </div>
    </Card>
  );
};

export default TicketTiersManager;
