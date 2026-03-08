import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Calendar, MapPin, Users, Clock, ArrowLeft, ArrowRight, Loader2, Ticket, ShoppingCart } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useEffect as useEffectAlias } from "react";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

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

const useCountdown = (targetDate: Date | null) => {
  const [timeLeft, setTimeLeft] = useState("");
  useEffect(() => {
    if (!targetDate) return;
    const update = () => {
      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) { setTimeLeft("0 giây"); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const parts = [];
      if (d > 0) parts.push(`${d} ngày`);
      if (h > 0) parts.push(`${h} giờ`);
      if (m > 0) parts.push(`${m} phút`);
      if (s > 0 && d === 0) parts.push(`${s} giây`);
      setTimeLeft(parts.join(" "));
    };
    update();
    const i = setInterval(update, 1000);
    return () => clearInterval(i);
  }, [targetDate]);
  return timeLeft;
};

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

const SpaceBuyTickets = ({ isDark }: SpaceBuyTicketsProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Auto-fill from profile
  const { data: profile } = useQuery({
    queryKey: ["space-profile-for-ticket", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name, email").eq("id", user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (profile) {
      setGuestName(profile.full_name || "");
      setGuestEmail(profile.email || "");
    }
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
      const { data, error } = await supabase.from("event_registrations").insert([{
        event_id: selectedEvent.id,
        user_id: user?.id || null,
        user_name: guestName.trim(),
        user_email: guestEmail.trim(),
        quantity,
        total_amount: selectedEvent.ticket_price * quantity,
        payment_status: "pending",
        payment_method: "sepay",
      }]).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      navigate(`/payment/${selectedEvent!.id}/checkout`, {
        state: {
          registrationId: data.id,
          userName: data.user_name,
          userEmail: data.user_email,
          quantity: data.quantity,
          totalAmount: data.total_amount,
          isMember: !!user,
        },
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

  if (selectedEvent) {
    const available = getAvailable(selectedEvent);
    return (
      <div className="px-4 py-3 space-y-4 animate-[slideUp_0.3s_ease-out]">
        <button onClick={() => { setSelectedEvent(null); setQuantity(1); }} className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-pink-400" : "text-pink-500"}`}>
          <ArrowLeft className="h-4 w-4" /> Quay lại danh sách
        </button>

        {/* Event info */}
        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          {selectedEvent.thumbnail_url && (
            <img src={selectedEvent.thumbnail_url} alt={selectedEvent.title} className="w-full h-36 object-cover" />
          )}
          <div className="p-3">
            <h3 className={`font-bold text-base ${isDark ? "text-gray-100" : "text-gray-900"}`}>{selectedEvent.title}</h3>
            <div className={`flex flex-wrap gap-3 mt-2 text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{format(toZonedTime(new Date(selectedEvent.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
              {selectedEvent.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{selectedEvent.location}</span>}
            </div>
          </div>
        </div>

        {/* Registration form */}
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

          {/* Price summary */}
          <div className={`pt-3 border-t space-y-1 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
            <div className={`flex justify-between text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span>Đơn giá:</span>
              <span>{selectedEvent.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
            </div>
            <div className={`flex justify-between text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span>Số lượng:</span>
              <span>x {quantity}</span>
            </div>
            <div className={`flex justify-between text-sm font-bold pt-2 border-t ${isDark ? "text-gray-100 border-gray-800" : "text-gray-900 border-gray-100"}`}>
              <span>Tổng cộng:</span>
              <span>{(selectedEvent.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ</span>
            </div>
          </div>

          <Button
            onClick={() => createRegistration.mutate()}
            disabled={createRegistration.isPending || !isFormValid}
            className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
          >
            {createRegistration.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ArrowRight className="h-4 w-4 mr-2" />}
            Tiếp tục thanh toán
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 space-y-3 animate-[slideUp_0.3s_ease-out]">
      <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
        <ShoppingCart className="h-5 w-5 inline mr-2" />Mua vé
      </h2>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className={`h-6 w-6 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
        </div>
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
          const countdownTarget = (() => {
            const now = new Date();
            const ss = event.ticket_sale_start ? new Date(event.ticket_sale_start) : null;
            const se = event.ticket_sale_end ? new Date(event.ticket_sale_end) : null;
            const ed = new Date(event.event_date);
            if (ss && now < ss) return { target: ss, label: "Mở bán sau" };
            if (se && now < se) return { target: se, label: "Đóng bán sau" };
            if (now < ed) return { target: ed, label: "Bắt đầu sau" };
            return null;
          })();

          return (
            <div
              key={event.id}
              onClick={() => canBuy && setSelectedEvent(event)}
              className={`rounded-xl overflow-hidden transition-all duration-200 ${canBuy ? "cursor-pointer active:scale-[0.98]" : "opacity-60"} ${isDark ? "bg-gray-900 border border-gray-800 hover:border-gray-700" : "bg-white border border-pink-100 shadow-sm hover:shadow-md"}`}
              style={{ animation: `slideUp 0.3s ease-out ${idx * 0.05}s both` }}
            >
              {event.thumbnail_url && (
                <img src={event.thumbnail_url} alt={event.title} className="w-full h-32 object-cover" />
              )}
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
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {event.is_unlimited_tickets ? "Không giới hạn" : isSoldOut ? "Hết vé" : `Còn ${available}/${event.max_participants}`}
                  </span>
                </div>

                <div className={`flex items-center justify-between pt-2 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
                  <span className={`font-bold text-sm ${isDark ? "text-gray-100" : "text-gray-900"}`}>{event.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
                  {canBuy && (
                    <Button size="sm" className={`text-xs h-7 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
                      Mua vé
                    </Button>
                  )}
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
