import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Calendar, Monitor, Wallet, LogOut, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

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
}

const TenantAdmin = () => {
  const navigate = useNavigate();
  const { user, signOut, userRole } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [sepayForm, setSepayForm] = useState({ token: "", account: "", bank: "", holder: "" });
  const [saving, setSaving] = useState(false);
  const [qrPasteLink, setQrPasteLink] = useState("");
  const [testAmount, setTestAmount] = useState("10000");

  const parseQrLink = (link: string) => {
    try {
      const url = new URL(link.trim());
      const acc = url.searchParams.get("acc") || "";
      const bank = url.searchParams.get("bank") || "";
      if (!acc || !bank) { toast.error("Link không có tham số acc/bank"); return; }
      setSepayForm((p) => ({ ...p, account: acc, bank }));
      toast.success(`Đã tách: ${bank} · ${acc}`);
    } catch {
      toast.error("Link không hợp lệ");
    }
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
          toast.error("Tài khoản đã hết hạn sử dụng");
          await signOut();
          navigate("/auth");
          return;
        }
        setTenant(data);
        setSepayForm({
          token: data.sepay_api_token || "",
          account: data.sepay_account_number || "",
          bank: data.sepay_bank_code || "",
          holder: data.sepay_account_holder || "",
        });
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
    else toast.success("Đã lưu cấu hình SePay");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (!tenant) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Không tìm thấy tài khoản khách hàng</div>;

  return (
    <>
      <Navigation />
      <div className="container mx-auto px-4 pt-24 pb-12 max-w-5xl">
        <Card className="bg-black/40 backdrop-blur-xl border-white/10 mb-6">
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-2xl">{tenant.name}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Tài khoản: {tenant.owner_email} · Hết hạn: {format(new Date(tenant.expires_at), "dd/MM/yyyy HH:mm")}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => signOut().then(() => navigate("/auth"))}>
              <LogOut className="h-4 w-4 mr-2" /> Đăng xuất
            </Button>
          </CardHeader>
        </Card>

        <Tabs defaultValue="events">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="events"><Calendar className="h-4 w-4 mr-2" />Sự kiện</TabsTrigger>
            <TabsTrigger value="checkin"><Monitor className="h-4 w-4 mr-2" />Check-in</TabsTrigger>
            <TabsTrigger value="sepay"><Wallet className="h-4 w-4 mr-2" />SePay</TabsTrigger>
          </TabsList>

          <TabsContent value="events" className="space-y-3 mt-4">
            <Card className="bg-black/40 backdrop-blur-xl border-white/10">
              <CardContent className="p-6 space-y-3">
                <p className="text-sm text-muted-foreground">Quản lý sự kiện và vé của riêng bạn.</p>
                <div className="flex gap-2">
                  <Button onClick={() => navigate("/events")}>Sự kiện & Vé</Button>
                  <Button variant="outline" onClick={() => navigate("/registration-requests")}>Đăng ký</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="checkin" className="space-y-3 mt-4">
            <Card className="bg-black/40 backdrop-blur-xl border-white/10">
              <CardContent className="p-6 space-y-3">
                <p className="text-sm text-muted-foreground">Kiosk check-in và quét QR vé.</p>
                <div className="flex gap-2">
                  <Button onClick={() => navigate("/kiosk")}>Kiosk</Button>
                  <Button variant="outline" onClick={() => navigate("/check-ticket")}>Quét QR</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sepay" className="space-y-3 mt-4">
            <Card className="bg-black/40 backdrop-blur-xl border-white/10">
              <CardHeader><CardTitle>Cấu hình SePay</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div><Label>API Token</Label><Input type="password" value={sepayForm.token} onChange={(e) => setSepayForm({ ...sepayForm, token: e.target.value })} /></div>
                <div><Label>Số tài khoản nhận tiền</Label><Input value={sepayForm.account} onChange={(e) => setSepayForm({ ...sepayForm, account: e.target.value })} /></div>
                <div><Label>Mã ngân hàng (vd: VCB, TCB, MB)</Label><Input value={sepayForm.bank} onChange={(e) => setSepayForm({ ...sepayForm, bank: e.target.value })} /></div>
                <div><Label>Chủ tài khoản</Label><Input value={sepayForm.holder} onChange={(e) => setSepayForm({ ...sepayForm, holder: e.target.value })} /></div>
                <Button onClick={saveSepay} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu cấu hình"}</Button>

                <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                  <Label>Dán link QR sẵn có (tự tách acc/bank)</Label>
                  <p className="text-xs text-muted-foreground">
                    Dán link QR SePay bất kỳ (ví dụ <code>https://qr.sepay.vn/img?acc=...&bank=...</code>), hệ thống tự cắt số tài khoản & mã ngân hàng điền vào form trên.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="https://qr.sepay.vn/img?acc=...&bank=..."
                      value={qrPasteLink}
                      onChange={(e) => setQrPasteLink(e.target.value)}
                      className="font-mono text-xs"
                    />
                    <Button type="button" variant="outline" onClick={() => parseQrLink(qrPasteLink)}>Tách</Button>
                  </div>
                </div>

                {sepayForm.account && sepayForm.bank && (
                  <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                    <Label>Test link QR theo số tiền</Label>
                    <p className="text-xs text-muted-foreground">
                      Nhập số tiền để hệ thống gen link QR mẫu theo cấu hình hiện tại.
                    </p>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        min={1000}
                        placeholder="10000"
                        value={testAmount}
                        onChange={(e) => setTestAmount(e.target.value)}
                      />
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
                          <div className="flex justify-center pt-1">
                            <img src={qrLink} alt="QR mẫu" className="w-48 h-48 rounded-lg border border-white/10 bg-white" loading="lazy" />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
};

export default TenantAdmin;