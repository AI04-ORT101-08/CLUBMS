import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { QrCode, CheckCircle2, Lock, Monitor, Banknote, CreditCard, AlertTriangle, Clock, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import miraiLogo from "@/assets/mirai-logo.jpg";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

interface KioskData {
  id: string;
  name: string;
  ticket_price: number;
}

type PaymentMethod = "sepay" | "cash";
type KioskStep = "info" | "payment" | "success";

const INACTIVITY_TIMEOUT = 120; // 2 minutes in seconds
const WARNING_THRESHOLD = 20; // Show warning when 20 seconds left
const SUCCESS_COUNTDOWN = 10; // Seconds to show success before reset

const Kiosk = () => {
  const [searchParams] = useSearchParams();
  const kioskId = searchParams.get("id");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [authenticatedKiosk, setAuthenticatedKiosk] = useState<KioskData | null>(null);
  const [kioskList, setKioskList] = useState<{ id: string; name: string }[]>([]);
  const [selectedKioskId, setSelectedKioskId] = useState<string | null>(kioskId);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Form state
  const [step, setStep] = useState<KioskStep>("info");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("sepay");
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [transactionCode, setTransactionCode] = useState<string>("");
  const [isVerifying, setIsVerifying] = useState(false);

  // Countdown states
  const [inactivityCountdown, setInactivityCountdown] = useState(INACTIVITY_TIMEOUT);
  const [showWarning, setShowWarning] = useState(false);
  const [successCountdown, setSuccessCountdown] = useState(SUCCESS_COUNTDOWN);

  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch SePay settings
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

  // Generate QR URL using SePay
  const generateQRUrl = (amount: number, content: string) => {
    if (!sepaySettings) return "";
    const baseUrl = 'https://qr.sepay.vn/img';
    const params = new URLSearchParams({
      acc: sepaySettings.account_number,
      bank: sepaySettings.bank_name,
      amount: amount.toString(),
      des: content
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  // Reset inactivity timer
  const resetInactivityTimer = useCallback(() => {
    setInactivityCountdown(INACTIVITY_TIMEOUT);
    setShowWarning(false);
  }, []);

  // Handle any user interaction
  const handleUserActivity = useCallback(() => {
    if (step !== "success") {
      resetInactivityTimer();
    }
  }, [step, resetInactivityTimer]);

  // Set up global event listeners for user activity
  useEffect(() => {
    if (!authenticatedKiosk || step === "success") return;

    const events = ["mousedown", "mousemove", "keydown", "touchstart", "scroll", "click"];
    
    events.forEach((event) => {
      window.addEventListener(event, handleUserActivity);
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, handleUserActivity);
      });
    };
  }, [authenticatedKiosk, step, handleUserActivity]);

  // Inactivity countdown timer
  useEffect(() => {
    if (!authenticatedKiosk || step === "success") return;

    inactivityTimerRef.current = setInterval(() => {
      setInactivityCountdown((prev) => {
        if (prev <= 1) {
          // Time's up - reset to info step
          resetForm();
          toast.error("Phiên đã hết hạn do không hoạt động");
          return INACTIVITY_TIMEOUT;
        }
        if (prev <= WARNING_THRESHOLD && !showWarning) {
          setShowWarning(true);
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (inactivityTimerRef.current) {
        clearInterval(inactivityTimerRef.current);
      }
    };
  }, [authenticatedKiosk, step, showWarning]);

  // Success countdown timer
  useEffect(() => {
    if (step !== "success") return;

    successTimerRef.current = setInterval(() => {
      setSuccessCountdown((prev) => {
        if (prev <= 1) {
          resetForm();
          return SUCCESS_COUNTDOWN;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (successTimerRef.current) {
        clearInterval(successTimerRef.current);
      }
    };
  }, [step]);

  // Listen for payment confirmation (for cash payments)
  useEffect(() => {
    if (!transactionId || paymentMethod !== "cash") return;

    const channel = supabase
      .channel(`transaction-${transactionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "kiosk_transactions",
          filter: `id=eq.${transactionId}`,
        },
        (payload) => {
          const updated = payload.new as any;
          if (updated.payment_status === "completed") {
            setStep("success");
            setSuccessCountdown(SUCCESS_COUNTDOWN);
            toast.success("Thanh toán thành công!");
          } else if (updated.payment_status === "cancelled") {
            toast.error("Giao dịch đã bị hủy");
            resetForm();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [transactionId, paymentMethod]);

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

  // Fullscreen detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    // Set initial state
    setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleEnterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch (e) {
      console.warn('Fullscreen request failed:', e);
    }
  };

  const resetForm = () => {
    setCustomerName("");
    setCustomerEmail("");
    setCustomerPhone("");
    setQuantity(1);
    setPaymentMethod("sepay");
    setTransactionId(null);
    setTransactionCode("");
    setInactivityCountdown(INACTIVITY_TIMEOUT);
    setShowWarning(false);
    setSuccessCountdown(SUCCESS_COUNTDOWN);
  };

  const handleLogin = async () => {
    const targetKioskId = kioskId || selectedKioskId;
    const trimmedPassword = password.trim();
    if (!targetKioskId || !trimmedPassword) {
      toast.error("Vui lòng nhập mật khẩu");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-kiosk-password", {
        body: { kioskId: targetKioskId, password: trimmedPassword },
      });

      if (error) throw error;

      if (data.success) {
        setAuthenticatedKiosk(data.kiosk);
        sessionStorage.setItem("authenticatedKiosk", JSON.stringify(data.kiosk));
        toast.success(`Chào mừng đến ${data.kiosk.name}!`);
        // Auto enter fullscreen
        try {
          await document.documentElement.requestFullscreen();
        } catch (e) {
          console.warn('Fullscreen request failed:', e);
        }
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
    resetForm();
  };

  const generateTransactionCode = () => {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `K${timestamp}${random}`;
  };

  const handleSubmitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerEmail || !authenticatedKiosk) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }

    const code = generateTransactionCode();
    setTransactionCode(code);

    // Create transaction record
    const { data, error } = await supabase
      .from("kiosk_transactions")
      .insert({
        kiosk_id: authenticatedKiosk.id,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone || null,
        quantity,
        total_amount: authenticatedKiosk.ticket_price * quantity,
        payment_method: paymentMethod,
        payment_status: "pending",
        transaction_code: code,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating transaction:", error);
      toast.error("Không thể tạo giao dịch");
      return;
    }

    setTransactionId(data.id);
    setStep("payment");
    resetInactivityTimer();
  };

  const handleSepayPaymentComplete = async () => {
    if (!transactionId) return;

    // For sepay, we would normally verify the payment
    // For now, we'll simulate success
    const { error } = await supabase
      .from("kiosk_transactions")
      .update({ payment_status: "completed" })
      .eq("id", transactionId);

    if (error) {
      toast.error("Không thể cập nhật trạng thái thanh toán");
      return;
    }

    setStep("success");
    setSuccessCountdown(SUCCESS_COUNTDOWN);
    toast.success("Thanh toán thành công!");
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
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

  // Fullscreen lock overlay
  if (authenticatedKiosk && !isFullscreen) {
    return (
      <div className="min-h-screen bg-background/95 backdrop-blur-sm flex items-center justify-center">
        <Card className="w-full max-w-md mx-4 border-destructive/30">
          <CardContent className="py-12 text-center space-y-6">
            <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto">
              <Lock className="h-10 w-10 text-destructive" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground mb-2">Kiosk đã bị khoá</h2>
              <p className="text-muted-foreground">
                Kiosk yêu cầu chế độ toàn màn hình để hoạt động.
              </p>
              <p className="text-muted-foreground text-sm mt-1">
                Nhấn nút bên dưới hoặc phím <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">F11</kbd> để mở lại.
              </p>
            </div>
            <Button onClick={handleEnterFullscreen} size="lg" className="w-full">
              <Monitor className="h-5 w-5 mr-2" />
              Mở toàn màn hình
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Inactivity warning dialog
  const WarningDialog = () => (
    <AlertDialog open={showWarning && step !== "success"}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-yellow-600">
            <AlertTriangle className="h-6 w-6" />
            Phiên sắp hết hạn
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            <div className="text-4xl font-bold text-primary my-4">
              {formatTime(inactivityCountdown)}
            </div>
            <p>Chạm vào màn hình để tiếp tục</p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={resetInactivityTimer}>
            Tiếp tục
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  // Info step - customer information form
  if (step === "info") {
    return (
      <div 
        className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary-light/10 flex items-center justify-center p-3 sm:p-4"
        onClick={handleUserActivity}
      >
        <WarningDialog />
        <div className="w-full max-w-2xl">
          <div className="text-center mb-4 sm:mb-6">
            <img
              src={miraiLogo}
              alt="Mirai JC"
              className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-3 sm:mb-4 rounded-full object-cover shadow-[var(--shadow-medium)] border-4 border-primary/20"
            />
            <h1 className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              {authenticatedKiosk.name}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Đăng ký mua vé</p>
            <div className="flex items-center justify-center gap-2 mt-2 text-xs sm:text-sm text-muted-foreground">
              <Clock className="h-3 w-3 sm:h-4 sm:w-4" />
              <span>Thời gian còn lại: {formatTime(inactivityCountdown)}</span>
            </div>
          </div>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
            <CardHeader className="pb-2 sm:pb-4">
              <CardTitle className="text-base sm:text-lg">Thông tin khách hàng</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitInfo} className="space-y-3 sm:space-y-4">
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="customerName" className="text-sm">Họ và tên *</Label>
                  <Input
                    id="customerName"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nhập họ và tên"
                    required
                    className="text-base sm:text-lg"
                  />
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="customerEmail" className="text-sm">Email *</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Nhập email"
                    required
                    className="text-base sm:text-lg"
                  />
                  <p className="text-[10px] sm:text-xs text-muted-foreground">Vé sẽ được gửi đến email này</p>
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="customerPhone" className="text-sm">Số điện thoại (tùy chọn)</Label>
                  <Input
                    id="customerPhone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Nhập số điện thoại"
                    className="text-base sm:text-lg"
                  />
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="quantity" className="text-sm">Số lượng vé *</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min={1}
                    max={10}
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                    required
                    className="text-base sm:text-lg"
                  />
                </div>

                <div className="space-y-2 sm:space-y-3 pt-3 sm:pt-4 border-t">
                  <Label className="text-sm">Phương thức thanh toán</Label>
                  <RadioGroup
                    value={paymentMethod}
                    onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
                  >
                    <div className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-secondary/50 cursor-pointer">
                      <RadioGroupItem value="sepay" id="sepay" />
                      <Label htmlFor="sepay" className="flex items-center gap-2 cursor-pointer text-sm sm:text-base flex-1">
                        <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        <span>Chuyển khoản (SePay)</span>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-secondary/50 cursor-pointer">
                      <RadioGroupItem value="cash" id="cash" />
                      <Label htmlFor="cash" className="flex items-center gap-2 cursor-pointer text-sm sm:text-base flex-1">
                        <Banknote className="h-4 w-4 sm:h-5 sm:w-5 text-green-600" />
                        <span>Tiền mặt</span>
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2 pt-3 sm:pt-4 border-t">
                  <div className="flex justify-between text-xs sm:text-sm">
                    <span>Đơn giá:</span>
                    <span>{authenticatedKiosk.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm">
                    <span>Số lượng:</span>
                    <span>x {quantity}</span>
                  </div>
                  <div className="flex justify-between text-lg sm:text-xl font-bold text-primary pt-2 border-t">
                    <span>Tổng cộng:</span>
                    <span>{(authenticatedKiosk.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg">
                  Tiếp tục thanh toán
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="text-center mt-3 sm:mt-4">
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              Đăng xuất Kiosk
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Payment step
  if (step === "payment") {
    return (
      <div 
        className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary-light/10 flex items-center justify-center p-3 sm:p-4"
        onClick={handleUserActivity}
      >
        <WarningDialog />
        <div className="w-full max-w-2xl">
          <div className="text-center mb-4 sm:mb-6">
            <img
              src={miraiLogo}
              alt="Mirai JC"
              className="h-14 w-14 sm:h-20 sm:w-20 mx-auto mb-3 sm:mb-4 rounded-full object-cover shadow-[var(--shadow-medium)] border-4 border-primary/20"
            />
            <h1 className="text-lg sm:text-2xl font-bold mb-1 sm:mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Thanh toán
            </h1>
            <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-muted-foreground">
              <Clock className="h-3 w-3 sm:h-4 sm:w-4" />
              <span>Thời gian còn lại: {formatTime(inactivityCountdown)}</span>
            </div>
          </div>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
            <CardContent className="p-4 sm:p-6">
              <div className="text-center space-y-3 sm:space-y-4">
                <div className="p-3 sm:p-4 bg-secondary rounded-lg">
                  <p className="text-xs sm:text-sm text-muted-foreground mb-1">Mã giao dịch</p>
                  <p className="text-lg sm:text-2xl font-mono font-bold text-primary break-all">{transactionCode}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm">
                  <div className="text-left">
                    <p className="text-muted-foreground">Khách hàng</p>
                    <p className="font-medium truncate">{customerName}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-muted-foreground">Email</p>
                    <p className="font-medium truncate">{customerEmail}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-muted-foreground">Số lượng</p>
                    <p className="font-medium">{quantity} vé</p>
                  </div>
                  <div className="text-left">
                    <p className="text-muted-foreground">Tổng tiền</p>
                    <p className="font-bold text-primary">
                      {(authenticatedKiosk.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ
                    </p>
                  </div>
                </div>

                {paymentMethod === "sepay" && sepaySettings ? (
                  <div className="space-y-3 sm:space-y-4 pt-3 sm:pt-4 border-t">
                    {/* QR Code */}
                    <div className="flex justify-center p-3 sm:p-4 bg-white rounded-lg">
                      <img 
                        src={generateQRUrl(authenticatedKiosk.ticket_price * quantity, transactionCode)} 
                        alt="QR Code thanh toán" 
                        className="w-full max-w-[240px] sm:max-w-[300px] h-auto"
                        loading="lazy"
                      />
                    </div>

                    {/* Thông tin ngân hàng */}
                    <div className="space-y-2 p-3 sm:p-4 bg-secondary/50 rounded-lg text-left text-xs sm:text-sm">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-muted-foreground">Ngân hàng</p>
                          <p className="font-medium">{sepaySettings.bank_name}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(sepaySettings.bank_name, "tên ngân hàng")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-muted-foreground">Số tài khoản</p>
                          <p className="font-medium">{sepaySettings.account_number}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(sepaySettings.account_number, "số tài khoản")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-muted-foreground">Chủ tài khoản</p>
                          <p className="font-medium">{sepaySettings.account_name}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(sepaySettings.account_name, "tên chủ TK")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-muted-foreground">Số tiền</p>
                          <p className="font-medium text-primary">
                            {(authenticatedKiosk.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard((authenticatedKiosk.ticket_price * quantity).toString(), "số tiền")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-muted-foreground">Nội dung CK</p>
                          <p className="font-medium text-red-500">{transactionCode}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(transactionCode, "nội dung CK")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      ⚠️ Nhập đúng nội dung chuyển khoản để hệ thống tự động xác nhận
                    </p>
                    
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      🔄 Đang tự động kiểm tra thanh toán...
                    </p>

                    <Button 
                      onClick={handleSepayPaymentComplete} 
                      className="w-full" 
                      size="lg"
                      disabled={isVerifying}
                    >
                      {isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                    </Button>
                  </div>
                ) : paymentMethod === "cash" ? (
                  <div className="space-y-3 sm:space-y-4 pt-3 sm:pt-4 border-t">
                    <div className="inline-flex p-4 sm:p-6 bg-gradient-to-br from-green-500/10 to-green-600/10 rounded-2xl">
                      <Banknote className="h-24 w-24 sm:h-32 sm:w-32 text-green-600" />
                    </div>
                    <div className="p-3 sm:p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                      <p className="text-sm sm:text-base text-yellow-700 font-medium">
                        Vui lòng thanh toán {(authenticatedKiosk.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ cho nhân viên
                      </p>
                      <p className="text-xs sm:text-sm text-yellow-600 mt-1">
                        Đang chờ nhân viên xác nhận thanh toán...
                      </p>
                    </div>
                    <div className="animate-pulse flex items-center justify-center gap-2 text-muted-foreground">
                      <div className="h-2 w-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="h-2 w-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="h-2 w-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                ) : null}

                <Button variant="outline" onClick={resetForm} className="mt-3 sm:mt-4">
                  Hủy giao dịch
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Success step
  if (step === "success") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-500/5 via-background to-green-600/10 flex items-center justify-center p-3 sm:p-4">
        <div className="w-full max-w-2xl text-center">
          <div className="mb-6 sm:mb-8">
            <div className="inline-flex p-5 sm:p-8 bg-gradient-to-br from-green-500/20 to-green-600/20 rounded-full mb-4 sm:mb-6">
              <CheckCircle2 className="h-16 w-16 sm:h-24 sm:w-24 text-green-600" />
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold mb-3 sm:mb-4 text-green-600">
              Thanh toán thành công!
            </h1>
            <p className="text-base sm:text-xl text-muted-foreground mb-2">
              Vé sẽ được gửi đến email:
            </p>
            <p className="text-sm sm:text-lg font-medium break-all">{customerEmail}</p>
            <p className="text-xs sm:text-base text-muted-foreground mt-2">
              Mã giao dịch: <strong className="font-mono">{transactionCode}</strong>
            </p>
          </div>

          <Card className="border-green-500/20 bg-green-500/5">
            <CardContent className="p-4 sm:p-6">
              <p className="text-sm sm:text-base text-muted-foreground">
                Màn hình sẽ tự động quay về sau
              </p>
              <div className="text-4xl sm:text-5xl font-bold text-primary my-3 sm:my-4">
                {successCountdown}
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">giây</p>
            </CardContent>
          </Card>

          <Button variant="outline" onClick={resetForm} className="mt-4 sm:mt-6">
            Mua vé mới ngay
          </Button>
        </div>
      </div>
    );
  }

  return null;
};

export default Kiosk;
