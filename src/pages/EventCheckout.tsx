import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QrCode, CheckCircle2, Copy, Clock, AlertTriangle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";
import { PaymentSuccessDialog } from "@/components/PaymentSuccessDialog";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

const PAYMENT_TIMEOUT_SECONDS = 5 * 60; // 5 minutes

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
  const [timeLeft, setTimeLeft] = useState(PAYMENT_TIMEOUT_SECONDS);
  const [isExpired, setIsExpired] = useState(false);
  const [startTime] = useState(() => Date.now());
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();

  const state = location.state as LocationState;

  // Check if state is valid before using hooks
  const registrationId = state?.registrationId || "";
  const userName = state?.userName || "";
  const userEmail = state?.userEmail || "";
  const quantity = state?.quantity || 0;
  const totalAmount = state?.totalAmount || 0;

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

  // Verify payment function
  const verifyPayment = useCallback(async (showToast = true) => {
    if (isExpired || !registrationId) {
      console.log('Skipping verification - expired or no registration ID');
      return false;
    }
    
    console.log('Starting payment verification for:', registrationId);
    
    try {
      const { data, error } = await supabase.functions.invoke('verify-event-payment', {
        body: { registration_id: registrationId },
      });

      console.log('Verification response:', { data, error });

      if (error) {
        console.error('Edge function error:', error);
        throw error;
      }

      if (data?.verified) {
        console.log('✅ Payment verified! Opening success dialog...');
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
        
        // Show success dialog instead of immediate redirect
        setShowSuccessDialog(true);
        
        return true;
      } else {
        console.log('Payment not verified yet:', data?.message);
      }
      return false;
    } catch (error: any) {
      console.error('Error verifying payment:', error);
      if (showToast) {
        toast({
          title: "Lỗi xác thực",
          description: error.message || "Không thể kết nối với hệ thống thanh toán",
          variant: "destructive",
        });
      }
      return false;
    }
  }, [isExpired, registrationId, queryClient, navigate, toast]);

  // Countdown timer
  useEffect(() => {
    if (isExpired || !registrationId) return;

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = PAYMENT_TIMEOUT_SECONDS - elapsed;
      
      if (remaining <= 0) {
        setTimeLeft(0);
        setIsExpired(true);
        clearInterval(interval);
        toast({
          title: "Hết thời gian thanh toán",
          description: "Phiên thanh toán đã hết hạn. Vui lòng đăng ký lại.",
          variant: "destructive",
        });
      } else {
        setTimeLeft(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime, isExpired, registrationId, toast]);

  // Register with background payment verifier and manage active state
  useEffect(() => {
    if (!registrationId) return;
    registerPayment(registrationId, "event", { registrationId });
    markActive(registrationId);
    return () => {
      markInactive(registrationId);
    };
  }, [registrationId, registerPayment, markActive, markInactive]);

  // Auto polling every 3 seconds (while on page)
  useEffect(() => {
    if (isExpired || !registrationId) return;

    const pollInterval = setInterval(async () => {
      const verified = await verifyPayment(true);
      if (verified) {
        removePayment(registrationId);
        clearInterval(pollInterval);
      }
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [verifyPayment, isExpired, registrationId, removePayment]);

  // Redirect if no state
  if (!state?.registrationId) {
    navigate("/payment");
    return null;
  }

  // Format time for display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleVerifyPayment = async () => {
    if (isExpired) {
      toast({
        title: "Hết thời gian",
        description: "Phiên thanh toán đã hết hạn. Vui lòng đăng ký lại.",
        variant: "destructive",
      });
      return;
    }
    
    setIsVerifying(true);
    const verified = await verifyPayment(false);
    
    if (!verified) {
      toast({
        title: "Chưa xác nhận được thanh toán",
        description: "Vui lòng thử lại sau khi đã chuyển khoản.",
        variant: "destructive",
      });
    }
    setIsVerifying(false);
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
      
      <PaymentSuccessDialog
        open={showSuccessDialog}
        onOpenChange={setShowSuccessDialog}
        userName={userName}
        userEmail={userEmail}
        quantity={quantity}
        totalAmount={totalAmount}
        transactionCode={registrationId}
      />
      
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Thanh toán
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Quét mã QR hoặc chuyển khoản theo thông tin bên dưới</p>
          </div>

          {/* Countdown Timer */}
          <Card className={`border-2 ${isExpired ? 'border-destructive bg-destructive/10' : timeLeft <= 60 ? 'border-yellow-500 bg-yellow-500/10' : 'border-primary/20'}`}>
            <CardContent className="py-4">
              <div className="flex items-center justify-center gap-3">
                {isExpired ? (
                  <AlertTriangle className="h-6 w-6 text-destructive" />
                ) : (
                  <Clock className={`h-6 w-6 ${timeLeft <= 60 ? 'text-yellow-500 animate-pulse' : 'text-primary'}`} />
                )}
                <div className="text-center">
                  <p className={`text-2xl font-bold font-mono ${isExpired ? 'text-destructive' : timeLeft <= 60 ? 'text-yellow-500' : 'text-primary'}`}>
                    {isExpired ? 'Hết hạn' : formatTime(timeLeft)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isExpired ? 'Vui lòng đăng ký lại' : 'Thời gian còn lại để thanh toán'}
                  </p>
                </div>
              </div>
              {!isExpired && (
                <p className="text-xs text-center text-muted-foreground mt-2">
                  🔄 Đang tự động kiểm tra thanh toán...
                </p>
              )}
            </CardContent>
          </Card>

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
                    disabled={isVerifying || isExpired}
                    size="lg"
                  >
                    {isExpired ? "Hết thời gian thanh toán" : isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                  </Button>
                  
                  {isExpired && (
                    <Button 
                      onClick={() => navigate("/payment")}
                      variant="outline"
                      className="w-full"
                      size="lg"
                    >
                      Quay lại đăng ký
                    </Button>
                  )}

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
