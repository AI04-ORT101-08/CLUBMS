import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QrCode, CheckCircle2, Copy, Clock, AlertTriangle, ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";
import { PaymentSuccessDialog } from "@/components/PaymentSuccessDialog";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

const PAYMENT_TIMEOUT_SECONDS = 5 * 60;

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
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;
  const [isVerifying, setIsVerifying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(PAYMENT_TIMEOUT_SECONDS);
  const [isExpired, setIsExpired] = useState(false);
  const [startTime] = useState(() => Date.now());
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();

  const state = location.state as LocationState;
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
    if (isExpired || !registrationId) return false;
    try {
      const { data, error } = await supabase.functions.invoke('verify-event-payment', {
        body: { registration_id: registrationId },
      });
      if (error) throw error;
      if (data?.verified) {
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
        setShowSuccessDialog(true);
        return true;
      }
      return false;
    } catch (error: any) {
      if (showToast) {
        toast({
          title: "Lỗi xác thực",
          description: error.message || "Không thể kết nối với hệ thống thanh toán",
          variant: "destructive",
        });
      }
      return false;
    }
  }, [isExpired, registrationId, queryClient, toast]);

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

  useEffect(() => {
    if (!registrationId) return;
    registerPayment(registrationId, "event", { registrationId });
    markActive(registrationId);
    return () => { markInactive(registrationId); };
  }, [registrationId, registerPayment, markActive, markInactive]);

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

  if (!state?.registrationId) {
    navigate("/payment");
    return null;
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleVerifyPayment = async () => {
    if (isExpired) {
      toast({ title: "Hết thời gian", description: "Phiên thanh toán đã hết hạn. Vui lòng đăng ký lại.", variant: "destructive" });
      return;
    }
    setIsVerifying(true);
    const verified = await verifyPayment(false);
    if (!verified) {
      toast({ title: "Chưa xác nhận được thanh toán", description: "Vui lòng thử lại sau khi đã chuyển khoản.", variant: "destructive" });
    }
    setIsVerifying(false);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Đã sao chép", description: `${label} đã được sao chép vào clipboard` });
  };

  const CopyBtn = ({ text, label }: { text: string; label: string }) => (
    <button
      onClick={() => copyToClipboard(text, label)}
      className="p-1.5 rounded-lg hover:bg-white/15 text-white/50 hover:text-white transition-colors"
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  );

  return (
    <div
      className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />

      <PaymentSuccessDialog
        open={showSuccessDialog}
        onOpenChange={setShowSuccessDialog}
        userName={userName}
        userEmail={userEmail}
        quantity={quantity}
        totalAmount={totalAmount}
        transactionCode={registrationId}
      />

      <div className="relative z-10 flex-1 flex flex-col">
        {/* Header */}
        <div className="container mx-auto px-4 pt-6 sm:pt-8">
          <button
            onClick={() => navigate("/payment")}
            className="group h-10 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white hover:bg-white/25 active:scale-95 transition-all duration-300 px-4 gap-2 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Quay lại</span>
          </button>
        </div>

        {/* Title - compact */}
        <div className="text-center mb-4 sm:mb-6 px-4">
          <img
            src={miraiLogo}
            alt="Mirai JC"
            className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-2 rounded-full object-cover shadow-2xl ring-2 ring-white/20"
          />
          <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-white drop-shadow-lg">Thanh toán</h1>
          <p className="text-xs sm:text-sm text-white/70">Quét mã QR hoặc chuyển khoản theo thông tin bên dưới</p>
        </div>

        {/* Content - horizontal on desktop */}
        <div className="container mx-auto px-4 pb-20 flex-1">
          <div className="max-w-5xl mx-auto">
            {/* Timer */}
            <div className={`rounded-xl backdrop-blur-md border shadow-lg mb-4 p-3 flex items-center justify-center gap-3 ${
              isExpired
                ? 'bg-red-500/20 border-red-500/40'
                : timeLeft <= 60
                ? 'bg-yellow-500/20 border-yellow-500/40'
                : 'bg-white/10 border-white/20'
            }`}>
              {isExpired ? (
                <AlertTriangle className="h-5 w-5 text-red-400" />
              ) : (
                <Clock className={`h-5 w-5 ${timeLeft <= 60 ? 'text-yellow-400 animate-pulse' : 'text-white/70'}`} />
              )}
              <span className={`text-xl font-bold font-mono ${isExpired ? 'text-red-400' : timeLeft <= 60 ? 'text-yellow-400' : 'text-white'}`}>
                {isExpired ? 'Hết hạn' : formatTime(timeLeft)}
              </span>
              <span className="text-xs text-white/50">
                {isExpired ? 'Vui lòng đăng ký lại' : '🔄 Đang tự động kiểm tra...'}
              </span>
            </div>

            {/* Main layout: horizontal on desktop */}
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Left: QR Code */}
              {sepaySettings && qrCodeUrl && (
                <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-lg p-4 lg:w-80 shrink-0">
                  <div className="bg-white rounded-lg p-3 mb-3">
                    <img src={qrCodeUrl} alt="QR Code thanh toán" className="w-full h-auto" loading="lazy" />
                  </div>
                  <p className="text-xs text-white/50 text-center">🔒 Bảo mật bởi SePay</p>
                </div>
              )}

              {/* Right: Order info + Bank info + Actions */}
              <div className="flex-1 space-y-4">
                {/* Order info */}
                <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-lg p-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Đơn hàng
                  </h3>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-white/70">
                      <span>Người mua:</span>
                      <span className="font-medium text-white">{userName}</span>
                    </div>
                    <div className="flex justify-between text-white/70">
                      <span>Email:</span>
                      <span className="font-medium text-white text-xs">{userEmail}</span>
                    </div>
                    <div className="flex justify-between text-white/70">
                      <span>Số lượng:</span>
                      <span className="font-medium text-white">x{quantity}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-white/10">
                      <span className="font-semibold text-white">Tổng tiền:</span>
                      <span className="font-bold text-white text-lg">{totalAmount.toLocaleString("vi-VN")} VNĐ</span>
                    </div>
                  </div>
                </div>

                {/* Bank info */}
                {sepaySettings && (
                  <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-lg p-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                      <QrCode className="h-4 w-4 text-primary" />
                      Chuyển khoản
                    </h3>
                    <div className="space-y-2 text-sm">
                      {[
                        { label: "Ngân hàng", value: sepaySettings.bank_name, key: "bank" },
                        { label: "Số TK", value: sepaySettings.account_number, key: "acc" },
                        { label: "Chủ TK", value: sepaySettings.account_name, key: "name" },
                        { label: "Số tiền", value: `${totalAmount.toLocaleString("vi-VN")} VNĐ`, rawValue: totalAmount.toString(), key: "amount" },
                      ].map((item) => (
                        <div key={item.key} className="flex items-center justify-between">
                          <span className="text-white/60 text-xs">{item.label}</span>
                          <div className="flex items-center gap-1">
                            <span className="font-medium text-white text-xs">{item.value}</span>
                            <CopyBtn text={item.rawValue || item.value} label={item.label} />
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between pt-1 border-t border-white/10">
                        <span className="text-white/60 text-xs">Nội dung CK</span>
                        <div className="flex items-center gap-1">
                          <span className="font-medium text-red-400 text-xs truncate max-w-[180px]">{registrationId}</span>
                          <CopyBtn text={registrationId} label="Nội dung" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-yellow-400/80 mt-2">⚠️ Nhập đúng nội dung CK để tự động xác nhận</p>
                  </div>
                )}

                {/* Actions */}
                <div className="space-y-2">
                  <Button
                    onClick={handleVerifyPayment}
                    className="w-full !bg-primary/50 text-white hover:!bg-primary/65 backdrop-blur-sm border border-primary/30 font-semibold"
                    disabled={isVerifying || isExpired}
                    size="lg"
                  >
                    {isExpired ? "Hết thời gian thanh toán" : isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                  </Button>
                  {isExpired && (
                    <Button
                      onClick={() => navigate("/payment")}
                      className="w-full bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm border border-white/20"
                      size="lg"
                    >
                      Quay lại đăng ký
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventCheckout;
