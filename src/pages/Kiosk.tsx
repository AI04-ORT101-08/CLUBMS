import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { QrCode, CheckCircle2, Lock, Monitor, Banknote, CreditCard, AlertTriangle, Clock, Copy, Calendar, MapPin, Ticket } from "lucide-react";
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
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface KioskData {
  id: string; // event id
  name: string; // event title
  ticket_price: number;
  allow_sepay?: boolean;
  allow_cash?: boolean;
  thumbnail_url?: string | null;
  event_date?: string | null;
  location?: string | null;
}

type PaymentMethod = "sepay" | "cash";
type KioskStep = "info" | "payment" | "success";

const INACTIVITY_TIMEOUT = 120;
const WARNING_THRESHOLD = 20;
const SUCCESS_COUNTDOWN = 10;

const Kiosk = () => {
  const { eventId: paramEventId } = useParams<{ eventId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  // Support legacy ?id=... and new /:eventId
  const eventId = paramEventId || searchParams.get("id") || searchParams.get("eventId");

  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [authenticatedKiosk, setAuthenticatedKiosk] = useState<KioskData | null>(null);
  const [eventList, setEventList] = useState<{ id: string; title: string; thumbnail_url?: string | null }[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(eventId);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [step, setStep] = useState<KioskStep>("info");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("sepay");
  const [registrationId, setRegistrationId] = useState<string | null>(null);
  const [transactionCode, setTransactionCode] = useState<string>("");

  const [inactivityCountdown, setInactivityCountdown] = useState(INACTIVITY_TIMEOUT);
  const [showWarning, setShowWarning] = useState(false);
  const [successCountdown, setSuccessCountdown] = useState(SUCCESS_COUNTDOWN);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [logoutPassword, setLogoutPassword] = useState("");
  const [isVerifyingLogout, setIsVerifyingLogout] = useState(false);

  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Generate a stable device ID for this kiosk browser
  const getDeviceId = useCallback(() => {
    let id = localStorage.getItem("kiosk_device_id");
    if (!id) {
      id = "KIOSK-" + Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem("kiosk_device_id", id);
    }
    return id;
  }, []);

  // Register/heartbeat kiosk session
  const upsertKioskSession = useCallback(async (evtId: string) => {
    const deviceId = getDeviceId();
    let ip = "";
    try {
      const res = await fetch("https://api.ipify.org?format=json");
      const j = await res.json();
      ip = j.ip || "";
    } catch {}
    await supabase.from("kiosk_sessions" as any).upsert(
      {
        event_id: evtId,
        device_id: deviceId,
        ip_address: ip,
        device_info: navigator.userAgent.substring(0, 200),
        last_heartbeat: new Date().toISOString(),
        is_active: true,
      } as any,
      { onConflict: "event_id,device_id" }
    );
  }, [getDeviceId]);

  // Deactivate kiosk session
  const deactivateKioskSession = useCallback(async (evtId: string) => {
    const deviceId = getDeviceId();
    await (supabase.from("kiosk_sessions" as any) as any)
      .update({ is_active: false, last_heartbeat: new Date().toISOString() })
      .eq("event_id", evtId)
      .eq("device_id", deviceId);
  }, [getDeviceId]);

  // Resume heartbeat on mount if already authenticated, cleanup on unmount
  useEffect(() => {
    const stored = sessionStorage.getItem("authenticatedKiosk");
    if (stored) {
      try {
        const k = JSON.parse(stored);
        if (k?.id) {
          upsertKioskSession(k.id);
          heartbeatRef.current = setInterval(() => upsertKioskSession(k.id), 30000);
        }
      } catch {}
    }
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, [upsertKioskSession]);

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
          bank_id: "970422",
        };
      }
      return data.value as { account_number: string; account_name: string; bank_name: string; bank_id?: string };
    },
  });

  const generateQRUrl = (amount: number, content: string) => {
    if (!sepaySettings) return "";
    const baseUrl = "https://qr.sepay.vn/img";
    const params = new URLSearchParams({
      acc: sepaySettings.account_number,
      bank: sepaySettings.bank_name,
      amount: amount.toString(),
      des: content,
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const resetInactivityTimer = useCallback(() => {
    setInactivityCountdown(INACTIVITY_TIMEOUT);
    setShowWarning(false);
  }, []);

  const handleUserActivity = useCallback(() => {
    if (step !== "success") resetInactivityTimer();
  }, [step, resetInactivityTimer]);

  useEffect(() => {
    if (!authenticatedKiosk || step === "success") return;
    const events = ["mousedown", "mousemove", "keydown", "touchstart", "scroll", "click"];
    events.forEach((e) => window.addEventListener(e, handleUserActivity));
    return () => events.forEach((e) => window.removeEventListener(e, handleUserActivity));
  }, [authenticatedKiosk, step, handleUserActivity]);

  useEffect(() => {
    if (!authenticatedKiosk || step === "success") return;
    // On the info step, only count down when the user has started entering info.
    // Empty form = no countdown (kiosk idle, waiting for customer).
    if (step === "info") {
      const hasInfo =
        customerName.trim() !== "" ||
        customerEmail.trim() !== "" ||
        customerPhone.trim() !== "";
      if (!hasInfo) {
        setInactivityCountdown(INACTIVITY_TIMEOUT);
        setShowWarning(false);
        return;
      }
    }
    inactivityTimerRef.current = setInterval(() => {
      setInactivityCountdown((prev) => {
        if (prev <= 1) {
          resetForm();
          toast.error("Phiên đã hết hạn do không hoạt động");
          return INACTIVITY_TIMEOUT;
        }
        if (prev <= WARNING_THRESHOLD && !showWarning) setShowWarning(true);
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (inactivityTimerRef.current) clearInterval(inactivityTimerRef.current);
    };
  }, [authenticatedKiosk, step, showWarning, customerName, customerEmail, customerPhone]);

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
      if (successTimerRef.current) clearInterval(successTimerRef.current);
    };
  }, [step]);

  // Realtime: cash payment confirmation by admin
  useEffect(() => {
    if (!registrationId || paymentMethod !== "cash") return;
    const channel = supabase
      .channel(`kiosk-reg-${registrationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "event_registrations",
          filter: `id=eq.${registrationId}`,
        },
        async (payload) => {
          const updated = payload.new as any;
          if (updated.payment_status === "completed") {
            await ensureTickets(registrationId);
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
  }, [registrationId, paymentMethod]);

  // Restore session
  useEffect(() => {
    const stored = sessionStorage.getItem("authenticatedKiosk");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (eventId && parsed.id === eventId) setAuthenticatedKiosk(parsed);
        else if (!eventId && parsed) setAuthenticatedKiosk(parsed);
      } catch {}
    }
  }, [eventId]);

  // Auto-select payment method when only one is allowed
  useEffect(() => {
    if (!authenticatedKiosk) return;
    const allowSepay = (authenticatedKiosk as any).allow_sepay !== false;
    const allowCash = (authenticatedKiosk as any).allow_cash !== false;
    if (allowSepay && !allowCash && paymentMethod !== "sepay") setPaymentMethod("sepay");
    else if (allowCash && !allowSepay && paymentMethod !== "cash") setPaymentMethod("cash");
  }, [authenticatedKiosk, paymentMethod]);

  // Fetch list of kiosk-enabled events when no eventId in URL
  useEffect(() => {
    const fetchEvents = async () => {
      if (!eventId) {
        const { data, error } = await supabase
          .from("events")
          .select("id, title, thumbnail_url")
          .eq("kiosk_enabled", true)
          .order("event_date", { ascending: true });
        if (!error && data) {
          setEventList(data as { id: string; title: string; thumbnail_url?: string | null }[]);
        }
      }
    };
    fetchEvents();
  }, [eventId]);

  // Force dark mode + lock scroll for the entire Kiosk page
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const prevDark = root.classList.contains("dark");
    const prevHtmlOverflow = root.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    root.classList.add("dark");
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      if (!prevDark) root.classList.remove("dark");
      root.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  useEffect(() => {
    const handleFs = () => setIsFullscreen(!!document.fullscreenElement);
    setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFs);
    return () => document.removeEventListener("fullscreenchange", handleFs);
  }, []);

  const handleEnterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch (e) {
      console.warn("Fullscreen request failed:", e);
    }
  };

  const resetForm = () => {
    setCustomerName("");
    setCustomerEmail("");
    setCustomerPhone("");
    setQuantity(1);
    setPaymentMethod("sepay");
    setRegistrationId(null);
    setTransactionCode("");
    setStep("info");
    setInactivityCountdown(INACTIVITY_TIMEOUT);
    setShowWarning(false);
    setSuccessCountdown(SUCCESS_COUNTDOWN);
  };

  const handleLogin = async () => {
    const targetId = eventId || selectedEventId;
    const trimmed = password.trim();
    if (!targetId || !trimmed) {
      toast.error("Vui lòng nhập mật khẩu");
      return;
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-kiosk-password", {
        body: { eventId: targetId, password: trimmed },
      });
      if (error) throw error;
      if (data?.success) {
        setAuthenticatedKiosk(data.kiosk);
        sessionStorage.setItem("authenticatedKiosk", JSON.stringify(data.kiosk));
        upsertKioskSession(targetId);
        if (heartbeatRef.current) clearInterval(heartbeatRef.current);
        heartbeatRef.current = setInterval(() => upsertKioskSession(targetId), 30000);
        toast.success(`Chào mừng đến ${data.kiosk.name}!`);
      } else {
        toast.error(data?.error || "Mật khẩu không đúng");
      }
    } catch (error: any) {
      console.error("Login error:", error);
      toast.error(error.message || "Không thể xác thực");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setLogoutPassword("");
    setShowLogoutConfirm(true);
  };

  const confirmLogout = async () => {
    const targetId = authenticatedKiosk?.id;
    const trimmed = logoutPassword.trim();
    if (!targetId || !trimmed) {
      toast.error("Vui lòng nhập mật khẩu Kiosk");
      return;
    }
    setIsVerifyingLogout(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-kiosk-password", {
        body: { eventId: targetId, password: trimmed },
      });
      if (error) throw error;
      if (data?.success) {
        if (authenticatedKiosk?.id) deactivateKioskSession(authenticatedKiosk.id);
        if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
        sessionStorage.removeItem("authenticatedKiosk");
        setAuthenticatedKiosk(null);
        setPassword("");
        resetForm();
        setShowLogoutConfirm(false);
        setLogoutPassword("");
        toast.success("Đã đăng xuất Kiosk");
      } else {
        toast.error(data?.error || "Mật khẩu không đúng");
      }
    } catch (err: any) {
      toast.error(err.message || "Không thể xác thực");
    } finally {
      setIsVerifyingLogout(false);
    }
  };

  const generateTransactionCode = () => {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `K${ts}${rand}`;
  };

  // Generate tickets for a paid registration via existing edge function
  const ensureTickets = async (regId: string) => {
    try {
      await supabase.functions.invoke("generate-ticket", { body: { registrationId: regId } });
    } catch (e) {
      console.error("generate-ticket error:", e);
    }
  };

  const handleSubmitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerEmail || !authenticatedKiosk) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }
    const code = generateTransactionCode();
    setTransactionCode(code);

    const total = (authenticatedKiosk.ticket_price || 0) * quantity;

    const { data, error } = await supabase
      .from("event_registrations")
      .insert({
        event_id: authenticatedKiosk.id,
        user_name: customerName,
        user_email: customerEmail,
        quantity,
        total_amount: total,
        payment_method: paymentMethod === "sepay" ? "kiosk_sepay" : "kiosk_cash",
        payment_status: "pending",
        transaction_code: code,
        kiosk_device_id: getDeviceId(),
      })
      .select()
      .single();

    if (error || !data) {
      console.error("Error creating registration:", error);
      toast.error("Không thể tạo giao dịch");
      return;
    }

    setRegistrationId(data.id);
    setStep("payment");
    resetInactivityTimer();
  };

  const handleSepayPaymentComplete = async () => {
    if (!registrationId) return;
    const { error } = await supabase
      .from("event_registrations")
      .update({ payment_status: "completed" })
      .eq("id", registrationId);
    if (error) {
      toast.error("Không thể cập nhật trạng thái thanh toán");
      return;
    }
    await ensureTickets(registrationId);
    setStep("success");
    setSuccessCountdown(SUCCESS_COUNTDOWN);
    toast.success("Thanh toán thành công!");
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  // Selected event preview for login screen
  const selectedEventPreview = eventList.find((ev) => ev.id === (eventId || selectedEventId)) as
    | { id: string; title: string; thumbnail_url?: string | null }
    | undefined;

  // Login screen
  if (!authenticatedKiosk) {
    return (
      <div className="fixed inset-0 overflow-y-auto bg-background/80 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6">
        <Card className="w-full max-w-4xl border-primary/20 shadow-[var(--shadow-medium)] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Left: Brand / event preview */}
            <div className="relative bg-gradient-to-br from-primary/15 via-primary/5 to-background p-8 flex flex-col justify-between min-h-[280px]">
              <div className="flex items-center gap-3">
                <img
                  src={miraiLogo}
                  alt="Mirai JC"
                  className="h-14 w-14 rounded-full object-cover border-2 border-primary/30"
                />
                <div>
                  <p className="font-bold text-lg leading-tight">MyMirai</p>
                  <p className="text-xs text-muted-foreground">Kiosk thanh toán</p>
                </div>
              </div>
              {selectedEventPreview ? (
                <div className="mt-6 space-y-3">
                  {selectedEventPreview.thumbnail_url && (
                    <img
                      src={selectedEventPreview.thumbnail_url}
                      alt={selectedEventPreview.title}
                      className="w-full aspect-video object-cover rounded-xl border border-primary/20"
                    />
                  )}
                  <p className="text-xl font-bold leading-tight">{selectedEventPreview.title}</p>
                </div>
              ) : (
                <div className="mt-6 text-muted-foreground text-sm">
                  <Ticket className="h-10 w-10 mb-2 opacity-50" />
                  Vui lòng chọn sự kiện để bắt đầu phiên Kiosk.
                </div>
              )}
            </div>

            {/* Right: Login form */}
            <CardContent className="p-8 space-y-5 flex flex-col justify-center">
              <div className="text-center md:text-left">
                <h2 className="text-2xl font-bold flex items-center gap-2 justify-center md:justify-start">
                  <Lock className="h-6 w-6 text-primary" />
                  Đăng nhập Kiosk
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Nhập mật khẩu để mở chế độ thanh toán.
                </p>
              </div>

              {!eventId && eventList.length > 0 && (
                <div className="space-y-2">
                  <Label>Chọn sự kiện</Label>
                  <select
                    value={selectedEventId || ""}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="w-full h-12 px-3 border rounded-md bg-background text-base"
                  >
                    <option value="">-- Chọn sự kiện --</option>
                    {eventList.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {!eventId && eventList.length === 0 && (
                <div className="text-center text-muted-foreground py-4">
                  <Monitor className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Không có sự kiện nào đang bật chế độ kiosk</p>
                </div>
              )}
              {(eventId || selectedEventId) && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mật khẩu Kiosk</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value.toUpperCase())}
                      placeholder="Nhập mật khẩu"
                      className="h-14 text-center text-2xl tracking-widest font-mono"
                      onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                    />
                  </div>
                  <Button onClick={handleLogin} disabled={isLoading || !password} className="w-full h-12 text-base" size="lg">
                    {isLoading ? "Đang xác thực..." : "Đăng nhập"}
                  </Button>
                </>
              )}
            </CardContent>
          </div>
        </Card>
      </div>
    );
  }

  // Fullscreen lock removed per request


  const WarningDialog = () => (
    <AlertDialog open={showWarning && step !== "success"}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-yellow-600">
            <AlertTriangle className="h-5 w-5" />
            Phiên sắp hết hạn
          </AlertDialogTitle>
          <AlertDialogDescription>
            Phiên sẽ tự động đặt lại sau <strong>{inactivityCountdown}</strong> giây nếu không có hoạt động.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={resetInactivityTimer}>Tiếp tục</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  const total = (authenticatedKiosk.ticket_price || 0) * quantity;

  return (
    <div className="fixed inset-0 overflow-y-auto bg-background/80 backdrop-blur-xl p-4 lg:p-6">
      <WarningDialog />
      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Xác nhận đăng xuất Kiosk
            </AlertDialogTitle>
            <AlertDialogDescription>
              Vui lòng nhập lại mật khẩu Kiosk để xác nhận đăng xuất khỏi phiên này.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="logout-password">Mật khẩu Kiosk</Label>
            <Input
              id="logout-password"
              type="password"
              value={logoutPassword}
              onChange={(e) => setLogoutPassword(e.target.value.toUpperCase())}
              placeholder="Nhập mật khẩu"
              className="h-12 text-center text-xl tracking-widest font-mono"
              onKeyDown={(e) => e.key === "Enter" && !isVerifyingLogout && confirmLogout()}
              autoFocus
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isVerifyingLogout}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmLogout();
              }}
              disabled={isVerifyingLogout || !logoutPassword}
            >
              {isVerifyingLogout ? "Đang xác thực..." : "Đăng xuất"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={miraiLogo} alt="" className="h-10 w-10 rounded-full object-cover" />
          <div>
            <p className="font-semibold">{authenticatedKiosk.name}</p>
            <p className="text-xs text-muted-foreground">
              Giá vé: {(authenticatedKiosk.ticket_price || 0).toLocaleString("vi-VN")} VNĐ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> {formatTime(inactivityCountdown)}
          </span>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            Đăng xuất
          </Button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="lg:sticky lg:top-4 space-y-4 rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-background p-5 border border-primary/20 shadow-[var(--shadow-soft)]">
          {authenticatedKiosk.thumbnail_url ? (
            <img
              src={authenticatedKiosk.thumbnail_url}
              alt={authenticatedKiosk.name}
              className="w-full aspect-video object-cover rounded-xl border border-primary/20"
            />
          ) : (
            <div className="w-full aspect-video rounded-xl border border-primary/20 bg-primary/5 flex items-center justify-center">
              <Ticket className="h-16 w-16 text-primary/40" />
            </div>
          )}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <img src={miraiLogo} alt="" className="h-8 w-8 rounded-full object-cover" />
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                MyMirai · Kiosk thanh toán
              </span>
            </div>
            <h2 className="text-2xl lg:text-3xl font-bold leading-tight">{authenticatedKiosk.name}</h2>
            {authenticatedKiosk.event_date && (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                {new Date(authenticatedKiosk.event_date).toLocaleString("vi-VN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
            {authenticatedKiosk.location && (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4" /> {authenticatedKiosk.location}
              </p>
            )}
          </div>
          <div className="rounded-xl bg-primary/10 border border-primary/20 p-4">
            <p className="text-xs uppercase text-muted-foreground tracking-wider">Giá vé</p>
            <p className="text-2xl lg:text-3xl font-bold text-primary">
              {(authenticatedKiosk.ticket_price || 0).toLocaleString("vi-VN")} VNĐ
            </p>
          </div>
        </div>
        <div className="space-y-4">
        {step === "info" && (
          <Card>
            <CardHeader>
              <CardTitle>Thông tin khách hàng</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitInfo} className="space-y-4">
                <div className="space-y-2">
                  <Label>Họ tên *</Label>
                  <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Số điện thoại</Label>
                  <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Số lượng vé</Label>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  />
                </div>
                {(() => {
                  const allowSepay = (authenticatedKiosk as any)?.allow_sepay !== false;
                  const allowCash = (authenticatedKiosk as any)?.allow_cash !== false;
                  if (allowSepay && allowCash) {
                    return (
                      <div className="space-y-2">
                        <Label>Phương thức thanh toán</Label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPaymentMethod("sepay")}
                            className={`flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 transition-all ${
                              paymentMethod === "sepay"
                                ? "border-primary bg-primary/10 text-foreground shadow-sm"
                                : "border-border bg-muted/30 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                            }`}
                          >
                            <CreditCard className={`h-5 w-5 ${paymentMethod === "sepay" ? "text-primary" : ""}`} />
                            <div className="flex flex-col items-start leading-tight">
                              <span className="text-sm font-semibold">Chuyển khoản</span>
                              <span className="text-[11px] opacity-70">SePay QR</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentMethod("cash")}
                            className={`flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-3 transition-all ${
                              paymentMethod === "cash"
                                ? "border-primary bg-primary/10 text-foreground shadow-sm"
                                : "border-border bg-muted/30 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                            }`}
                          >
                            <Banknote className={`h-5 w-5 ${paymentMethod === "cash" ? "text-primary" : ""}`} />
                            <div className="flex flex-col items-start leading-tight">
                              <span className="text-sm font-semibold">Tiền mặt</span>
                              <span className="text-[11px] opacity-70">Tại quầy</span>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  }
                  // Single method only — useEffect already syncs paymentMethod
                  const single = allowCash ? "cash" : "sepay";
                  return (
                    <div className="space-y-2">
                      <Label>Phương thức thanh toán</Label>
                      <div className="flex items-center gap-2 rounded-lg border p-3 bg-muted/50">
                        {single === "sepay" ? <CreditCard className="h-4 w-4" /> : <Banknote className="h-4 w-4" />}
                        <span className="text-sm font-medium">{single === "sepay" ? "Chuyển khoản (SePay)" : "Tiền mặt"}</span>
                      </div>
                    </div>
                  );
                })()}
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted">
                  <span>Tổng tiền:</span>
                  <strong className="text-lg">{total.toLocaleString("vi-VN")} VNĐ</strong>
                </div>
                <Button type="submit" className="w-full" size="lg">
                  Tiếp tục
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {step === "payment" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {paymentMethod === "sepay" ? (
                  <>
                    <QrCode className="h-5 w-5" /> Quét mã để thanh toán
                  </>
                ) : (
                  <>
                    <Banknote className="h-5 w-5" /> Thanh toán tiền mặt
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              {paymentMethod === "sepay" && (
                <>
                  <img
                    src={generateQRUrl(total, transactionCode)}
                    alt="QR thanh toán"
                    className="mx-auto w-64 h-64 object-contain rounded-lg border"
                  />
                  <div className="text-sm space-y-1">
                    <p>
                      Số tiền: <strong>{total.toLocaleString("vi-VN")} VNĐ</strong>
                    </p>
                    <p className="flex items-center justify-center gap-2">
                      Nội dung: <strong>{transactionCode}</strong>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => copyToClipboard(transactionCode, "mã giao dịch")}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </p>
                  </div>
                  <Button onClick={handleSepayPaymentComplete} className="w-full" size="lg">
                    <CheckCircle2 className="h-4 w-4 mr-2" /> Tôi đã chuyển khoản
                  </Button>
                </>
              )}
              {paymentMethod === "cash" && (
                <>
                  <p className="text-muted-foreground">
                    Vui lòng đưa <strong>{total.toLocaleString("vi-VN")} VNĐ</strong> cho nhân viên. Đợi admin xác nhận.
                  </p>
                  <p className="text-xs">
                    Mã giao dịch: <strong>{transactionCode}</strong>
                  </p>
                </>
              )}
              <Button variant="outline" onClick={resetForm} className="w-full">
                Hủy
              </Button>
            </CardContent>
          </Card>
        )}

        {step === "success" && (
          <Card className="border-green-500/30">
            <CardContent className="py-12 text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 mx-auto text-green-500" />
              <h2 className="text-2xl font-bold">Thanh toán thành công!</h2>
              <p className="text-muted-foreground">Vé đã được gửi tới email {customerEmail}</p>
              <p className="text-xs text-muted-foreground">Tự động đặt lại sau {successCountdown}s</p>
              <Button onClick={resetForm}>Giao dịch mới</Button>
            </CardContent>
          </Card>
        )}
        </div>
      </div>
    </div>
  );
};

export default Kiosk;
