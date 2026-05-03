import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Monitor, Save, QrCode, Banknote, Upload, ImageIcon, Palette, Trash2, Wifi, WifiOff, Smartphone } from "lucide-react";
import KioskCashApproval from "./KioskCashApproval";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import FancySpinner from "./FancySpinner";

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

      {event.kiosk_enabled && (
        <KioskActiveDevices eventId={event.id} />
      )}
    </div>
  );
};

export default KioskTabContent;

/* ── Active Kiosk Devices Monitor ─────────────────────── */

function KioskActiveDevices({ eventId }: { eventId: string }) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [expandedDevice, setExpandedDevice] = useState<string[]>([]);

  const loadSessions = async () => {
    const { data } = await supabase
      .from("kiosk_sessions" as any)
      .select("*")
      .eq("event_id", eventId)
      .order("last_heartbeat", { ascending: false });
    setSessions((data as any[]) || []);
    setLoading(false);
  };

  const loadTransactions = async (deviceId: string) => {
    if (transactions[deviceId]) return; // already loaded
    const { data } = await supabase
      .from("event_registrations")
      .select("id, user_name, user_email, quantity, total_amount, payment_status, payment_method, transaction_code, created_at")
      .eq("event_id", eventId)
      .eq("kiosk_device_id", deviceId)
      .order("created_at", { ascending: false })
      .limit(50);
    setTransactions((prev) => ({ ...prev, [deviceId]: data || [] }));
  };

  useEffect(() => {
    loadSessions();
    const ch = supabase
      .channel(`kiosk-sessions-${eventId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "kiosk_sessions", filter: `event_id=eq.${eventId}` }, () => {
        loadSessions();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [eventId]);

  const isOnline = (lastHb: string) => {
    const diff = Date.now() - new Date(lastHb).getTime();
    return diff < 60000; // within 60s = online
  };

  const handleExpand = (val: string[]) => {
    setExpandedDevice(val);
    val.forEach((deviceId) => loadTransactions(deviceId));
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Smartphone className="h-5 w-5" /> Thiết bị Kiosk đang hoạt động
        </CardTitle>
        <CardDescription>Hiển thị các thiết bị Kiosk đã kết nối và giao dịch tương ứng.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-6 text-muted-foreground"><FancySpinner className="h-5 w-5 inline mr-2" />Đang tải...</div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">Chưa có thiết bị Kiosk nào kết nối.</div>
        ) : (
          <Accordion type="multiple" value={expandedDevice} onValueChange={handleExpand} className="space-y-2">
            {sessions.map((s: any) => {
              const online = s.is_active && isOnline(s.last_heartbeat);
              return (
                <AccordionItem key={s.device_id} value={s.device_id} className="border border-white/10 rounded-lg overflow-hidden">
                  <AccordionTrigger className="px-4 py-3 hover:no-underline">
                    <div className="flex items-center gap-3 flex-1 text-left">
                      {online ? (
                        <Wifi className="h-4 w-4 text-green-400 shrink-0" />
                      ) : (
                        <WifiOff className="h-4 w-4 text-red-400 shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-semibold">{s.device_id}</span>
                          <Badge variant={online ? "default" : "secondary"} className={online ? "bg-green-500/20 text-green-400 border-green-500/30" : ""}>
                            {online ? "Online" : "Offline"}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          IP: {s.ip_address || "N/A"} • Heartbeat: {formatTime(s.last_heartbeat)}
                        </div>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4">
                    <p className="text-xs text-muted-foreground mb-2 truncate" title={s.device_info}>
                      {s.device_info || "Không có thông tin thiết bị"}
                    </p>
                    {!transactions[s.device_id] ? (
                      <div className="text-center py-3 text-muted-foreground text-sm"><FancySpinner className="h-4 w-4 inline mr-1" />Đang tải giao dịch...</div>
                    ) : transactions[s.device_id].length === 0 ? (
                      <div className="text-center py-3 text-muted-foreground text-sm">Chưa có giao dịch nào từ thiết bị này.</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="text-xs">Mã GD</TableHead>
                              <TableHead className="text-xs">Tên</TableHead>
                              <TableHead className="text-xs">Email</TableHead>
                              <TableHead className="text-xs">SL</TableHead>
                              <TableHead className="text-xs">Tổng</TableHead>
                              <TableHead className="text-xs">TT</TableHead>
                              <TableHead className="text-xs">Thời gian</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {transactions[s.device_id].map((tx: any) => (
                              <TableRow key={tx.id}>
                                <TableCell className="font-mono text-xs">{tx.transaction_code}</TableCell>
                                <TableCell className="text-xs">{tx.user_name}</TableCell>
                                <TableCell className="text-xs">{tx.user_email}</TableCell>
                                <TableCell className="text-xs">{tx.quantity}</TableCell>
                                <TableCell className="text-xs">{Number(tx.total_amount).toLocaleString("vi-VN")}đ</TableCell>
                                <TableCell>
                                  <Badge variant={tx.payment_status === "completed" ? "default" : "secondary"} className={`text-xs ${tx.payment_status === "completed" ? "bg-green-500/20 text-green-400" : tx.payment_status === "pending" ? "bg-yellow-500/20 text-yellow-400" : ""}`}>
                                    {tx.payment_status === "completed" ? "Thành công" : tx.payment_status === "pending" ? "Chờ" : tx.payment_status}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-xs whitespace-nowrap">{formatTime(tx.created_at)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
}
