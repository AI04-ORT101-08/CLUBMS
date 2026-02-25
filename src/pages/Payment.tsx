import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Users, Clock, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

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

interface EventCardProps {
  event: Event;
  availableTickets: number | null;
  isSoldOut: boolean;
  onBuyClick: () => void;
}

const EventCard = ({ event, availableTickets, isSoldOut, onBuyClick }: EventCardProps) => {
  const getEventStatus = (event: Event) => {
    const now = new Date();
    const saleStart = event.ticket_sale_start ? new Date(event.ticket_sale_start) : null;
    const saleEnd = event.ticket_sale_end ? new Date(event.ticket_sale_end) : null;
    const eventDate = new Date(event.event_date);

    if (now >= eventDate) {
      return { status: "ongoing", label: "Đang tổ chức", color: "bg-green-500/80 text-white border-0" };
    } else if (saleEnd && now > saleEnd) {
      return { status: "expired", label: "Đã hết hạn bán vé", color: "bg-white/20 text-white/70 border-0" };
    } else if (saleStart && now < saleStart) {
      return { status: "not-open", label: "Chưa mở bán", color: "bg-yellow-500/60 text-white border-0" };
    } else {
      return { status: "on-sale", label: "Đang mở bán", color: "bg-primary/70 text-white border-0" };
    }
  };

  const getCountdownTarget = (event: Event) => {
    const now = new Date();
    const saleStart = event.ticket_sale_start ? new Date(event.ticket_sale_start) : null;
    const saleEnd = event.ticket_sale_end ? new Date(event.ticket_sale_end) : null;
    const eventDate = new Date(event.event_date);

    if (saleStart && now < saleStart) {
      return { target: saleStart, label: "Mở bán sau" };
    } else if (saleEnd && now < saleEnd) {
      return { target: saleEnd, label: "Đóng bán sau" };
    } else if (now < eventDate) {
      return { target: eventDate, label: "Bắt đầu sau" };
    }
    return null;
  };

  const useCountdown = (targetDate: Date | null) => {
    const [timeLeft, setTimeLeft] = useState<string>("");

    useEffect(() => {
      if (!targetDate) return;

      const updateCountdown = () => {
        const now = new Date().getTime();
        const target = targetDate.getTime();
        const diff = target - now;

        if (diff <= 0) {
          setTimeLeft("0 giây");
          return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        const parts = [];
        if (days > 0) parts.push(`${days} ngày`);
        if (hours > 0) parts.push(`${hours} giờ`);
        if (minutes > 0) parts.push(`${minutes} phút`);
        if (seconds > 0 && days === 0) parts.push(`${seconds} giây`);

        setTimeLeft(parts.join(" "));
      };

      updateCountdown();
      const interval = setInterval(updateCountdown, 1000);

      return () => clearInterval(interval);
    }, [targetDate]);

    return timeLeft;
  };

  const eventStatus = getEventStatus(event);
  const countdown = getCountdownTarget(event);
  const canBuyTickets = eventStatus.status === "on-sale" && !isSoldOut;
  const timeLeft = useCountdown(countdown?.target || null);

  return (
    <div className="group cursor-pointer transition-all duration-300 hover:scale-[1.01]" onClick={() => canBuyTickets && onBuyClick()}>
      <div className="rounded-xl overflow-hidden bg-white/10 backdrop-blur-md border border-white/20 shadow-lg hover:shadow-2xl hover:bg-white/15 transition-all duration-300 flex flex-col sm:flex-row">
        {event.thumbnail_url && (
          <div className="w-full sm:w-48 lg:w-56 h-36 sm:h-auto sm:min-h-[160px] overflow-hidden shrink-0">
            <img
              src={event.thumbnail_url}
              alt={event.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}
        <div className="p-3.5 sm:p-4 space-y-2 flex-1 min-w-0">
          <div className="flex justify-between items-center gap-2">
            <h3 className="text-base font-bold text-white drop-shadow-md truncate">{event.title}</h3>
            <Badge className={eventStatus.color + " shrink-0 text-xs"}>{eventStatus.label}</Badge>
          </div>

          {event.description && (
            <p className="text-white/70 text-xs line-clamp-1">{event.description}</p>
          )}

          {countdown && timeLeft && (
            <div className="flex items-center gap-1.5 text-white font-semibold bg-white/10 backdrop-blur-sm px-2.5 py-1.5 rounded-lg text-xs border border-white/10">
              <Clock className="h-3.5 w-3.5 text-primary-foreground" />
              <span>{countdown.label}: {timeLeft}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/70">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              <span>{format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
            </div>
            {event.location && (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                <span>{event.location}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              <span>
                {event.is_unlimited_tickets
                  ? "Không giới hạn"
                  : isSoldOut
                  ? "Hết vé"
                  : `Còn ${availableTickets}/${event.max_participants} vé`}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
            <p className="text-lg font-bold text-white drop-shadow-md">
              {event.ticket_price?.toLocaleString("vi-VN") || 0} VNĐ
            </p>
            <Button
              size="sm"
              className="!bg-primary text-white hover:!bg-primary/80 hover:shadow-lg hover:shadow-primary/30 backdrop-blur-sm border border-primary/50 font-semibold px-5 text-xs transition-all duration-300"
              disabled={!canBuyTickets}
              onClick={(e) => { e.stopPropagation(); onBuyClick(); }}
            >
              {canBuyTickets ? "Đăng ký mua vé" : "Không thể mua"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Payment = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;

  const { data: events, isLoading } = useQuery({
    queryKey: ["available-events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("status", "upcoming")
        .order("event_date", { ascending: true });

      if (error) throw error;
      return data as Event[];
    },
  });

  const { data: registrationCounts } = useQuery({
    queryKey: ["registration-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_registrations")
        .select("event_id, quantity")
        .eq("payment_status", "completed");

      if (error) throw error;

      const counts: Record<string, number> = {};
      data.forEach((reg) => {
        counts[reg.event_id] = (counts[reg.event_id] || 0) + reg.quantity;
      });
      return counts;
    },
    enabled: !!events,
  });

  const getAvailableTickets = (event: Event) => {
    if (event.is_unlimited_tickets) return null;
    const sold = registrationCounts?.[event.id] || 0;
    const max = event.max_participants || 0;
    return max - sold;
  };

  return (
    <div
      className="fixed inset-0 flex flex-col bg-cover bg-center bg-no-repeat overflow-hidden"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />

      <div className="relative z-10 flex flex-col h-full overflow-hidden">
        {/* Header - fixed */}
        <div className="shrink-0 container mx-auto px-4 pt-6 sm:pt-8">
          <button
            onClick={() => navigate("/")}
            className="group h-10 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white hover:bg-white/25 active:scale-95 transition-all duration-300 px-4 gap-2 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Trang chủ</span>
          </button>
        </div>

        {/* Title - fixed */}
        <div className="shrink-0 text-center mb-6 sm:mb-8 px-4">
          <img
            src={miraiLogo}
            alt="Mirai JC"
            className="h-16 w-16 sm:h-20 sm:w-20 mx-auto mb-4 rounded-full object-cover shadow-2xl ring-4 ring-white/20"
          />
          <h1 className="text-3xl sm:text-5xl font-bold mb-2 text-white drop-shadow-lg">
            Sự kiện đang mở bán vé
          </h1>
          <p className="text-sm sm:text-lg text-white/70 drop-shadow-md">
            Chọn sự kiện để đăng ký mua vé
          </p>
        </div>

        {/* Scrollable event list */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-8">
          <div className="max-w-3xl mx-auto">
            {isLoading ? (
              <div className="text-center py-12">
                <div className="h-12 w-12 rounded-full border-4 border-white/10 border-t-white animate-spin mx-auto mb-4" />
                <p className="text-white/70">Đang tải...</p>
              </div>
            ) : events?.length === 0 ? (
              <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-10 text-center">
                <p className="text-white/70 text-lg">Hiện chưa có sự kiện nào mở bán vé</p>
              </div>
            ) : (
              <div className="space-y-6">
                {events?.map((event) => {
                  const availableTickets = getAvailableTickets(event);
                  const isSoldOut = availableTickets !== null && availableTickets <= 0;

                  return (
                    <EventCard
                      key={event.id}
                      event={event}
                      availableTickets={availableTickets}
                      isSoldOut={isSoldOut}
                      onBuyClick={() => navigate(`/payment/${event.id}/register`)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Payment;