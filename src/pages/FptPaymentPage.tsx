import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { FancySpinner } from "@/components/FancySpinner";
import { AlertCircle } from "lucide-react";

const FptPaymentPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!token) {
        setError("Link không hợp lệ");
        return;
      }

      const { data: fpt, error: fptErr } = await supabase
        .from("fpt_student_registrations")
        .select("event_id, event_registration_id, status, student_name, email, mssv, class_name, khoa")
        .eq("payment_token", token)
        .maybeSingle();

      if (fptErr || !fpt) {
        setError("Không tìm thấy thông tin thanh toán. Link có thể đã hết hạn.");
        return;
      }
      if (fpt.status !== "approved" || !fpt.event_registration_id) {
        setError("Đăng ký chưa được duyệt hoặc không hợp lệ.");
        return;
      }

      const { data: reg, error: regErr } = await supabase
        .from("event_registrations")
        .select("id, user_name, user_email, quantity, total_amount, payment_status")
        .eq("id", fpt.event_registration_id)
        .maybeSingle();

      if (regErr || !reg) {
        setError("Không tìm thấy đơn đăng ký.");
        return;
      }

      if (reg.payment_status === "completed") {
        navigate("/tickets", { replace: true });
        return;
      }

      navigate(`/payment/${fpt.event_id}/checkout`, {
        replace: true,
        state: {
          registrationId: reg.id,
          userName: fpt.student_name || reg.user_name,
          userEmail: reg.user_email,
          quantity: reg.quantity,
          totalAmount: Number(reg.total_amount),
          isMember: false,
          fptStudentInfo: {
            mssv: fpt.mssv,
            className: fpt.class_name,
            khoa: fpt.khoa,
          },
        },
      });
    };
    load();
  }, [token, navigate]);

  return (
    <div
      className="min-h-screen flex flex-col relative bg-background text-foreground -mb-16"
    >
      <div className="relative z-10 flex-1 flex items-center justify-center p-4">
        {error ? (
          <div className="rounded-lg bg-muted  border border-border p-8 max-w-md w-full text-center space-y-3">
            <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
              <AlertCircle className="h-7 w-7 text-destructive" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Không thể mở link</h2>
            <p className="text-muted-foreground text-sm">{error}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-foreground">
            <FancySpinner className="h-10 w-10" />
            <p className="text-sm">Đang chuẩn bị trang thanh toán...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default FptPaymentPage;