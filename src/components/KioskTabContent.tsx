import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Monitor, Save, QrCode, Banknote, Upload, ImageIcon, Palette, Trash2 } from "lucide-react";
import KioskCashApproval from "./KioskCashApproval";

interface Props {
  event: any;
  onSaved: (updated: any) => void;
}

const KioskTabContent = ({ event, onSaved }: Props) => {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState<boolean>(!!event.kiosk_enabled);
  const [password, setPassword] = useState<string>("");
  const [price, setPrice] = useState<string>(
    event.kiosk_price != null ? String(event.kiosk_price) : ""
  );
  const [allowSepay, setAllowSepay] = useState<boolean>(event.kiosk_allow_sepay !== false);
  const [allowCash, setAllowCash] = useState<boolean>(event.kiosk_allow_cash !== false);
  const [bgColor, setBgColor] = useState<string>(event.kiosk_ticket_background_color || "#ec4899");
  const [templatePath, setTemplatePath] = useState<string | null>(event.kiosk_ticket_template_url || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const kioskUrl = `${window.location.origin}/kiosk/${event.id}`;
  const hasPassword = !!event.kiosk_password_hash;

  useEffect(() => {
    if (templatePath) {
      supabase.storage
        .from("ticket-templates")
        .createSignedUrl(templatePath, 3600)
        .then(({ data }) => setPreviewUrl(data?.signedUrl || null));
    } else {
      setPreviewUrl(null);
    }
  }, [templatePath]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `kiosk/${event.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("ticket-templates")
        .upload(path, file, { upsert: false });
      if (error) throw error;
      // Remove old
      if (templatePath) {
        await supabase.storage.from("ticket-templates").remove([templatePath]);
      }
      setTemplatePath(path);
      toast({ title: "Đã tải lên", description: "Mẫu vé Kiosk đã sẵn sàng. Nhớ bấm Lưu." });
    } catch (e: any) {
      toast({ title: "Lỗi tải lên", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveTemplate = async () => {
    if (!templatePath) return;
    if (!confirm("Xoá mẫu vé Kiosk?")) return;
    await supabase.storage.from("ticket-templates").remove([templatePath]);
    setTemplatePath(null);
    toast({ title: "Đã xoá", description: "Mẫu vé Kiosk đã được gỡ. Nhớ bấm Lưu." });
  };

  const handleSave = async () => {
    if (enabled && !hasPassword && !password) {
      toast({ title: "Cần mật khẩu", description: "Vui lòng đặt mật khẩu Kiosk.", variant: "destructive" });
      return;
    }
    if (enabled && !allowSepay && !allowCash) {
      toast({ title: "Cần ít nhất 1 phương thức", description: "Phải bật ít nhất 1 phương thức thanh toán (QR hoặc Tiền mặt).", variant: "destructive" });
      return;
    }
    setSaving(true);
    const updates: any = {
      kiosk_enabled: enabled,
      kiosk_price: enabled && price ? parseFloat(price) : null,
      kiosk_allow_sepay: enabled ? allowSepay : true,
      kiosk_allow_cash: enabled ? allowCash : true,
      kiosk_ticket_template_url: templatePath,
      kiosk_ticket_background_color: bgColor || null,
    };
    if (password) updates.kiosk_password_hash = password;
    if (!enabled) updates.kiosk_password_hash = null;

    const { error } = await supabase.from("events").update(updates).eq("id", event.id);
    setSaving(false);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Đã lưu", description: "Cấu hình Kiosk đã được cập nhật." });
    setPassword("");
    onSaved(updates);
  };

  const copyUrl = async () => {
    await navigator.clipboard.writeText(kioskUrl);
    toast({ title: "Đã sao chép", description: "Link Kiosk đã được sao chép." });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Monitor className="h-5 w-5" /> Chế độ Kiosk
          </CardTitle>
          <CardDescription>
            Bật chế độ Kiosk để bán vé tại quầy. Vé bán qua Kiosk được tính chung vào sự kiện.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
            <div>
              <Label className="text-sm font-medium">Bật Kiosk cho sự kiện này</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                {enabled ? "Đang bật" : "Đang tắt"}
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          {enabled && (
            <>
              <div className="space-y-2">
                <Label htmlFor="kiosk-password">
                  Mật khẩu Kiosk {hasPassword && <span className="text-xs text-muted-foreground">(để trống nếu không đổi)</span>}
                </Label>
                <Input
                  id="kiosk-password"
                  type="password"
                  placeholder={hasPassword ? "••••••••" : "Nhập mật khẩu mới"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="kiosk-price">Giá vé Kiosk (VND)</Label>
                <Input
                  id="kiosk-price"
                  type="number"
                  min="0"
                  placeholder="Để trống dùng giá mặc định của sự kiện"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Phương thức thanh toán chấp nhận</Label>
                <p className="text-xs text-muted-foreground">Khách hàng tại Kiosk sẽ thấy các tuỳ chọn được bật.</p>
                <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4" />
                    <div>
                      <Label className="text-sm font-medium">Chuyển khoản (QR SePay)</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">{allowSepay ? "Đang bật" : "Đã tắt"}</p>
                    </div>
                  </div>
                  <Switch checked={allowSepay} onCheckedChange={setAllowSepay} />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
                  <div className="flex items-center gap-2">
                    <Banknote className="h-4 w-4" />
                    <div>
                      <Label className="text-sm font-medium">Tiền mặt</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">{allowCash ? "Đang bật" : "Đã tắt"}</p>
                    </div>
                  </div>
                  <Switch checked={allowCash} onCheckedChange={setAllowCash} />
                </div>
              </div>

              {/* Kiosk ticket template */}
              <div className="space-y-2 rounded-lg border border-white/10 p-3">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" /> Mẫu vé riêng cho Kiosk
                </Label>
                <p className="text-xs text-muted-foreground">
                  Vé bán qua Kiosk sẽ dùng mẫu này (ưu tiên cao hơn mẫu mặc định &amp; mẫu hạng vé).
                </p>
                {previewUrl ? (
                  <div className="space-y-2">
                    <img
                      src={previewUrl}
                      alt="Mẫu vé Kiosk"
                      className="w-full max-h-48 object-contain rounded-md border border-white/10 bg-black/20"
                    />
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                        <Upload className="h-3.5 w-3.5 mr-1.5" /> Đổi mẫu
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={handleRemoveTemplate}>
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Xoá
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="w-full">
                    <Upload className="h-3.5 w-3.5 mr-1.5" /> {uploading ? "Đang tải..." : "Tải mẫu vé Kiosk"}
                  </Button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(f);
                    e.target.value = "";
                  }}
                />

                <div className="flex items-center gap-3 pt-2">
                  <Label className="text-sm flex items-center gap-2">
                    <Palette className="h-4 w-4" /> Màu nền &amp; mã vé
                  </Label>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-8 w-16 rounded border border-white/10 bg-transparent cursor-pointer"
                  />
                  <Input
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    placeholder="#ec4899"
                    className="font-mono text-xs h-8 w-28"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Link Kiosk</Label>
                <div className="flex gap-2">
                  <Input readOnly value={kioskUrl} className="font-mono text-xs" />
                  <Button type="button" variant="outline" size="icon" onClick={copyUrl}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" size="icon" asChild>
                    <a href={kioskUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>
            </>
          )}

          <Button onClick={handleSave} disabled={saving} className="w-full">
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Đang lưu..." : "Lưu cấu hình"}
          </Button>
        </CardContent>
      </Card>

      {event.kiosk_enabled && event.kiosk_allow_cash !== false && (
        <KioskCashApproval eventId={event.id} />
      )}
    </div>
  );
};

export default KioskTabContent;
