import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Users, Clock } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import miraiLogo from "@/assets/mirai-logo.jpg";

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
      return { status: "ongoing", label: "Đang tổ chức", color: "bg-green-500" };
    } else if (saleEnd && now > saleEnd) {
      return { status: "expired", label: "Đã hết hạn bán vé", color: "bg-gray-500" };
    } else if (saleStart && now < saleStart) {
      return { status: "not-open", label: "Chưa mở bán", color: "bg-yellow-500" };
    } else {
      return { status: "on-sale", label: "Đang mở bán", color: "bg-primary" };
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
    <Card className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-[var(--shadow-medium)] overflow-hidden">
      {event.thumbnail_url && (
        <div className="w-full h-40 sm:h-48 overflow-hidden">
          <img
            src={event.thumbnail_url}
            alt={event.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <CardHeader>
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-lg">{event.title}</CardTitle>
          <Badge className={eventStatus.color}>{eventStatus.label}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {event.description && (
          <p className="text-muted-foreground text-sm line-clamp-2">{event.description}</p>
        )}
        
        {countdown && timeLeft && (
          <div className="flex items-center gap-2 text-primary font-semibold bg-primary/10 p-2 rounded text-sm">
            <Clock className="h-4 w-4" />
            <span>{countdown.label}: {timeLeft}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Calendar className="h-4 w-4" />
          <span>{format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
        </div>
        {event.location && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <MapPin className="h-4 w-4" />
            <span>{event.location}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Users className="h-4 w-4" />
          <span>
            {event.is_unlimited_tickets
              ? "Không giới hạn"
              : isSoldOut
              ? "Hết vé"
              : `Còn ${availableTickets}/${event.max_participants} vé`}
          </span>
        </div>
        <div className="pt-2 border-t">
          <p className="text-lg font-bold text-primary">
            {event.ticket_price?.toLocaleString("vi-VN") || 0} VNĐ
          </p>
        </div>
        <Button
          className="w-full bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity"
          disabled={!canBuyTickets}
          onClick={onBuyClick}
        >
          {canBuyTickets ? "Đăng ký mua vé" : "Không thể mua"}
        </Button>
      </CardContent>
    </Card>
  );
};

const Payment = () => {
  const navigate = useNavigate();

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
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Sự kiện đang mở bán vé
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Chọn sự kiện để đăng ký mua vé</p>
          </div>

          {isLoading ? (
            <div className="text-center py-8">Đang tải...</div>
          ) : events?.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-muted-foreground">Hiện chưa có sự kiện nào mở bán vé</p>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-wrap justify-center gap-6">
              {events?.map((event) => {
                const availableTickets = getAvailableTickets(event);
                const isSoldOut = availableTickets !== null && availableTickets <= 0;

                return (
                  <div key={event.id} className="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] max-w-md">
                    <EventCard
                      event={event}
                      availableTickets={availableTickets}
                      isSoldOut={isSoldOut}
                      onBuyClick={() => navigate(`/payment/${event.id}/register`)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Payment;
