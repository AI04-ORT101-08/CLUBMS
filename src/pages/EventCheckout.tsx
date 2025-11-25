import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QrCode, CheckCircle2, Copy } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";

interface LocationState {
  registrationId: string;
  userName: string;
  userEmail: string;
  quantity: number;
  totalAmount: number;
}

const EventCheckout = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [isVerifying, setIsVerifying] = useState(false);

  const state = location.state as LocationState;

  if (!state?.registrationId) {
    navigate("/payment");
    return null;
  }

  const { registrationId, userName, userEmail, quantity, totalAmount } = state;

  // Fetch SePay settings from system_settings
  const { data: sepaySettings } = useQuery({
    queryKey: ["system-settings", "sepay_info"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "sepay_info")
        .single();

      if (error) {
        // If no sepay_info in database, use default values
        return {
          account_number: "VQRQAELYF2308",
          account_name: "Mirai JC",
          bank_name: "MBBank",
          bank_id: "970422"
        };
      }
      return data.value as {
        account_number: string;
        account_name: string;
        bank_name: string;
        bank_id?: string;
      };
    },
  });

  // Generate QR URL using SePay embedded link
  const generateQRUrl = (amount: number, transactionCode: string) => {
    if (!sepaySettings) return "";
    const baseUrl = 'https://qr.sepay.vn/img';
    const params = new URLSearchParams({
      acc: sepaySettings.account_number,
      bank: sepaySettings.bank_name,
      amount: amount.toString(),
      des: transactionCode
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const qrCodeUrl = generateQRUrl(totalAmount, registrationId);

  const handleVerifyPayment = async () => {
    setIsVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-event-payment', {
        body: { registration_id: registrationId },
      });

      if (error) throw error;

      if (data.verified) {
        toast({
          title: "Thanh toán thành công!",
          description: "Vé của bạn đã được tạo. Kiểm tra trang 'Vé của tôi'.",
        });
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
        navigate("/tickets");
      } else {
        toast({
          title: "Chưa xác nhận được thanh toán",
          description: data.message || "Vui lòng thử lại sau khi đã chuyển khoản.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể xác nhận thanh toán",
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Đã sao chép",
      description: `${label} đã được sao chép vào clipboard`,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Thanh toán
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Quét mã QR hoặc chuyển khoản theo thông tin bên dưới</p>
          </div>

          <div className="space-y-6">
            {/* Thông tin đơn hàng */}
            <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  Thông tin đơn hàng
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Người mua:</span>
                  <span className="font-medium">{userName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email:</span>
                  <span className="font-medium">{userEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Số lượng vé:</span>
                  <span className="font-medium">x{quantity}</span>
                </div>
                <div className="flex justify-between pt-2 border-t">
                  <span className="font-semibold">Tổng tiền:</span>
                  <span className="font-bold text-primary text-lg">{totalAmount.toLocaleString("vi-VN")} VNĐ</span>
                </div>
              </CardContent>
            </Card>

            {/* QR Code và thông tin chuyển khoản */}
            {sepaySettings && (
              <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <QrCode className="h-5 w-5 text-primary" />
                    Thông tin chuyển khoản
                  </CardTitle>
                  <CardDescription>
                    Quét mã QR hoặc chuyển khoản thủ công
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* QR Code */}
                  {qrCodeUrl && sepaySettings && (
                    <div className="flex justify-center p-4 bg-white rounded-lg">
                      <img 
                        src={qrCodeUrl} 
                        alt="QR Code thanh toán" 
                        className="w-full max-w-sm h-auto"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {/* Thông tin ngân hàng */}
                  <div className="space-y-3 p-4 bg-secondary/50 rounded-lg">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Ngân hàng</p>
                        <p className="font-medium">{sepaySettings.bank_name}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(sepaySettings.bank_name, "Tên ngân hàng")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Số tài khoản</p>
                        <p className="font-medium">{sepaySettings.account_number}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(sepaySettings.account_number, "Số tài khoản")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Chủ tài khoản</p>
                        <p className="font-medium">{sepaySettings.account_name}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(sepaySettings.account_name, "Tên chủ tài khoản")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Số tiền</p>
                        <p className="font-medium text-primary">{totalAmount.toLocaleString("vi-VN")} VNĐ</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(totalAmount.toString(), "Số tiền")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Nội dung chuyển khoản</p>
                        <p className="font-medium text-red-500">{registrationId}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(registrationId, "Nội dung")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground text-center">
                    ⚠️ Vui lòng nhập đúng nội dung chuyển khoản để hệ thống tự động xác nhận thanh toán
                  </p>

                  <Button 
                    onClick={handleVerifyPayment} 
                    className="w-full bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity"
                    disabled={isVerifying}
                    size="lg"
                  >
                    {isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                  </Button>

                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">
                      🔒 Thanh toán được bảo mật bởi SePay
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default EventCheckout;
