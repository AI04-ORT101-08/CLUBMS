import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QrCode, CheckCircle2, Copy, Clock, AlertTriangle, ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";
import { PaymentSuccessDialog } from "@/components/PaymentSuccessDialog";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

const PAYMENT_TIMEOUT_SECONDS = 5 * 60;

interface LocationState {
  registrationId: string;
  userName: string;
  userEmail: string;
  quantity: number;
  totalAmount: number;
  isMember: boolean;
  fptStudentInfo?: {
    mssv?: string;
    className?: string;
    khoa?: string;
  };
}

const EventCheckout = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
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
  const isMember = state?.isMember ?? false;
  const fptStudentInfo = state?.fptStudentInfo;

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

  // Check payment status directly in DB (manual admin confirmation, no SePay API required)
  const verifyPayment = useCallback(async (showToast = true) => {
    if (isExpired || !registrationId) return false;
    try {
      const { data, error } = await supabase
        .from("event_registrations")
        .select("payment_status")
        .eq("id", registrationId)
        .maybeSingle();
      if (error) throw error;
      if (data?.payment_status === "completed") {
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
        setShowSuccessDialog(true);
        return true;
      }
      return false;
    } catch (error: any) {
      if (showToast) {
        toast({
          title: "Lỗi kiểm tra trạng thái",
          description: error.message || "Không thể kiểm tra trạng thái đơn hàng",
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
    registerPayment(registrationId, "event", { 
      registrationId, 
      userName, 
      amount: totalAmount, 
      createdAt: Date.now(),
      isMember,
    });
    markActive(registrationId);
    return () => { markInactive(registrationId); };
  }, [registrationId, registerPayment, markActive, markInactive]);

  useEffect(() => {
    if (isExpired || !registrationId) return;
    const pollInterval = setInterval(async () => {
      const verified = await verifyPayment(false);
      if (verified) {
        removePayment(registrationId);
        clearInterval(pollInterval);
      }
    }, 5000);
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
      toast({ title: "Chờ Admin xác nhận", description: "Đơn hàng đã được ghi nhận. Sau khi chuyển khoản, vui lòng chờ Admin xác nhận để nhận vé." });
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
      className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  );

  return (
    <div
      className="min-h-screen flex flex-col relative bg-background text-foreground -mb-16"
    >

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
        {/* Compact header: back button + title + timer in one row */}
        <div className="container mx-auto px-4 pt-4 sm:pt-6">
          <div className="flex items-center gap-3 mb-3">
            <button
              onClick={() => navigate("/payment")}
              className="h-9 rounded-full bg-secondary  border border-border flex items-center text-foreground hover:bg-white/25 active:scale-95 transition-all duration-300 px-3 gap-2 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium hidden sm:inline">Quay lại</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground ">Thanh toán</h1>
              <p className="text-xs text-muted-foreground truncate">Quét mã QR hoặc chuyển khoản</p>
            </div>
            {/* Timer inline */}
            <div className={`rounded-full  border px-3 py-1.5 flex items-center gap-2 shrink-0 ${
              isExpired
                ? 'bg-red-500/20 border-red-500/40'
                : timeLeft <= 60
                ? 'bg-yellow-500/20 border-yellow-500/40'
                : 'bg-card border-border'
            }`}>
              {isExpired ? (
                <AlertTriangle className="h-4 w-4 text-destructive" />
              ) : (
                <Clock className={`h-4 w-4 ${timeLeft <= 60 ? 'text-warning animate-pulse' : 'text-muted-foreground'}`} />
              )}
              <span className={`text-lg font-bold font-mono ${isExpired ? 'text-destructive' : timeLeft <= 60 ? 'text-warning' : 'text-foreground'}`}>
                {isExpired ? '0:00' : formatTime(timeLeft)}
              </span>
            </div>
          </div>
          {!isExpired && (
            <p className="text-xs text-muted-foreground text-right mb-2">⏳ Chờ xác nhận thanh toán từ Admin</p>
          )}
        </div>

        {/* Content */}
        <div className="container mx-auto px-4 pb-20 flex-1">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Left: QR Code */}
              {sepaySettings && qrCodeUrl && (
                <div className="rounded-lg bg-card  border border-border shadow-sm p-3 lg:w-72 shrink-0 self-start space-y-3">
                  <div className="bg-white rounded-lg p-2">
                    <img src={qrCodeUrl} alt="QR Code thanh toán" className="w-full h-auto" loading="lazy" />
                  </div>
                  <p className="text-xs text-muted-foreground text-center">🔒 Bảo mật bởi SePay</p>
                  {/* Actions under QR */}
                  <Button
                    onClick={handleVerifyPayment}
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90  border border-primary/30 font-semibold"
                    disabled={isVerifying || isExpired}
                  >
                    {isExpired ? "Hết thời gian" : isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                  </Button>
                  {isExpired && (
                    <Button
                      onClick={() => navigate("/payment")}
                      className="w-full bg-card text-foreground hover:bg-accent  border border-border"
                    >
                      Quay lại đăng ký
                    </Button>
                  )}
                </div>
              )}

              {/* Right: Combined info */}
              <div className="flex-1">
                <div className="rounded-lg bg-card  border border-border shadow-sm p-4">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    Đơn hàng
                  </h3>
                  <div className="space-y-1 text-sm mb-3">
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Người mua:</span>
                      <span className="font-medium text-foreground">{userName}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Email:</span>
                      <span className="font-medium text-foreground text-xs break-all text-right">{userEmail}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <span>Số lượng:</span>
                      <span className="font-medium text-foreground">x{quantity}</span>
                    </div>
                      {fptStudentInfo?.mssv && (
                        <div className="flex justify-between gap-3 text-muted-foreground gap-3">
                          <span>SV FPT:</span>
                          <span className="font-medium text-foreground text-right">
                            {fptStudentInfo.mssv}
                            {fptStudentInfo.className ? ` • ${fptStudentInfo.className}` : ""}
                            {fptStudentInfo.khoa ? ` • ${fptStudentInfo.khoa}` : ""}
                          </span>
                        </div>
                      )}
                    <div className="flex justify-between pt-1.5 border-t border-border">
                      <span className="font-semibold text-foreground">Tổng tiền:</span>
                      <span className="font-bold text-foreground">{totalAmount.toLocaleString("vi-VN")} VNĐ</span>
                    </div>
                  </div>

                  {sepaySettings && (
                    <div className="border-t border-border pt-3 mt-3">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-2">
                        <QrCode className="h-4 w-4 text-primary" />
                        Chuyển khoản
                      </h3>
                      <div className="space-y-1.5 text-sm">
                        {[
                          { label: "Ngân hàng", value: sepaySettings.bank_name, key: "bank" },
                          { label: "Số TK", value: sepaySettings.account_number, key: "acc" },
                          { label: "Chủ TK", value: sepaySettings.account_name, key: "name" },
                          { label: "Số tiền", value: `${totalAmount.toLocaleString("vi-VN")} VNĐ`, rawValue: totalAmount.toString(), key: "amount" },
                        ].map((item) => (
                          <div key={item.key} className="flex items-center justify-between">
                            <span className="text-muted-foreground text-xs">{item.label}</span>
                            <div className="flex items-center gap-1">
                              <span className="font-medium text-foreground text-xs break-all text-right">{item.value}</span>
                              <CopyBtn text={item.rawValue || item.value} label={item.label} />
                            </div>
                          </div>
                        ))}
                        <div className="flex items-center justify-between pt-1 border-t border-border">
                          <span className="text-muted-foreground text-xs">Nội dung CK</span>
                          <span className="font-medium text-destructive text-xs truncate max-w-[180px] ">
                            {registrationId.length > 6
                              ? `${registrationId.slice(0, 3)} ${"x".repeat(Math.max(registrationId.length - 6, 4))} ${registrationId.slice(-3)}`
                              : registrationId}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-warning mt-2">⚠️ Vui lòng quét mã QR để chuyển khoản. Không hỗ trợ chuyển khoản thủ công.</p>
                    </div>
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
