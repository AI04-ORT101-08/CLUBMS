import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import miraiLogo from "@/assets/mirai-logo.jpg";

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      navigate('/admin');
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-6 sm:space-y-8 max-w-2xl">
        <img src={miraiLogo} alt="Mirai JC Logo" className="h-24 w-24 sm:h-32 sm:w-32 rounded-full object-cover mx-auto shadow-[var(--shadow-large)]" />
        
        <div>
          <h1 className="text-4xl sm:text-6xl font-bold mb-3 sm:mb-4 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            MiraiPay
          </h1>
          <p className="text-base sm:text-xl text-muted-foreground px-4">
            Hệ thống thanh toán số hiện đại cho Câu lạc bộ Mirai JC
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Button
            size="lg"
            onClick={() => navigate("/payment")}
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-large)] transition-all"
          >
            Mua vé
          </Button>
          <Button
            size="lg"
            onClick={() => navigate("/auth")}
            variant="secondary"
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-large)] transition-all"
          >
            Đăng nhập (Thành viên CLB)
          </Button>
          <Button
            size="lg"
            onClick={() => navigate("/register")}
            variant="outline"
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-large)] transition-all"
          >
            Đăng ký
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;
