import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Calendar, Monitor, Wallet, LogOut, Loader2, LayoutDashboard, Settings, QrCode,
  Ticket, CheckCircle2, AlertCircle, Building2, KeyRound,
} from "lucide-react";
import { toast } from "sonner";

interface Tenant {
  id: string;
  name: string;
  owner_email: string;
  expires_at: string;
  is_active: boolean;
  sepay_api_token: string | null;
  sepay_account_number: string | null;
  sepay_bank_code: string | null;
  sepay_account_holder: string | null;
  contact_phone: string | null;
  sender_email_name: string | null;
  logo_url: string | null;
  plan: string;
  max_events: number | null;
  max_tickets_per_month: number | null;
}
interface Usage {
  events_count: number;
  events_active: number;
  tickets_count: number;
  tickets_this_month: number;
  registrations_count: number;
  revenue_this_month: number;
}

type Section = "dashboard" | "events" | "tickets" | "checkin" | "sepay" | "profile";
const NAV: { key: Section; label: string; icon: any }[] = [
  { key: "dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { key: "events", label: "Sự kiện", icon: Calendar },
  { key: "tickets", label: "Vé & Đăng ký", icon: Ticket },
  { key: "checkin", label: "Check-in", icon: Monitor },
  { key: "sepay", label: "Thanh toán SePay", icon: Wallet },
  { key: "profile", label: "Cài đặt", icon: Settings },
];

const TenantAdmin = () => {
  const navigate = useNavigate();
  const { user, signOut, userRole } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<Section>("dashboard");
  const [saving, setSaving] = useState(false);

  const [sepayForm, setSepayForm] = useState({ token: "", account: "", bank: "", holder: "" });
  const [profileForm, setProfileForm] = useState({ name: "", contact_phone: "", sender_email_name: "", logo_url: "" });
  const [qrPasteLink, setQrPasteLink] = useState("");
  const [testAmount, setTestAmount] = useState("10000");
  const [pwOpen, setPwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const parseQrLink = (link: string) => {
    try {
      const url = new URL(link.trim());
      const acc = url.searchParams.get("acc") || "";
      const bank = url.searchParams.get("bank") || "";
      if (!acc || !bank) { toast.error("Link không có tham số acc/bank"); return; }
      setSepayForm((p) => ({ ...p, account: acc, bank }));
      toast.success(`Đã tách: ${bank} · ${acc}`);
    } catch { toast.error("Link không hợp lệ"); }
  };

  const buildQrLink = (amount: string, des = "DEMO123") => {
    if (!sepayForm.account || !sepayForm.bank) return "";
    const params = new URLSearchParams({ acc: sepayForm.account, bank: sepayForm.bank });
    if (amount && Number(amount) > 0) params.set("amount", String(Number(amount)));
    if (des) params.set("des", des);
    return `https://qr.sepay.vn/img?${params.toString()}`;
  };

  useEffect(() => {
    if (!user) { navigate("/auth"); return; }
    if (userRole && userRole !== "tenant_admin") { navigate("/admin"); return; }

    void (async () => {
      const { data, error } = await supabase.from("tenants").select("*").eq("owner_user_id", user.id).maybeSingle();
      if (error) toast.error(error.message);
      else if (data) {
        if (new Date(data.expires_at) < new Date() || !data.is_active) {
          toast.error("Tài khoản đã hết hạn hoặc bị vô hiệu hóa");
          await signOut(); navigate("/auth"); return;
        }
        setTenant(data as Tenant);
        setSepayForm({
          token: data.sepay_api_token || "", account: data.sepay_account_number || "",
          bank: data.sepay_bank_code || "", holder: data.sepay_account_holder || "",
        });
        setProfileForm({
          name: data.name || "",
          contact_phone: (data as any).contact_phone || "",
          sender_email_name: (data as any).sender_email_name || "",
          logo_url: (data as any).logo_url || "",
        });
        if (data.sepay_account_number && data.sepay_bank_code) {
          setQrPasteLink(`https://qr.sepay.vn/img?acc=${data.sepay_account_number}&bank=${data.sepay_bank_code}`);
        }
        const { data: u } = await supabase.rpc("tenant_usage_stats", { _tenant_id: data.id });
        setUsage(u as any);
      }
      setLoading(false);
    })();
  }, [user, userRole, navigate, signOut]);

  const saveSepay = async () => {
    if (!tenant) return;
    setSaving(true);
    const { error } = await supabase.from("tenants").update({
      sepay_api_token: sepayForm.token || null,
      sepay_account_number: sepayForm.account || null,
      sepay_bank_code: sepayForm.bank || null,
      sepay_account_holder: sepayForm.holder || null,
    }).eq("id", tenant.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Đã lưu cấu hình SePay"); setTenant({ ...tenant, sepay_api_token: sepayForm.token, sepay_account_number: sepayForm.account, sepay_bank_code: sepayForm.bank, sepay_account_holder: sepayForm.holder }); }
  };

  const saveProfile = async () => {
    if (!tenant) return;
    setSaving(true);
    const { error } = await supabase.from("tenants").update({
      name: profileForm.name,
      contact_phone: profileForm.contact_phone || null,
      sender_email_name: profileForm.sender_email_name || null,
      logo_url: profileForm.logo_url || null,
    }).eq("id", tenant.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Đã lưu"); setTenant({ ...tenant, ...profileForm }); }
  };

  const changePassword = async () => {
    if (newPassword.length < 6) { toast.error("Tối thiểu 6 ký tự"); return; }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) toast.error(error.message);
    else { toast.success("Đã đổi mật khẩu"); setPwOpen(false); setNewPassword(""); }
  };

  const daysLeft = useMemo(() => tenant ? Math.max(0, Math.floor((new Date(tenant.expires_at).getTime() - Date.now()) / 86400000)) : 0, [tenant]);
  const onboardingSteps = useMemo(() => tenant ? [
    { done: !!(tenant.sender_email_name && tenant.contact_phone), label: "Cập nhật thông tin công ty", action: () => setSection("profile") },
    { done: !!(tenant.sepay_api_token && tenant.sepay_account_number), label: "Cấu hình SePay để bán vé", action: () => setSection("sepay") },
    { done: (usage?.events_count ?? 0) > 0, label: "Tạo sự kiện đầu tiên", action: () => navigate("/events") },
  ] : [], [tenant, usage, navigate]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (!tenant) return <div className="min-h-screen flex items-center justify-center text-muted-foreground bg-background">Không tìm thấy tài khoản khách hàng</div>;

  const evPct = tenant.max_events && usage ? Math.min(100, (usage.events_count / tenant.max_events) * 100) : 0;
  const tkPct = tenant.max_tickets_per_month && usage ? Math.min(100, (usage.tickets_this_month / tenant.max_tickets_per_month) * 100) : 0;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      <aside className="w-full md:w-60 border-b md:border-b-0 md:border-r border-border bg-card flex flex-col shrink-0">
        <div className="h-16 flex items-center gap-3 px-4 border-b border-border">
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt="" className="h-9 w-9 rounded object-cover" />
          ) : (
            <div className="h-9 w-9 rounded bg-primary/10 flex items-center justify-center"><Building2 className="h-4 w-4 text-primary" /></div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{tenant.name}</div>
            <div className="text-[10px] uppercase  text-muted-foreground">{tenant.plan}</div>
          </div>
        </div>
        <nav className="flex md:flex-col gap-1 md:gap-0 p-2 md:space-y-0.5 overflow-x-auto md:overflow-y-auto">
          {NAV.map((n) => (
            <Button variant="ghost" key={n.key} onClick={() => setSection(n.key)}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors ${
                section === n.key ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}>
              <n.icon className="h-4 w-4" />{n.label}
            </Button>
          ))}
        </nav>
        <div className="p-2 border-t border-border">
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => signOut().then(() => navigate("/auth"))}>
            <LogOut className="h-4 w-4 mr-2" /> Đăng xuất
          </Button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="min-h-16 border-b border-border flex flex-wrap gap-2 items-center justify-between px-4 sm:px-6 py-3 bg-card">
          <h1 className="text-lg font-semibold">{NAV.find((n) => n.key === section)?.label}</h1>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground hidden sm:inline">{tenant.owner_email}</span>
            <Badge variant={daysLeft <= 7 ? "destructive" : "outline"}>
              {daysLeft <= 7 && <AlertCircle className="h-3 w-3 mr-1" />}
              Còn {daysLeft} ngày
            </Badge>
          </div>
        </header>

        <div className="p-4 sm:p-6 max-w-6xl">
          {section === "dashboard" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Sự kiện đang mở", value: usage?.events_active ?? 0 },
                  { label: "Vé đã bán (tháng)", value: usage?.tickets_this_month ?? 0 },
                  { label: "Doanh thu tháng", value: Number(usage?.revenue_this_month ?? 0).toLocaleString("vi-VN") + " ₫" },
                  { label: "Số ngày còn lại", value: daysLeft },
                ].map((m) => (
                  <Card key={m.label}><CardContent className="p-5">
                    <p className="text-xs text-muted-foreground uppercase ">{m.label}</p>
                    <p className="text-2xl font-semibold mt-2">{m.value}</p>
                  </CardContent></Card>
                ))}
              </div>

              {(tenant.max_events != null || tenant.max_tickets_per_month != null) && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Giới hạn gói {tenant.plan}</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    {tenant.max_events != null && (
                      <div>
                        <div className="flex justify-between text-sm mb-1"><span>Sự kiện</span><span className="text-muted-foreground">{usage?.events_count ?? 0} / {tenant.max_events}</span></div>
                        <Progress value={evPct} className="h-2" />
                      </div>
                    )}
                    {tenant.max_tickets_per_month != null && (
                      <div>
                        <div className="flex justify-between text-sm mb-1"><span>Vé tháng này</span><span className="text-muted-foreground">{usage?.tickets_this_month ?? 0} / {tenant.max_tickets_per_month}</span></div>
                        <Progress value={tkPct} className="h-2" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {onboardingSteps.some((s) => !s.done) && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Bắt đầu sử dụng</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {onboardingSteps.map((s) => (
                      <button key={s.label} onClick={s.action}
                        className="w-full flex items-center gap-3 text-sm p-2 rounded hover:bg-muted text-left">
                        <CheckCircle2 className={`h-4 w-4 ${s.done ? "text-emerald-500" : "text-muted-foreground/40"}`} />
                        <span className={s.done ? "text-muted-foreground line-through" : ""}>{s.label}</span>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle className="text-base">Truy cập nhanh</CardTitle></CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => navigate("/events")}><Calendar className="h-4 w-4 mr-2" />Sự kiện</Button>
                  <Button variant="outline" onClick={() => navigate("/kiosk")}><Monitor className="h-4 w-4 mr-2" />Kiosk</Button>
                  <Button variant="outline" onClick={() => navigate("/check-ticket")}><QrCode className="h-4 w-4 mr-2" />Quét QR</Button>
                  <Button variant="outline" onClick={() => setSection("sepay")}><Wallet className="h-4 w-4 mr-2" />Cấu hình SePay</Button>
                </CardContent>
              </Card>
            </div>
          )}

          {section === "events" && (
            <Card><CardContent className="p-6 space-y-3">
              <h3 className="font-semibold">Quản lý sự kiện</h3>
              <p className="text-sm text-muted-foreground">Tạo, chỉnh sửa sự kiện và quản lý vé bán ra. Bạn chỉ nhìn thấy sự kiện thuộc tài khoản của mình.</p>
              <Button onClick={() => navigate("/events")}>Mở trang Sự kiện</Button>
            </CardContent></Card>
          )}

          {section === "tickets" && (
            <Card><CardContent className="p-6 space-y-3">
              <h3 className="font-semibold">Vé & Đăng ký</h3>
              <p className="text-sm text-muted-foreground">Xem danh sách đăng ký, gửi vé thủ công, xác nhận thanh toán offline.</p>
              <div className="flex gap-2 flex-wrap">
                <Button onClick={() => navigate("/events")}>Danh sách sự kiện</Button>
                <Button variant="outline" onClick={() => navigate("/registration-requests")}>Yêu cầu đăng ký</Button>
              </div>
            </CardContent></Card>
          )}

          {section === "checkin" && (
            <Card><CardContent className="p-6 space-y-3">
              <h3 className="font-semibold">Check-in tại sự kiện</h3>
              <p className="text-sm text-muted-foreground">Kiosk cho quầy check-in cố định hoặc quét QR bằng thiết bị cầm tay.</p>
              <div className="flex gap-2 flex-wrap">
                <Button onClick={() => navigate("/kiosk")}><Monitor className="h-4 w-4 mr-2" />Mở Kiosk</Button>
                <Button variant="outline" onClick={() => navigate("/check-ticket")}><QrCode className="h-4 w-4 mr-2" />Quét QR</Button>
              </div>
            </CardContent></Card>
          )}

          {section === "sepay" && (
            <Card>
              <CardHeader><CardTitle>Cấu hình SePay</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="text-sm text-muted-foreground p-3 bg-muted/50 rounded border border-border">
                  Cấu hình tài khoản SePay riêng để nhận tiền bán vé. API Token lấy tại <a href="https://my.sepay.vn/api-webhook" target="_blank" rel="noreferrer" className="underline text-primary">my.sepay.vn</a>.
                </div>
                <div><Label>API Token</Label><Input type="password" value={sepayForm.token} onChange={(e) => setSepayForm({ ...sepayForm, token: e.target.value })} /></div>
                <div className="space-y-1">
                  <Label>Link QR SePay</Label>
                  <p className="text-xs text-muted-foreground">Dán link QR (vd <code>https://qr.sepay.vn/img?acc=...&bank=...</code>), hệ thống tự tách số TK & mã ngân hàng.</p>
                  <div className="flex gap-2">
                    <Input placeholder="https://qr.sepay.vn/img?acc=...&bank=..." value={qrPasteLink} onChange={(e) => setQrPasteLink(e.target.value)} className="font-mono text-xs" />
                    <Button type="button" variant="outline" onClick={() => parseQrLink(qrPasteLink)}>Tách</Button>
                  </div>
                  {sepayForm.account && sepayForm.bank && (
                    <p className="text-xs text-emerald-500">Đã tách: {sepayForm.bank} · {sepayForm.account}</p>
                  )}
                </div>
                <div><Label>Chủ tài khoản</Label><Input value={sepayForm.holder} onChange={(e) => setSepayForm({ ...sepayForm, holder: e.target.value })} /></div>
                <Button onClick={saveSepay} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu cấu hình"}</Button>

                {sepayForm.account && sepayForm.bank && (
                  <div className="mt-4 pt-4 border-t border-border space-y-2">
                    <Label>Test link QR theo số tiền</Label>
                    <div className="flex gap-2">
                      <Input type="number" min={1000} placeholder="10000" value={testAmount} onChange={(e) => setTestAmount(e.target.value)} />
                      <span className="text-sm text-muted-foreground self-center">VND</span>
                    </div>
                    {(() => {
                      const qrLink = buildQrLink(testAmount);
                      if (!qrLink) return null;
                      return (
                        <div className="space-y-2 pt-2">
                          <div className="flex gap-2">
                            <Input readOnly value={qrLink} className="font-mono text-xs" />
                            <Button type="button" variant="outline" onClick={() => { navigator.clipboard.writeText(qrLink); toast.success("Đã copy"); }}>Copy</Button>
                          </div>
                          <div className="flex justify-center pt-2">
                            <img src={qrLink} alt="QR test" className="w-48 h-48 rounded border border-border bg-white" />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {section === "profile" && (
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle>Thông tin công ty</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div><Label>Tên hiển thị</Label><Input value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} /></div>
                  <div><Label>SĐT liên hệ</Label><Input value={profileForm.contact_phone} onChange={(e) => setProfileForm({ ...profileForm, contact_phone: e.target.value })} /></div>
                  <div><Label>Tên hiển thị khi gửi email vé</Label><Input placeholder="VD: Ban tổ chức ABC" value={profileForm.sender_email_name} onChange={(e) => setProfileForm({ ...profileForm, sender_email_name: e.target.value })} /></div>
                  <div><Label>URL Logo</Label><Input placeholder="https://..." value={profileForm.logo_url} onChange={(e) => setProfileForm({ ...profileForm, logo_url: e.target.value })} /></div>
                  <Button onClick={saveProfile} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu thông tin"}</Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Bảo mật</CardTitle></CardHeader>
                <CardContent>
                  <Button variant="outline" onClick={() => setPwOpen(true)}><KeyRound className="h-4 w-4 mr-2" />Đổi mật khẩu</Button>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>

      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đổi mật khẩu</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Mật khẩu mới (tối thiểu 6 ký tự)</Label>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPwOpen(false)}>Huỷ</Button>
            <Button onClick={changePassword}>Đổi mật khẩu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TenantAdmin;