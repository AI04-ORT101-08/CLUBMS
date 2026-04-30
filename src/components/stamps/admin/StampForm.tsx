import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { generateStampToken } from "@/lib/stampQR";
import { toast } from "sonner";
import { Upload } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
export interface StampFormStamp {
  id?: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  is_hidden: boolean;
  claim_token?: string;
  sort_order?: number;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  campaignId: string;
  initial?: StampFormStamp | null;
  onSaved: () => void;
}

export default function StampForm({ open, onOpenChange, campaignId, initial, onSaved }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [isHidden, setIsHidden] = useState(initial?.is_hidden ?? false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Reset when initial changes
  useState(() => {
    setName(initial?.name ?? "");
    setDescription(initial?.description ?? "");
    setImageUrl(initial?.image_url ?? "");
    setIsHidden(initial?.is_hidden ?? false);
  });

  const handleUpload = async (file: File) => {
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Ảnh tối đa 3MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `stamps/${campaignId}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("stamp-images").upload(path, file, {
        contentType: file.type,
        upsert: true,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("stamp-images").getPublicUrl(path);
      setImageUrl(data.publicUrl);
      toast.success("Tải ảnh thành công");
    } catch (e: any) {
      toast.error(e.message || "Lỗi tải ảnh");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("Nhập tên tem");
      return;
    }
    setSaving(true);
    try {
      if (initial?.id) {
        const { error } = await supabase
          .from("stamps")
          .update({
            name: name.trim(),
            description: description?.trim() || null,
            image_url: imageUrl || null,
            is_hidden: isHidden,
          })
          .eq("id", initial.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("stamps").insert({
          campaign_id: campaignId,
          name: name.trim(),
          description: description?.trim() || null,
          image_url: imageUrl || null,
          is_hidden: isHidden,
          claim_token: generateStampToken(),
        });
        if (error) throw error;
      }
      toast.success("Đã lưu");
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Lỗi lưu");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{initial?.id ? "Sửa tem" : "Thêm tem"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Tên tem *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tem #1" />
          </div>
          <div>
            <Label>Mô tả</Label>
            <Textarea
              value={description ?? ""}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div>
            <Label>Ảnh tem</Label>
            {imageUrl && (
              <img src={imageUrl} alt="" className="mb-2 h-32 w-32 rounded-lg object-cover" />
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <FancySpinner className="mr-2 h-4 w-4" /> : <Upload className="mr-2 h-4 w-4" />}
              {uploading ? "Đang tải..." : "Tải ảnh"}
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
            <div>
              <Label>Tem ẩn</Label>
              <p className="text-xs text-muted-foreground">Tem ẩn sẽ bị làm mờ trước khi user thu thập.</p>
            </div>
            <Switch checked={isHidden} onCheckedChange={setIsHidden} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <FancySpinner className="mr-2 h-4 w-4" />}
              Lưu
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}