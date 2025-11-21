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
import { CreditCard, QrCode, Ticket, Calendar, MapPin, Users } from "lucide-react";
import { format } from "date-fns";
import miraiLogo from "@/assets/mirai-logo.jpg";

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

  // Query for available events (ticket sales open)
  const { data: events, isLoading } = useQuery({
    queryKey: ["available-events"],
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("status", "upcoming")
        .or(`ticket_sale_start.is.null,ticket_sale_start.lte.${now}`)
        .or(`ticket_sale_end.is.null,ticket_sale_end.gte.${now}`)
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
      if (!user) throw new Error("User not authenticated");
      if (!selectedEventId) throw new Error("No event selected");

      const selectedEvent = events?.find((e) => e.id === selectedEventId);
      if (!selectedEvent) throw new Error("Event not found");

      // Get user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", user.id)
        .single();

      const { data, error } = await supabase
        .from("event_registrations")
        .insert([
          {
            event_id: selectedEventId,
            user_id: user.id,
            user_name: profile?.full_name || "Unknown",
            user_email: profile?.email || "",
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
      toast({
        title: "Thành công",
        description: "Đã tạo đơn đăng ký. Vui lòng thanh toán để hoàn tất.",
      });
      setSelectedEventId("");
      setQuantity(1);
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

                    return (
                      <Card
                        key={event.id}
                        className={`cursor-pointer transition-all border-2 ${
                          selectedEventId === event.id
                            ? "border-primary shadow-[var(--shadow-medium)]"
                            : "border-transparent hover:border-primary/50"
                        } ${isSoldOut ? "opacity-50" : ""}`}
                        onClick={() => !isSoldOut && setSelectedEventId(event.id)}
                      >
                        <CardHeader>
                          <div className="flex justify-between items-start">
                            <CardTitle className="text-lg">{event.title}</CardTitle>
                            {isSoldOut && (
                              <Badge variant="destructive">Hết vé</Badge>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                          {event.description && (
                            <p className="text-muted-foreground line-clamp-2">{event.description}</p>
                          )}
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            <span>{format(new Date(event.event_date), "dd/MM/yyyy HH:mm")}</span>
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
                                : `Còn ${availableTickets}/${event.max_participants} vé`}
                            </span>
                          </div>
                          <div className="pt-2 border-t">
                            <p className="text-lg font-bold text-primary">
                              {event.ticket_price.toLocaleString("vi-VN")} VNĐ
                            </p>
                          </div>
                        </CardContent>
                      </Card>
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
                            {events?.map((event) => {
                              const availableTickets = getAvailableTickets(event);
                              const isSoldOut = availableTickets !== null && availableTickets <= 0;
                              return (
                                <SelectItem
                                  key={event.id}
                                  value={event.id}
                                  disabled={isSoldOut}
                                >
                                  {event.title} {isSoldOut && "(Hết vé)"}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>

                      {selectedEvent && (
                        <>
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
                          <p className="text-xs text-center text-muted-foreground">
                            Thanh toán qua SePay sẽ được tích hợp sau
                          </p>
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
