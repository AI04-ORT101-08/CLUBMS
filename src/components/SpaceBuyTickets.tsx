import { useState, useMemo, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Calendar, MapPin, Users, ArrowLeft, ArrowRight, Loader2, Ticket, ShoppingCart, Copy, Clock, AlertTriangle, CheckCircle2, QrCode } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";
const PAYMENT_TIMEOUT_SECONDS = 5 * 60;

const NAME_REGEX = /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂẾưăạảấầẩẫậắằẳẵặẹẻẽềềểếỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵýỷỹ\s]+$/;
const PHONE_REGEX = /^[0-9]{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Event {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  max_participants: number | null;
  is_unlimited_tickets: boolean;
  ticket_price: number;
  ticket_sale_start: string | null;
  ticket_sale_end: string | null;
  thumbnail_url: string | null;
}

interface SpaceBuyTicketsProps {
  isDark: boolean;
}

const getEventStatus = (event: Event) => {
  const now = new Date();
  const saleStart = event.ticket_sale_start ? new Date(event.ticket_sale_start) : null;
  const saleEnd = event.ticket_sale_end ? new Date(event.ticket_sale_end) : null;
  const eventDate = new Date(event.event_date);
  if (now >= eventDate) return { status: "ongoing", label: "Đang tổ chức" };
  if (saleEnd && now > saleEnd) return { status: "expired", label: "Đã hết hạn" };
  if (saleStart && now < saleStart) return { status: "not-open", label: "Chưa mở bán" };
  return { status: "on-sale", label: "Đang mở bán" };
};

// ─── Checkout sub-component (inline in Space) ───
const SpaceCheckout = ({ isDark, registrationId, userName, userEmail, quantity, totalAmount, isMember, onBack }: {
  isDark: boolean; registrationId: string; userName: string; userEmail: string; quantity: number; totalAmount: number; isMember: boolean; onBack: () => void;
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isVerifying, setIsVerifying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(PAYMENT_TIMEOUT_SECONDS);
  const [isExpired, setIsExpired] = useState(false);
  const [startTime] = useState(() => Date.now());
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();

  const { data: sepaySettings } = useQuery({
    queryKey: ["system-settings", "sepay_info"],
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("value").eq("key", "sepay_info").single();
      if (error) return { account_number: "VQRQAELYF2308", account_name: "Mirai JC", bank_name: "MBBank", bank_id: "970422" };
      return data.value as { account_number: string; account_name: string; bank_name: string; bank_id?: string };
    },
  });

  const qrCodeUrl = useMemo(() => {
    if (!sepaySettings) return "";
    const params = new URLSearchParams({ acc: sepaySettings.account_number, bank: sepaySettings.bank_name, amount: totalAmount.toString(), des: registrationId });
    return `https://qr.sepay.vn/img?${params.toString()}`;
  }, [sepaySettings, totalAmount, registrationId]);

  const verifyPayment = useCallback(async (showToast = true) => {
    if (isExpired || !registrationId) return false;
    try {
      const { data, error } = await supabase.functions.invoke('verify-event-payment', { body: { registration_id: registrationId } });
      if (error) throw error;
      if (data?.verified) {
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
        queryClient.invalidateQueries({ queryKey: ["space-my-tickets"] });
        setPaymentSuccess(true);
        removePayment(registrationId);
        return true;
      }
      return false;
    } catch (error: any) {
      if (showToast) toast({ title: "Lỗi xác thực", description: error.message || "Không thể kết nối", variant: "destructive" });
      return false;
    }
  }, [isExpired, registrationId, queryClient, toast, removePayment]);

  // Timer
  useEffect(() => {
    if (isExpired || !registrationId || paymentSuccess) return;
    const interval = setInterval(() => {
      const remaining = PAYMENT_TIMEOUT_SECONDS - Math.floor((Date.now() - startTime) / 1000);
      if (remaining <= 0) { setTimeLeft(0); setIsExpired(true); clearInterval(interval); toast({ title: "Hết thời gian thanh toán", variant: "destructive" }); }
      else setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isExpired, registrationId, toast, paymentSuccess]);

  // Background payment registration
  useEffect(() => {
    if (!registrationId) return;
    registerPayment(registrationId, "event", { registrationId, userName, amount: totalAmount, createdAt: Date.now(), isMember });
    markActive(registrationId);
    return () => { markInactive(registrationId); };
  }, [registrationId, registerPayment, markActive, markInactive, userName, totalAmount, isMember]);

  // Polling
  useEffect(() => {
    if (isExpired || !registrationId || paymentSuccess) return;
    const poll = setInterval(async () => { const v = await verifyPayment(false); if (v) clearInterval(poll); }, 3000);
    return () => clearInterval(poll);
  }, [verifyPayment, isExpired, registrationId, paymentSuccess]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Đã sao chép", description: `${label} đã được sao chép` });
  };

  if (paymentSuccess) {
    return (
      <div className="px-4 py-6 text-center space-y-4 animate-[slideUp_0.3s_ease-out]">
        <div className={`mx-auto h-16 w-16 rounded-full flex items-center justify-center ${isDark ? "bg-green-500/20" : "bg-green-50"}`}>
          <CheckCircle2 className="h-8 w-8 text-green-500" />
        </div>
        <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Thanh toán thành công!</h2>
        <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
          Vé sẽ được gửi đến <span className="font-semibold">{userEmail}</span>
        </p>
        <div className={`rounded-xl p-3 text-left text-sm space-y-1 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-gray-50 border border-gray-200"}`}>
          <div className="flex justify-between"><span className={isDark ? "text-gray-400" : "text-gray-500"}>Người mua</span><span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>{userName}</span></div>
          <div className="flex justify-between"><span className={isDark ? "text-gray-400" : "text-gray-500"}>Số lượng</span><span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>x{quantity}</span></div>
          <div className={`flex justify-between pt-1 border-t ${isDark ? "border-gray-800" : "border-gray-200"}`}><span className="font-semibold">Tổng tiền</span><span className="font-bold">{totalAmount.toLocaleString("vi-VN")} VNĐ</span></div>
        </div>
        <Button onClick={onBack} className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
          Quay lại danh sách sự kiện
        </Button>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 space-y-3 animate-[slideUp_0.3s_ease-out]">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-pink-400" : "text-pink-500"}`}>
          <ArrowLeft className="h-4 w-4" /> Quay lại
        </button>
        {/* Timer */}
        <div className={`rounded-full px-2.5 py-1 flex items-center gap-1.5 text-xs font-bold font-mono ${
          isExpired ? (isDark ? "bg-red-500/20 text-red-400" : "bg-red-50 text-red-500") :
          timeLeft <= 60 ? (isDark ? "bg-yellow-500/20 text-yellow-400" : "bg-yellow-50 text-yellow-600") :
          isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-700"
        }`}>
          {isExpired ? <AlertTriangle className="h-3 w-3" /> : <Clock className={`h-3 w-3 ${timeLeft <= 60 ? "animate-pulse" : ""}`} />}
          {isExpired ? "Hết giờ" : formatTime(timeLeft)}
        </div>
      </div>

      {/* QR Code */}
      {sepaySettings && qrCodeUrl && (
        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          <div className="p-3">
            <div className="bg-white rounded-lg p-2 mx-auto max-w-[220px]">
              <img src={qrCodeUrl} alt="QR Code" className="w-full h-auto" loading="lazy" />
            </div>
            <p className={`text-[10px] text-center mt-2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>🔒 Quét mã để thanh toán</p>
          </div>
        </div>
      )}

      {/* Order + bank info */}
      <div className={`rounded-xl p-3 space-y-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
        <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
          <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> Đơn hàng
        </h3>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between"><span className={isDark ? "text-gray-400" : "text-gray-500"}>Người mua</span><span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>{userName}</span></div>
          <div className="flex justify-between"><span className={isDark ? "text-gray-400" : "text-gray-500"}>Email</span><span className={`font-medium ${isDark ? "text-gray-200" : ""} text-[11px]`}>{userEmail}</span></div>
          <div className="flex justify-between"><span className={isDark ? "text-gray-400" : "text-gray-500"}>Số lượng</span><span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>x{quantity}</span></div>
          <div className={`flex justify-between pt-1 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
            <span className={`font-semibold ${isDark ? "text-gray-200" : ""}`}>Tổng tiền</span>
            <span className={`font-bold ${isDark ? "text-gray-100" : ""}`}>{totalAmount.toLocaleString("vi-VN")} VNĐ</span>
          </div>
        </div>

        {sepaySettings && (
          <div className={`pt-3 border-t space-y-1.5 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
            <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
              <QrCode className="h-3.5 w-3.5" /> Thông tin chuyển khoản
            </h3>
            {[
              { label: "Ngân hàng", value: sepaySettings.bank_name },
              { label: "Số TK", value: sepaySettings.account_number },
              { label: "Chủ TK", value: sepaySettings.account_name },
              { label: "Số tiền", value: `${totalAmount.toLocaleString("vi-VN")} VNĐ`, raw: totalAmount.toString() },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between text-xs">
                <span className={isDark ? "text-gray-500" : "text-gray-400"}>{item.label}</span>
                <div className="flex items-center gap-1">
                  <span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>{item.value}</span>
                  <button onClick={() => copyToClipboard(item.raw || item.value, item.label)} className={`p-1 rounded ${isDark ? "hover:bg-gray-800 text-gray-500" : "hover:bg-gray-100 text-gray-400"}`}>
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            <div className={`flex items-center justify-between text-xs pt-1 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
              <span className={isDark ? "text-gray-500" : "text-gray-400"}>Nội dung CK</span>
              <div className="flex items-center gap-1">
                <span className="font-medium text-red-400 text-[10px] truncate max-w-[140px]">{registrationId}</span>
                <button onClick={() => copyToClipboard(registrationId, "Nội dung")} className={`p-1 rounded ${isDark ? "hover:bg-gray-800 text-gray-500" : "hover:bg-gray-100 text-gray-400"}`}>
                  <Copy className="h-3 w-3" />
                </button>
              </div>
            </div>
            <p className={`text-[10px] mt-1 ${isDark ? "text-yellow-400/70" : "text-yellow-600/70"}`}>⚠️ Nhập đúng nội dung CK để tự động xác nhận</p>
          </div>
        )}
      </div>

      {!isExpired && <p className={`text-[10px] text-center ${isDark ? "text-gray-500" : "text-gray-400"}`}>🔄 Đang tự động kiểm tra thanh toán...</p>}

      <Button
        onClick={async () => { setIsVerifying(true); const v = await verifyPayment(false); if (!v) toast({ title: "Chưa xác nhận được", description: "Vui lòng thử lại sau khi chuyển khoản", variant: "destructive" }); setIsVerifying(false); }}
        disabled={isVerifying || isExpired}
        className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
      >
        {isExpired ? "Hết thời gian" : isVerifying ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Đang xác nhận...</> : "Xác nhận thanh toán"}
      </Button>
      {isExpired && (
        <Button onClick={onBack} variant="outline" className={`w-full ${isDark ? "border-gray-700 text-gray-300" : ""}`}>
          Quay lại đăng ký
        </Button>
      )}
    </div>
  );
};

// ─── Main Component ───
const SpaceBuyTickets = ({ isDark }: SpaceBuyTicketsProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  // Checkout state
  const [checkoutData, setCheckoutData] = useState<{
    registrationId: string; userName: string; userEmail: string; quantity: number; totalAmount: number; isMember: boolean;
  } | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["space-profile-for-ticket", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name, email").eq("id", user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (profile) { setGuestName(profile.full_name || ""); setGuestEmail(profile.email || ""); }
  }, [profile]);

  const { data: events, isLoading } = useQuery({
    queryKey: ["space-available-events"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").eq("status", "upcoming").order("event_date", { ascending: true });
      if (error) throw error;
      return data as Event[];
    },
  });

  const { data: registrationCounts } = useQuery({
    queryKey: ["space-registration-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("event_registrations").select("event_id, quantity").eq("payment_status", "completed");
      if (error) throw error;
      const counts: Record<string, number> = {};
      data.forEach((r) => { counts[r.event_id] = (counts[r.event_id] || 0) + r.quantity; });
      return counts;
    },
    enabled: !!events,
  });

  // Fetch user's available vouchers
  const { data: availableVouchers } = useQuery({
    queryKey: ["space-vouchers", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("space_vouchers" as any).select("*").eq("user_id", user!.id).eq("is_used", false);
      if (error) throw error;
      return (data as any[]).filter((v: any) => !v.expires_at || new Date(v.expires_at) > new Date());
    },
    enabled: !!user,
  });

  const selectedVoucher = availableVouchers?.find((v: any) => v.id === selectedVoucherId) || null;
  const voucherDiscount = selectedVoucher ? Number(selectedVoucher.discount_amount) : 0;

  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!guestName.trim()) errors.name = "Vui lòng nhập họ và tên";
    else if (!NAME_REGEX.test(guestName.trim())) errors.name = "Tên không hợp lệ";
    if (!guestEmail.trim()) errors.email = "Vui lòng nhập email";
    else if (!EMAIL_REGEX.test(guestEmail.trim())) errors.email = "Email không hợp lệ";
    if (guestPhone.trim() && !PHONE_REGEX.test(guestPhone.trim())) errors.phone = "SĐT không hợp lệ";
    return errors;
  }, [guestName, guestEmail, guestPhone]);

  const isFormValid = Object.keys(validationErrors).length === 0 && guestName.trim() !== "" && guestEmail.trim() !== "";

  const createRegistration = useMutation({
    mutationFn: async () => {
      if (!selectedEvent) throw new Error("No event");
      const baseTotal = selectedEvent.ticket_price * quantity;
      const finalTotal = Math.max(0, baseTotal - voucherDiscount);
      const { data, error } = await supabase.from("event_registrations").insert([{
        event_id: selectedEvent.id,
        user_id: user?.id || null,
        user_name: guestName.trim(),
        user_email: guestEmail.trim(),
        quantity,
        total_amount: finalTotal,
        payment_status: finalTotal === 0 ? "completed" : "pending",
        payment_method: "sepay",
      }]).select().single();
      if (error) throw error;

      // Mark voucher as used
      if (selectedVoucher && user) {
        await supabase.from("space_vouchers" as any).update({
          is_used: true,
          used_at: new Date().toISOString(),
          used_for_registration_id: data.id,
        }).eq("id", selectedVoucher.id);
        queryClient.invalidateQueries({ queryKey: ["space-vouchers"] });
      }

      return data;
    },
    onSuccess: (data) => {
      if (data.total_amount === 0 || data.payment_status === "completed") {
        toast({ title: "🎉 Đăng ký thành công!", description: "Voucher đã được áp dụng, bạn không cần thanh toán thêm." });
        setSelectedEvent(null);
        setSelectedVoucherId(null);
        return;
      }
      setCheckoutData({
        registrationId: data.id,
        userName: data.user_name,
        userEmail: data.user_email,
        quantity: data.quantity,
        totalAmount: data.total_amount,
        isMember: !!user,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    },
  });

  const getAvailable = (event: Event) => {
    if (event.is_unlimited_tickets) return null;
    return (event.max_participants || 0) - (registrationCounts?.[event.id] || 0);
  };

  const resetAll = () => {
    setSelectedEvent(null);
    setCheckoutData(null);
    setQuantity(1);
    setTouched({});
  };

  // ─── Checkout view ───
  if (checkoutData) {
    return <SpaceCheckout isDark={isDark} {...checkoutData} onBack={resetAll} />;
  }

  // ─── Registration form view ───
  if (selectedEvent) {
    const available = getAvailable(selectedEvent);
    return (
      <div className="px-4 py-3 space-y-4 animate-[slideUp_0.3s_ease-out]">
        <button onClick={() => { setSelectedEvent(null); setQuantity(1); }} className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-pink-400" : "text-pink-500"}`}>
          <ArrowLeft className="h-4 w-4" /> Quay lại danh sách
        </button>

        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          {selectedEvent.thumbnail_url && <img src={selectedEvent.thumbnail_url} alt={selectedEvent.title} className="w-full h-36 object-cover" />}
          <div className="p-3">
            <h3 className={`font-bold text-base ${isDark ? "text-gray-100" : "text-gray-900"}`}>{selectedEvent.title}</h3>
            <div className={`flex flex-wrap gap-3 mt-2 text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{format(toZonedTime(new Date(selectedEvent.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
              {selectedEvent.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{selectedEvent.location}</span>}
            </div>
          </div>
        </div>

        <div className={`rounded-xl p-4 space-y-4 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          <h3 className={`font-semibold text-sm ${isDark ? "text-gray-200" : "text-gray-800"}`}>Thông tin đăng ký</h3>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-600"}`}>Họ và tên *</Label>
              {touched.name && validationErrors.name && <p className="text-xs text-red-400">{validationErrors.name}</p>}
              <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} onBlur={() => setTouched(p => ({ ...p, name: true }))}
                className={`text-sm ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "border-gray-200"}`} />
            </div>
            <div className="space-y-1">
              <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-600"}`}>Email *</Label>
              {touched.email && validationErrors.email && <p className="text-xs text-red-400">{validationErrors.email}</p>}
              <Input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} onBlur={() => setTouched(p => ({ ...p, email: true }))}
                className={`text-sm ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "border-gray-200"}`} />
              <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Vé sẽ được gửi đến email này</p>
            </div>
            <div className="space-y-1">
              <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-600"}`}>Số điện thoại (tùy chọn)</Label>
              {touched.phone && validationErrors.phone && <p className="text-xs text-red-400">{validationErrors.phone}</p>}
              <Input type="tel" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} onBlur={() => setTouched(p => ({ ...p, phone: true }))}
                className={`text-sm ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "border-gray-200"}`} />
            </div>
            <div className="space-y-1">
              <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-600"}`}>Số lượng vé *</Label>
              <Input type="number" min={1} max={available || undefined} value={quantity} onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                className={`text-sm ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "border-gray-200"}`} />
              {available !== null && <p className={`text-[10px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>Còn lại {available} vé</p>}
            </div>
          </div>
          <div className={`pt-3 border-t space-y-1 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
            <div className={`flex justify-between text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}><span>Đơn giá:</span><span>{selectedEvent.ticket_price.toLocaleString("vi-VN")} VNĐ</span></div>
            <div className={`flex justify-between text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}><span>Số lượng:</span><span>x {quantity}</span></div>
            {/* Voucher selection */}
            {availableVouchers && availableVouchers.length > 0 && (
              <div className={`pt-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
                <p className={`text-[10px] font-semibold mb-1.5 ${isDark ? "text-gray-300" : "text-gray-600"}`}>🎟️ Áp dụng voucher</p>
                {availableVouchers.map((v: any) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVoucherId(selectedVoucherId === v.id ? null : v.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs mb-1 transition-all ${
                      selectedVoucherId === v.id
                        ? isDark ? "bg-green-500/20 border border-green-500/40 text-green-300" : "bg-green-50 border border-green-300 text-green-700"
                        : isDark ? "bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-750" : "bg-gray-50 border border-gray-200 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <span className="font-medium">Giảm {Number(v.discount_amount).toLocaleString("vi-VN")}đ</span>
                    <span className={`text-[10px] ${selectedVoucherId === v.id ? "font-bold" : "opacity-60"}`}>
                      {selectedVoucherId === v.id ? "✓ Đã chọn" : v.code}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {voucherDiscount > 0 && (
              <div className={`flex justify-between text-xs ${isDark ? "text-green-400" : "text-green-600"}`}>
                <span>Voucher giảm:</span><span>-{voucherDiscount.toLocaleString("vi-VN")} VNĐ</span>
              </div>
            )}
            <div className={`flex justify-between text-sm font-bold pt-2 border-t ${isDark ? "text-gray-100 border-gray-800" : "text-gray-900 border-gray-100"}`}>
              <span>Tổng cộng:</span>
              <span>{Math.max(0, selectedEvent.ticket_price * quantity - voucherDiscount).toLocaleString("vi-VN")} VNĐ</span>
            </div>
          </div>
          <Button onClick={() => createRegistration.mutate()} disabled={createRegistration.isPending || !isFormValid}
            className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
            {createRegistration.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ArrowRight className="h-4 w-4 mr-2" />}
            Tiếp tục thanh toán
          </Button>
        </div>
      </div>
    );
  }

  // ─── Event list view ───
  return (
    <div className="px-4 py-3 space-y-3 animate-[slideUp_0.3s_ease-out]">
      <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
        <ShoppingCart className="h-5 w-5 inline mr-2" />Mua vé
      </h2>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className={`h-6 w-6 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} /></div>
      ) : !events || events.length === 0 ? (
        <div className={`text-center py-12 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
          <Ticket className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Hiện chưa có sự kiện nào mở bán vé</p>
        </div>
      ) : (
        events.map((event, idx) => {
          const status = getEventStatus(event);
          const available = getAvailable(event);
          const isSoldOut = available !== null && available <= 0;
          const canBuy = status.status === "on-sale" && !isSoldOut;

          return (
            <div
              key={event.id}
              onClick={() => canBuy && setSelectedEvent(event)}
              className={`rounded-xl overflow-hidden transition-all duration-200 ${canBuy ? "cursor-pointer active:scale-[0.98]" : "opacity-60"} ${isDark ? "bg-gray-900 border border-gray-800 hover:border-gray-700" : "bg-white border border-pink-100 shadow-sm hover:shadow-md"}`}
              style={{ animation: `slideUp 0.3s ease-out ${idx * 0.05}s both` }}
            >
              {event.thumbnail_url && <img src={event.thumbnail_url} alt={event.title} className="w-full h-32 object-cover" />}
              <div className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className={`font-bold text-sm truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>{event.title}</h3>
                  <Badge className={`shrink-0 text-[10px] ${
                    status.status === "on-sale" ? (isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white") :
                    status.status === "not-open" ? "bg-yellow-500/80 text-white" :
                    isDark ? "bg-gray-700 text-gray-400" : "bg-gray-200 text-gray-500"
                  }`}>{status.label}</Badge>
                </div>
                <div className={`flex flex-wrap gap-x-3 gap-y-1 text-[11px] ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
                  {event.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{event.location}</span>}
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" />{event.is_unlimited_tickets ? "Không giới hạn" : isSoldOut ? "Hết vé" : `Còn ${available}/${event.max_participants}`}</span>
                </div>
                <div className={`flex items-center justify-between pt-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
                  <span className={`font-bold text-sm ${isDark ? "text-gray-100" : "text-gray-900"}`}>{event.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
                  {canBuy && <Button size="sm" className={`text-xs h-7 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>Mua vé</Button>}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default SpaceBuyTickets;
