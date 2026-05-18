import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ArrowLeft, ArrowRight, GraduationCap } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const NAME_REGEX = /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂẾưăạảấầẩẫậắằẳẵặẹẻẽềềểếỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵýỷỹ\s]+$/;
const PHONE_REGEX = /^[0-9]{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EventRegister = () => {
  const { eventId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;
  const [quantity, setQuantity] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showFptDialog, setShowFptDialog] = useState(true);

  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!user) {
      if (!guestName.trim()) {
        errors.name = "Vui lòng nhập họ và tên";
      } else if (!NAME_REGEX.test(guestName.trim())) {
        errors.name = "Tên không được chứa số hoặc ký tự đặc biệt";
      }
      if (!guestEmail.trim()) {
        errors.email = "Vui lòng nhập email";
      } else if (!EMAIL_REGEX.test(guestEmail.trim())) {
        errors.email = "Email không hợp lệ";
      }
      if (guestPhone.trim() && !PHONE_REGEX.test(guestPhone.trim())) {
        errors.phone = "Số điện thoại không hợp lệ";
      }
    }
    return errors;
  }, [user, guestName, guestEmail, guestPhone]);

  const isFormValid = useMemo(() => {
    if (user) return true;
    return Object.keys(validationErrors).length === 0 && guestName.trim() !== "" && guestEmail.trim() !== "";
  }, [user, validationErrors, guestName, guestEmail]);

  const markTouched = (field: string) => setTouched((prev) => ({ ...prev, [field]: true }));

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

  const { data: fptApprovedCount } = useQuery({
    queryKey: ["fpt-approved-count-free", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fpt_student_registrations")
        .select("id")
        .eq("event_id", eventId!)
        .eq("status", "approved")
        .eq("ticket_type", "free");
      if (error) throw error;
      return data.length;
    },
    enabled: !!eventId,
  });

  const { data: fptPaidApprovedCount } = useQuery({
    queryKey: ["fpt-approved-count-paid", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fpt_student_registrations")
        .select("id")
        .eq("event_id", eventId!)
        .eq("status", "approved")
        .eq("ticket_type", "paid");
      if (error) throw error;
      return data.length;
    },
    enabled: !!eventId,
  });

  const fptQuota = event?.fpt_ticket_quota as number | null;
  const fptRemaining = fptQuota != null ? Math.max(0, fptQuota - (fptApprovedCount || 0)) : null;
  const fptPaidPrice = (event as any)?.fpt_paid_ticket_price as number | null;
  const fptPaidQuota = (event as any)?.fpt_paid_ticket_quota as number | null;
  const fptPaidEnabled = fptPaidPrice != null;
  const fptPaidRemaining = fptPaidQuota != null ? Math.max(0, fptPaidQuota - (fptPaidApprovedCount || 0)) : null;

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
            total_amount: (event.ticket_price ?? 0) * quantity,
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
          isMember: !!user,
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
      <div
        className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16"
        style={{ backgroundImage: `url(${bgImage})` }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
        <div className="relative z-10 flex-1 flex items-center justify-center">
          <div className="h-12 w-12 rounded-full border-4 border-white/10 border-t-white animate-spin" />
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div
        className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16"
        style={{ backgroundImage: `url(${bgImage})` }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
        <div className="relative z-10 flex-1 flex items-center justify-center">
          <p className="text-white/70 text-lg">Không tìm thấy sự kiện</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />

      {/* FPT Student Popup */}
      <Dialog open={showFptDialog} onOpenChange={setShowFptDialog}>
        <DialogContent className="max-w-sm bg-black/80 backdrop-blur-xl border-white/20">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-orange-400" />
              Bạn là sinh viên FPT?
            </DialogTitle>
            <DialogDescription className="text-white/60">
              Sinh viên FPT có quy trình xác minh riêng{fptPaidEnabled ? " (vé miễn phí hoặc trả phí)" : " để nhận vé miễn phí"}.
              {fptRemaining !== null && (
                <span className="block mt-1 text-orange-400 font-medium">
                  Còn lại: {fptRemaining} vé miễn phí
                </span>
              )}
              {fptPaidEnabled && fptPaidRemaining !== null && (
                <span className="block mt-1 text-amber-400 font-medium">
                  Còn lại: {fptPaidRemaining} vé trả phí
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 mt-2">
            <Button
              className="w-full !bg-orange-500 hover:!bg-orange-600 text-white font-semibold disabled:opacity-50"
              disabled={fptRemaining === 0}
              onClick={() => {
                setShowFptDialog(false);
                navigate(`/payment/${eventId}/fpt-register`);
              }}
            >
              <GraduationCap className="h-4 w-4 mr-2" />
              Có, tôi là SV FPT (vé miễn phí)
            </Button>
            {fptPaidEnabled && (
              <Button
                className="w-full !bg-amber-500 hover:!bg-amber-600 text-white font-semibold disabled:opacity-50"
                disabled={fptPaidRemaining === 0}
                onClick={() => {
                  setShowFptDialog(false);
                  navigate(`/payment/${eventId}/fpt-register?type=paid`);
                }}
              >
                <GraduationCap className="h-4 w-4 mr-2" />
                SV FPT — vé trả phí{fptPaidPrice ? ` (${fptPaidPrice.toLocaleString("vi-VN")}đ)` : ""}
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full bg-white/10 border-white/20 text-white hover:bg-white/20"
              onClick={() => setShowFptDialog(false)}
            >
              Không, tiếp tục mua vé thường
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative z-10 flex-1 flex flex-col">
        {/* Header */}
        <div className="container mx-auto px-4 pt-6 sm:pt-8">
          <button
            onClick={() => navigate("/payment")}
            className="group h-10 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white hover:bg-white/25 active:scale-95 transition-all duration-300 px-4 gap-2 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Quay lại</span>
          </button>
        </div>

        {/* Content - horizontal on desktop */}
        <div className="container mx-auto px-4 pb-20 flex-1 flex items-start justify-center">
          <div className="max-w-5xl w-full flex flex-col lg:flex-row gap-6 lg:items-start">
            {/* Left: Event info */}
            <div className="lg:w-80 shrink-0 text-center lg:sticky lg:top-8">
              {event.thumbnail_url ? (
                <img
                  src={event.thumbnail_url}
                  alt={event.title}
                  className="w-full max-h-48 lg:max-h-64 object-cover rounded-xl mb-4 shadow-2xl ring-2 ring-white/20"
                />
              ) : (
                <img
                  src={miraiLogo}
                  alt="Mirai JC"
                  className="h-16 w-16 mx-auto mb-4 rounded-full object-cover shadow-2xl ring-4 ring-white/20"
                />
              )}
              <h1 className="text-2xl lg:text-3xl font-bold mb-1 text-white drop-shadow-lg">
                Đăng ký mua vé
              </h1>
              <p className="text-sm text-white/70 drop-shadow-md">{event.title}</p>
            </div>

            {/* Right: Form */}
            <div className="flex-1 min-w-0">
              <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-lg overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-white/10">
                  <h2 className="text-lg font-bold text-white">Thông tin đăng ký</h2>
                  <p className="text-sm text-white/60">Vui lòng nhập thông tin của bạn</p>
                </div>
                <div className="p-4 sm:p-5">
                  <form onSubmit={handleSubmit} className="space-y-5">
                    {!user && (
                      <div className="space-y-4 p-4 rounded-lg bg-white/5 border border-white/10">
                         <p className="text-sm font-medium text-white/80">Thông tin người mua</p>
                         <div className="space-y-1">
                           <Label htmlFor="guestName" className="text-white/80">Họ và tên *</Label>
                           {touched.name && validationErrors.name && (
                             <p className="text-xs text-red-400">{validationErrors.name}</p>
                           )}
                           <Input
                             id="guestName"
                             type="text"
                             value={guestName}
                             onChange={(e) => setGuestName(e.target.value)}
                             onBlur={() => markTouched("name")}
                             placeholder="Nhập họ và tên"
                           />
                         </div>
                         <div className="space-y-1">
                           <Label htmlFor="guestEmail" className="text-white/80">Email *</Label>
                           {touched.email && validationErrors.email && (
                             <p className="text-xs text-red-400">{validationErrors.email}</p>
                           )}
                           <Input
                             id="guestEmail"
                             type="email"
                             value={guestEmail}
                             onChange={(e) => setGuestEmail(e.target.value)}
                             onBlur={() => markTouched("email")}
                             placeholder="Nhập email"
                           />
                           <p className="text-xs text-white/50">
                             Vé sẽ được gửi đến email này
                           </p>
                         </div>
                         <div className="space-y-1">
                           <Label htmlFor="guestPhone" className="text-white/80">Số điện thoại (tùy chọn)</Label>
                           {touched.phone && validationErrors.phone && (
                             <p className="text-xs text-red-400">{validationErrors.phone}</p>
                           )}
                           <Input
                             id="guestPhone"
                             type="tel"
                             value={guestPhone}
                             onChange={(e) => setGuestPhone(e.target.value)}
                             onBlur={() => markTouched("phone")}
                             placeholder="Nhập số điện thoại"
                           />
                         </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="quantity" className="text-white/80">Số lượng vé *</Label>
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
                        <p className="text-xs text-white/50">
                          Còn lại {availableTickets} vé
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 pt-4 border-t border-white/10">
                      <div className="flex justify-between text-sm text-white/70">
                        <span>Đơn giá:</span>
                        <span>{(event.ticket_price ?? 0).toLocaleString("vi-VN")} VNĐ</span>
                      </div>
                      <div className="flex justify-between text-sm text-white/70">
                        <span>Số lượng:</span>
                        <span>x {quantity}</span>
                      </div>
                      <div className="flex justify-between text-lg font-bold text-white pt-2 border-t border-white/10">
                        <span>Tổng cộng:</span>
                        <span>{((event.ticket_price ?? 0) * quantity).toLocaleString("vi-VN")} VNĐ</span>
                      </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                      <Button
                        type="button"
                        className="flex-1 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm border border-white/20"
                        onClick={() => navigate("/payment")}
                      >
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Quay lại
                      </Button>
                       <Button
                         type="submit"
                         className="flex-1 font-semibold text-white backdrop-blur-sm border transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed disabled:!bg-white/10 disabled:border-white/20 !bg-primary hover:!bg-primary/85 border-primary/50 shadow-lg shadow-primary/25"
                         disabled={createRegistrationMutation.isPending || !isFormValid}
                       >
                         {createRegistrationMutation.isPending ? "Đang xử lý..." : "Tiếp tục"}
                         <ArrowRight className="ml-2 h-4 w-4" />
                       </Button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventRegister;
