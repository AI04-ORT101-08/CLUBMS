import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";

const EventRegister = () => {
  const { eventId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");

  const { data: event, isLoading } = useQuery({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("id", eventId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!eventId,
  });

  const { data: registrationCounts } = useQuery({
    queryKey: ["registration-counts", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_registrations")
        .select("quantity")
        .eq("event_id", eventId)
        .eq("payment_status", "completed");

      if (error) throw error;

      return data.reduce((sum, reg) => sum + reg.quantity, 0);
    },
    enabled: !!eventId,
  });

  const createRegistrationMutation = useMutation({
    mutationFn: async () => {
      if (!eventId || !event) throw new Error("Event not found");

      let userName = "";
      let userEmail = "";
      let userId = null;

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .single();
        
        userName = profile?.full_name || "Unknown";
        userEmail = profile?.email || "";
        userId = user.id;
      } else {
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
            event_id: eventId,
            user_id: userId,
            user_name: userName,
            user_email: userEmail,
            quantity,
            total_amount: event.ticket_price * quantity,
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
      navigate(`/payment/${eventId}/checkout`, {
        state: {
          registrationId: data.id,
          userName: data.user_name,
          userEmail: data.user_email,
          quantity: data.quantity,
          totalAmount: data.total_amount,
        },
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể tạo đơn đăng ký",
        variant: "destructive",
      });
    },
  });

  const availableTickets = event?.is_unlimited_tickets
    ? null
    : (event?.max_participants || 0) - (registrationCounts || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createRegistrationMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center">Đang tải...</div>
        </main>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center">Không tìm thấy sự kiện</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            {event.thumbnail_url ? (
              <img src={event.thumbnail_url} alt={event.title} className="w-full max-h-48 sm:max-h-64 object-cover rounded-xl mb-4 shadow-[var(--shadow-medium)]" />
            ) : (
              <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            )}
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Đăng ký mua vé
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">{event.title}</p>
          </div>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <CardTitle>Thông tin đăng ký</CardTitle>
              <CardDescription>Vui lòng nhập thông tin của bạn</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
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
                        required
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
                        required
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
                    max={availableTickets || undefined}
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                    required
                  />
                  {availableTickets !== null && (
                    <p className="text-xs text-muted-foreground">
                      Còn lại {availableTickets} vé
                    </p>
                  )}
                </div>

                <div className="space-y-2 pt-4 border-t">
                  <div className="flex justify-between text-sm">
                    <span>Đơn giá:</span>
                    <span>{event.ticket_price.toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Số lượng:</span>
                    <span>x {quantity}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold text-primary pt-2 border-t">
                    <span>Tổng cộng:</span>
                    <span>{(event.ticket_price * quantity).toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                </div>

                <div className="flex gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate("/payment")}
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Quay lại
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity"
                    disabled={createRegistrationMutation.isPending}
                  >
                    {createRegistrationMutation.isPending ? "Đang xử lý..." : "Tiếp tục"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default EventRegister;
