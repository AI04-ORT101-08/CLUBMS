import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Monitor, Save, QrCode, Banknote } from "lucide-react";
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
  const [saving, setSaving] = useState(false);

  const kioskUrl = `${window.location.origin}/kiosk/${event.id}`;
  const hasPassword = !!event.kiosk_password_hash;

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
