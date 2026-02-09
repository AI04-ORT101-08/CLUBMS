import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (user) {
      navigate('/admin');
    }
  }, [user, navigate]);

  const bgImage = isMobile ? bgMobile : bgDesktop;

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 relative bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />

      <div className="text-center space-y-6 sm:space-y-8 max-w-2xl relative z-10">
        <img src={miraiLogo} alt="Mirai JC Logo" className="h-24 w-24 sm:h-32 sm:w-32 rounded-full object-cover mx-auto shadow-2xl ring-4 ring-white/20" />
        
        <div>
          <h1 className="text-4xl sm:text-6xl font-bold mb-3 sm:mb-4 text-white drop-shadow-lg">
            MyMirai
          </h1>
          <p className="text-base sm:text-xl text-white/80 px-4 drop-shadow-md">
            Hệ thống thanh toán số hiện đại cho Câu lạc bộ Mirai JC
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Button
            size="lg"
            onClick={() => navigate("/payment")}
            variant="outline"
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all border-white/30 text-white bg-white/15 hover:bg-white/25 backdrop-blur-sm"
          >
            Mua vé
          </Button>
          <Button
            size="lg"
            onClick={() => navigate("/auth")}
            variant="secondary"
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all bg-white/20 text-white border-white/30 hover:bg-white/30 backdrop-blur-sm"
          >
            Đăng nhập (Thành viên CLB)
          </Button>
          <Button
            size="lg"
            onClick={() => navigate("/register")}
            variant="outline"
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all border-white/30 text-white bg-white/15 hover:bg-white/25 backdrop-blur-sm"
          >
            Đăng ký
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;
