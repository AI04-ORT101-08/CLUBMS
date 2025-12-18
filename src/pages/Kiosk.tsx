import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QrCode, CheckCircle2, Lock, Monitor } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import miraiLogo from "@/assets/mirai-logo.jpg";

interface KioskData {
  id: string;
  name: string;
}

const Kiosk = () => {
  const [searchParams] = useSearchParams();
  const kioskId = searchParams.get("id");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [authenticatedKiosk, setAuthenticatedKiosk] = useState<KioskData | null>(null);
  const [kioskList, setKioskList] = useState<{ id: string; name: string }[]>([]);
  const [selectedKioskId, setSelectedKioskId] = useState<string | null>(kioskId);

  // Check sessionStorage for previously authenticated kiosk
  useEffect(() => {
    const storedKiosk = sessionStorage.getItem("authenticatedKiosk");
    if (storedKiosk) {
      const parsed = JSON.parse(storedKiosk);
      if (kioskId && parsed.id === kioskId) {
        setAuthenticatedKiosk(parsed);
      } else if (!kioskId && parsed) {
        setAuthenticatedKiosk(parsed);
      }
    }
  }, [kioskId]);

  // Fetch available kiosks if no ID provided
  useEffect(() => {
    const fetchKiosks = async () => {
      if (!kioskId) {
        const { data, error } = await supabase
          .from("kiosks")
          .select("id, name")
          .eq("is_active", true)
          .order("name");

        if (!error && data) {
          setKioskList(data);
        }
      }
    };
    fetchKiosks();
  }, [kioskId]);

  const handleLogin = async () => {
    const targetKioskId = kioskId || selectedKioskId;
    if (!targetKioskId || !password) {
      toast.error("Vui lòng nhập mật khẩu");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-kiosk-password", {
        body: { kioskId: targetKioskId, password },
      });

      if (error) throw error;

      if (data.success) {
        setAuthenticatedKiosk(data.kiosk);
        sessionStorage.setItem("authenticatedKiosk", JSON.stringify(data.kiosk));
        toast.success(`Chào mừng đến ${data.kiosk.name}!`);
      } else {
        toast.error(data.error || "Mật khẩu không đúng");
      }
    } catch (error: any) {
      console.error("Login error:", error);
      toast.error(error.message || "Không thể xác thực kiosk");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("authenticatedKiosk");
    setAuthenticatedKiosk(null);
    setPassword("");
  };

  // If not authenticated, show login screen
  if (!authenticatedKiosk) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary-light/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-primary/20 shadow-[var(--shadow-medium)]">
          <CardHeader className="text-center">
            <img
              src={miraiLogo}
              alt="Mirai JC"
              className="h-24 w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)] border-4 border-primary/20"
            />
            <CardTitle className="text-2xl flex items-center justify-center gap-2">
              <Lock className="h-6 w-6 text-primary" />
              Đăng nhập Kiosk
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!kioskId && kioskList.length > 0 && (
              <div className="space-y-2">
                <Label>Chọn Kiosk</Label>
                <select
                  value={selectedKioskId || ""}
                  onChange={(e) => setSelectedKioskId(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option value="">-- Chọn kiosk --</option>
                  {kioskList.map((kiosk) => (
                    <option key={kiosk.id} value={kiosk.id}>
                      {kiosk.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!kioskId && kioskList.length === 0 && (
              <div className="text-center text-muted-foreground py-4">
                <Monitor className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Không có kiosk nào đang hoạt động</p>
              </div>
            )}
            {(kioskId || selectedKioskId) && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="password">Mật khẩu Kiosk</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value.toUpperCase())}
                    placeholder="Nhập mật khẩu"
                    className="text-center text-2xl tracking-widest font-mono"
                    onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  />
                </div>
                <Button
                  onClick={handleLogin}
                  disabled={isLoading || !password}
                  className="w-full"
                  size="lg"
                >
                  {isLoading ? "Đang xác thực..." : "Đăng nhập"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Authenticated kiosk view
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary-light/10 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <img
            src={miraiLogo}
            alt="Mirai JC"
            className="h-32 w-32 mx-auto mb-6 rounded-full object-cover shadow-[var(--shadow-medium)] border-4 border-primary/20"
          />
          <h1 className="text-5xl font-bold mb-3 bg-gradient-to-r from-primary via-primary to-primary-light bg-clip-text text-transparent">
            {authenticatedKiosk.name}
          </h1>
          <p className="text-xl text-muted-foreground">
            Quét mã để thanh toán nhanh chóng
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border-primary/20 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-soft)] transition-shadow">
            <CardContent className="p-8 text-center">
              <div className="mb-6">
                <div className="inline-flex p-6 bg-gradient-to-br from-primary/10 to-primary-light/10 rounded-2xl">
                  <QrCode className="h-24 w-24 text-primary" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-2">Mã QR thanh toán</h2>
              <p className="text-muted-foreground mb-4">
                Quét mã QR để thực hiện thanh toán
              </p>
              <div className="p-6 bg-secondary rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Mã QR sẽ được hiển thị ở đây
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-soft)] transition-shadow">
            <CardContent className="p-8">
              <div className="mb-6 text-center">
                <div className="inline-flex p-6 bg-gradient-to-br from-primary/10 to-primary-light/10 rounded-2xl">
                  <CheckCircle2 className="h-24 w-24 text-primary" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-4 text-center">
                Hướng dẫn sử dụng
              </h2>
              <ol className="space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    1
                  </span>
                  <span>Mở ứng dụng ngân hàng hoặc ví điện tử của bạn</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    2
                  </span>
                  <span>Chọn chức năng quét mã QR</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    3
                  </span>
                  <span>Quét mã QR hiển thị trên màn hình</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    4
                  </span>
                  <span>Xác nhận thanh toán trên ứng dụng của bạn</span>
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 text-center space-y-4">
          <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-primary-light/5">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">
                💡 Chức năng Kiosk sẽ hiển thị mã QR thanh toán động được tích
                hợp với SePay
              </p>
            </CardContent>
          </Card>
          <Button variant="outline" onClick={handleLogout}>
            Đăng xuất Kiosk
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Kiosk;
