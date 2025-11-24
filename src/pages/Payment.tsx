import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, QrCode, Ticket, Calendar, MapPin, Users, Clock } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import miraiLogo from "@/assets/mirai-logo.jpg";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

interface EventStatus {
  status: string;
  label: string;
  color: string;
}

interface CountdownTarget {
  target: Date;
  label: string;
}

interface EventCardProps {
  event: Event;
  availableTickets: number | null;
  isSoldOut: boolean;
  eventStatus: EventStatus;
  countdown: CountdownTarget | null;
  canBuyTickets: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

const EventCard = ({
  event,
  availableTickets,
  isSoldOut,
  eventStatus,
  countdown,
  canBuyTickets,
  isSelected,
  onSelect,
}: EventCardProps) => {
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

  const timeLeft = useCountdown(countdown?.target || null);

  return (
    <Card
      className={`cursor-pointer transition-all border-2 ${
        isSelected
          ? "border-primary shadow-[var(--shadow-medium)]"
          : "border-transparent hover:border-primary/50"
      }`}
      onClick={onSelect}
    >
      <CardHeader>
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-lg">{event.title}</CardTitle>
          <Badge className={eventStatus.color}>{eventStatus.label}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {event.description && (
          <p className="text-muted-foreground line-clamp-2">{event.description}</p>
        )}
        
        {countdown && timeLeft && (
          <div className="flex items-center gap-2 text-primary font-semibold bg-primary/10 p-2 rounded">
            <Clock className="h-4 w-4" />
            <span>{countdown.label}: {timeLeft}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>{format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
        </div>
        {event.location && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span>{event.location}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-muted-foreground">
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
      </CardContent>
    </Card>
  );
};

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
}

const Payment = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [totalAmount, setTotalAmount] = useState(0);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [pendingRegistrationId, setPendingRegistrationId] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Query for all upcoming events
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

  // Query for registrations count per event
  const { data: registrationCounts } = useQuery({
    queryKey: ["registration-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_registrations")
        .select("event_id, quantity")
        .eq("payment_status", "completed");

      if (error) throw error;

      // Sum quantities by event_id
      const counts: Record<string, number> = {};
      data.forEach((reg) => {
        counts[reg.event_id] = (counts[reg.event_id] || 0) + reg.quantity;
      });
      return counts;
    },
    enabled: !!events,
  });

  const createRegistrationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedEventId) throw new Error("No event selected");

      const selectedEvent = events?.find((e) => e.id === selectedEventId);
      if (!selectedEvent) throw new Error("Event not found");

      let userName = "";
      let userEmail = "";
      let userId = null;

      if (user) {
        // Authenticated user
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .single();
        
        userName = profile?.full_name || "Unknown";
        userEmail = profile?.email || "";
        userId = user.id;
      } else {
        // Guest user
        if (!guestName || !guestEmail) {
          throw new Error("Vui lòng nhập đầy đủ thông tin");
        }
        userName = guestName;
        userEmail = guestEmail;
      }

      const { data, error } = await supabase
        .from("event_registrations")
        .insert([
          {
            event_id: selectedEventId,
            user_id: userId,
            user_name: userName,
            user_email: userEmail,
            quantity,
            total_amount: totalAmount,
            payment_status: "pending",
            payment_method: "sepay",
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
      setPendingRegistrationId(data.id);
      toast({
        title: "Thành công",
        description: "Đã tạo đơn đăng ký. Vui lòng thanh toán và xác nhận.",
      });
      setSelectedEventId("");
      setQuantity(1);
      setGuestName("");
      setGuestEmail("");
      setGuestPhone("");
    },
    onError: (error: Error) => {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể tạo đơn đăng ký",
        variant: "destructive",
      });
    },
  });

  const selectedEvent = events?.find((e) => e.id === selectedEventId);

  useEffect(() => {
    if (selectedEvent) {
      setTotalAmount(selectedEvent.ticket_price * quantity);
    } else {
      setTotalAmount(0);
    }
  }, [selectedEvent, quantity]);

  const getAvailableTickets = (event: Event) => {
    if (event.is_unlimited_tickets) return null;
    const sold = registrationCounts?.[event.id] || 0;
    const max = event.max_participants || 0;
    return max - sold;
  };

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) {
      toast({
        title: "Lỗi",
        description: "Vui lòng chọn sự kiện",
        variant: "destructive",
      });
      return;
    }
    createRegistrationMutation.mutate();
  };

  const handleVerifyPayment = async () => {
    if (!pendingRegistrationId) return;

    setIsVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-event-payment', {
        body: { registration_id: pendingRegistrationId },
      });

      if (error) throw error;

      if (data.verified) {
        toast({
          title: "Thanh toán thành công!",
          description: "Vé của bạn đã được tạo. Kiểm tra trang 'Vé của tôi'.",
        });
        setPendingRegistrationId(null);
        queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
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

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Mua vé sự kiện
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Đăng ký và thanh toán vé tham gia sự kiện</p>
          </div>

          {isLoading ? (
            <div className="text-center py-8">Đang tải...</div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Available Events List */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Ticket className="h-5 w-5 text-primary" />
                  Sự kiện đang mở bán vé
                </h2>
                {events?.length === 0 ? (
                  <Card>
                    <CardContent className="text-center py-8">
                      <p className="text-muted-foreground">Hiện chưa có sự kiện nào mở bán vé</p>
                    </CardContent>
                  </Card>
                ) : (
                  events?.map((event) => {
                    const availableTickets = getAvailableTickets(event);
                    const isSoldOut = availableTickets !== null && availableTickets <= 0;
                    const eventStatus = getEventStatus(event);
                    const countdown = getCountdownTarget(event);
                    const canBuyTickets = eventStatus.status === "on-sale" && !isSoldOut;

                    return (
                      <EventCard
                        key={event.id}
                        event={event}
                        availableTickets={availableTickets}
                        isSoldOut={isSoldOut}
                        eventStatus={eventStatus}
                        countdown={countdown}
                        canBuyTickets={canBuyTickets}
                        isSelected={selectedEventId === event.id}
                        onSelect={() => canBuyTickets && setSelectedEventId(event.id)}
                      />
                    );
                  })
                )}
              </div>

              {/* Payment Form */}
              <div className="lg:sticky lg:top-4 lg:self-start">
                <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CreditCard className="h-5 w-5 text-primary" />
                      Thông tin đặt vé
                    </CardTitle>
                    <CardDescription>
                      Chọn sự kiện và số lượng vé
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="event">Sự kiện *</Label>
                        <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Chọn sự kiện" />
                          </SelectTrigger>
                          <SelectContent>
                            {events
                              ?.filter((event) => {
                                const status = getEventStatus(event);
                                const availableTickets = getAvailableTickets(event);
                                const isSoldOut = availableTickets !== null && availableTickets <= 0;
                                return status.status === "on-sale" && !isSoldOut;
                              })
                              .map((event) => (
                                <SelectItem key={event.id} value={event.id}>
                                  {event.title}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {selectedEvent && (
                        <>
                          {!user && (
                            <div className="space-y-4 p-4 border rounded-lg bg-secondary/50">
                              <p className="text-sm font-medium">Thông tin người mua</p>
                              <div className="space-y-2">
                                <Label htmlFor="guestName">Họ và tên *</Label>
                                <Input
                                  id="guestName"
                                  type="text"
                                  value={guestName}
                                  onChange={(e) => setGuestName(e.target.value)}
                                  placeholder="Nhập họ và tên"
                                  required={!user}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="guestEmail">Email *</Label>
                                <Input
                                  id="guestEmail"
                                  type="email"
                                  value={guestEmail}
                                  onChange={(e) => setGuestEmail(e.target.value)}
                                  placeholder="Nhập email"
                                  required={!user}
                                />
                                <p className="text-xs text-muted-foreground">
                                  Vé sẽ được gửi đến email này
                                </p>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="guestPhone">Số điện thoại (tùy chọn)</Label>
                                <Input
                                  id="guestPhone"
                                  type="tel"
                                  value={guestPhone}
                                  onChange={(e) => setGuestPhone(e.target.value)}
                                  placeholder="Nhập số điện thoại"
                                />
                              </div>
                            </div>
                          )}
                          
                          <div className="space-y-2">
                            <Label htmlFor="quantity">Số lượng vé *</Label>
                            <Input
                              id="quantity"
                              type="number"
                              min={1}
                              max={
                                selectedEvent.is_unlimited_tickets
                                  ? undefined
                                  : getAvailableTickets(selectedEvent) || 0
                              }
                              value={quantity}
                              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                              required
                            />
                          </div>

                          <div className="space-y-2 pt-4 border-t">
                            <div className="flex justify-between text-sm">
                              <span>Đơn giá:</span>
                              <span>{selectedEvent.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span>Số lượng:</span>
                              <span>x {quantity}</span>
                            </div>
                            <div className="flex justify-between text-lg font-bold text-primary pt-2 border-t">
                              <span>Tổng cộng:</span>
                              <span>{totalAmount.toLocaleString("vi-VN")} VNĐ</span>
                            </div>
                          </div>

                          <Button
                            type="submit"
                            className="w-full bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity"
                            size="lg"
                            disabled={createRegistrationMutation.isPending}
                          >
                            <QrCode className="mr-2 h-5 w-5" />
                            {createRegistrationMutation.isPending ? "Đang xử lý..." : "Tạo đơn đặt vé"}
                          </Button>
                        </>
                      )}

                      {!selectedEvent && (
                        <p className="text-sm text-center text-muted-foreground py-4">
                          Vui lòng chọn sự kiện để tiếp tục
                        </p>
                      )}
                    </form>
                  </CardContent>
                </Card>

                {pendingRegistrationId && (
                  <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <QrCode className="h-5 w-5 text-primary" />
                        Xác nhận thanh toán
                      </CardTitle>
                      <CardDescription>
                        Thông tin chuyển khoản
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="p-4 bg-secondary/50 rounded-lg space-y-2">
                        <p className="text-sm"><strong>Số tài khoản:</strong> [Số tài khoản của bạn]</p>
                        <p className="text-sm"><strong>Ngân hàng:</strong> [Tên ngân hàng]</p>
                        <p className="text-sm"><strong>Chủ tài khoản:</strong> [Tên chủ tài khoản]</p>
                        <p className="text-sm"><strong>Số tiền:</strong> {totalAmount.toLocaleString("vi-VN")} VNĐ</p>
                        <p className="text-sm"><strong>Nội dung:</strong> {pendingRegistrationId}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Sau khi chuyển khoản với nội dung chính xác, nhấn nút bên dưới để xác nhận thanh toán.
                      </p>
                      <Button 
                        onClick={handleVerifyPayment} 
                        className="w-full"
                        disabled={isVerifying}
                      >
                        {isVerifying ? "Đang xác nhận..." : "Xác nhận thanh toán"}
                      </Button>
                    </CardContent>
                  </Card>
                )}

                <div className="mt-6 p-4 bg-secondary rounded-lg border border-primary/10">
                  <p className="text-sm text-center text-muted-foreground">
                    🔒 Thanh toán được bảo mật bởi SePay
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Payment;
