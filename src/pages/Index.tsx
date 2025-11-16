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
      <div className="text-center space-y-8 max-w-2xl">
        <img src={miraiLogo} alt="Mirai JC Logo" className="h-32 w-32 rounded-full object-cover mx-auto shadow-[var(--shadow-large)]" />
        
        <div>
          <h1 className="text-6xl font-bold mb-4 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            MiraiPay
          </h1>
          <p className="text-xl text-muted-foreground">
            Hệ thống thanh toán số hiện đại cho Câu lạc bộ Mirai JC
          </p>
        </div>

        <div className="flex gap-4 justify-center">
          <Button
            size="lg"
            onClick={() => navigate("/auth")}
            className="text-lg px-8 py-6 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-large)] transition-all"
          >
            Đăng nhập
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate("/auth")}
            className="text-lg px-8 py-6"
          >
            Đăng ký
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;
