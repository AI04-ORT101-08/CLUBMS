import { Button } from "@/components/ui/button";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState, useCallback } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Mail, Loader2, Ticket } from "lucide-react";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import miraiLogo from "@/assets/mirai-logo.jpg";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const CountdownTimer = ({ targetDate }: { targetDate: Date }) => {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, ms: 0 });

  useEffect(() => {
    const calc = () => {
      const diff = Math.max(0, targetDate.getTime() - Date.now());
      setTimeLeft({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
        ms: Math.floor((diff % 1000) / 10),
      });
    };
    calc();
    const id = setInterval(calc, 10);
    return () => clearInterval(id);
  }, [targetDate]);

  const items = [
    { val: timeLeft.days, label: "Ngày" },
    { val: timeLeft.hours, label: "Giờ" },
    { val: timeLeft.minutes, label: "Phút" },
    { val: timeLeft.seconds, label: "Giây" },
    { val: timeLeft.ms, label: "Ms" },
  ];

  return (
    <div className="flex justify-center items-center gap-1.5 sm:gap-2 mt-4">
      {items.map((item, i) => (
        <div key={item.label} className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex flex-col items-center">
            <span className="text-3xl sm:text-4xl font-bold text-white tabular-nums">{String(item.val).padStart(2, "0")}</span>
            <span className="text-[10px] sm:text-xs text-white/60 mt-1">{item.label}</span>
          </div>
          {i < items.length - 1 && (
            <span className="text-2xl sm:text-3xl font-bold text-white/50 -mt-4">:</span>
          )}
        </div>
      ))}
    </div>
  );
};

const Index = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    if (user && searchParams.get('from') !== 'space') {
      navigate('/admin');
    }
  }, [user, navigate, searchParams]);

  const bgImage = isMobile ? bgMobile : bgDesktop;

  const handleAssetsLoaded = useCallback(() => {
    // Start fade out animation, then hide loading screen
    setFadeOut(true);
    setTimeout(() => setAssetsLoaded(true), 600);
  }, []);

  useEffect(() => {
    const imageSources = [miraiLogo, bgImage];
    let loaded = 0;

    const checkAllLoaded = () => {
      loaded++;
      if (loaded >= imageSources.length) {
        handleAssetsLoaded();
      }
    };

    imageSources.forEach((src) => {
      const img = new Image();
      img.onload = checkAllLoaded;
      img.onerror = checkAllLoaded; // Don't block on error
      img.src = src;
    });
  }, [bgImage, handleAssetsLoaded]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  if (!assetsLoaded) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center bg-[#1a1a2e] transition-opacity duration-500 ${
          fadeOut ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex flex-col items-center gap-6 animate-fade-in">
          <div className="relative">
            <div className="h-16 w-16 rounded-full border-4 border-white/10 border-t-primary animate-spin" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold text-white">MyMirai is loading</h2>
            <p className="text-sm text-white/50">please wait...</p>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center px-4 pb-12 bg-cover bg-center bg-no-repeat animate-fade-in overflow-hidden"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />

      <div className="text-center space-y-4 sm:space-y-8 max-w-2xl relative z-10">
        <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 sm:h-32 sm:w-32 rounded-full object-cover mx-auto shadow-2xl ring-4 ring-white/20" />
        
        <div>
          <h1 className="text-4xl sm:text-6xl font-bold mb-3 sm:mb-4 text-white drop-shadow-lg">
            MyMirai
          </h1>
          <p className="text-base sm:text-xl text-white/80 px-4 drop-shadow-md">
            Nền tảng quản lý thông minh dành cho Câu lạc bộ Mirai JC
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center flex-wrap">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                size="lg"
                className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all bg-pink-500/20 text-white hover:bg-pink-500/35 backdrop-blur-md border border-pink-300/30 min-w-[160px] sm:min-w-[200px]"
              >
                MiraiSpace
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-white/20 backdrop-blur-md border border-white/30 text-white">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-white text-xl">MiraiSpace</AlertDialogTitle>
                <AlertDialogDescription className="text-white/80 text-base">
                  MiraiSpace sẽ ra mắt vào:
                </AlertDialogDescription>
                <CountdownTimer targetDate={new Date("2026-03-18T00:00:00+07:00")} />
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-col sm:flex-row gap-2">
                <AlertDialogCancel className="bg-white/10 border-white/30 text-white hover:bg-white/20 hover:text-white">Tắt</AlertDialogCancel>
                <AlertDialogAction onClick={() => navigate("/space/auth")} className="bg-pink-500/80 border border-pink-300/30 text-white hover:bg-pink-500">
                  Đăng ký trước tài khoản
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button
            size="lg"
            onClick={() => navigate("/payment")}
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all !bg-primary/50 text-white hover:!bg-primary/65 backdrop-blur-sm border border-primary/30 min-w-[160px] sm:min-w-[200px]"
          >
            Mua vé
          </Button>
          <Button
            size="lg"
            onClick={() => navigate("/check-ticket")}
            className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm border border-white/20 min-w-[160px] sm:min-w-[200px]"
          >
            <Ticket className="mr-2 h-5 w-5" />
            Kiểm tra vé
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                size="lg"
                variant="secondary"
                className="text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 shadow-lg hover:shadow-xl transition-all bg-white/20 text-white border-white/30 hover:bg-white/30 backdrop-blur-sm min-w-[160px] sm:min-w-[200px]"
              >
                Đăng nhập
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-white/20 backdrop-blur-md border border-white/30 text-white">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-white">Thông báo</AlertDialogTitle>
                <AlertDialogDescription className="text-white/80">
                  Chức năng này chỉ dành cho thành viên CLB Mirai JC. Bạn có muốn tiếp tục?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-white/10 border-white/30 text-white hover:bg-white/20 hover:text-white">Huỷ</AlertDialogCancel>
                <AlertDialogAction onClick={() => navigate("/auth")} className="bg-white/20 border border-white/30 text-white hover:bg-white/30">Tiếp tục</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <div className="flex gap-4 justify-center items-center">
          <a
            href="https://www.facebook.com/MiraiJClub"
            target="_blank"
            rel="noopener noreferrer"
            className="group h-10 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white hover:bg-white/30 active:scale-95 transition-all duration-300 px-3 gap-0 hover:gap-2 hover:px-4"
          >
            <svg className="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            <span className="max-w-0 overflow-hidden group-hover:max-w-[150px] transition-all duration-300 whitespace-nowrap text-sm font-medium">Facebook MiraiJc</span>
          </a>
          <a
            href="https://www.tiktok.com/@mirai_jc"
            target="_blank"
            rel="noopener noreferrer"
            className="group h-10 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white hover:bg-white/30 active:scale-95 transition-all duration-300 px-3 gap-0 hover:gap-2 hover:px-4"
          >
            <svg className="w-5 h-5 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.14z"/></svg>
            <span className="max-w-0 overflow-hidden group-hover:max-w-[150px] transition-all duration-300 whitespace-nowrap text-sm font-medium">Tiktok MiraiJc</span>
          </a>
          <a
            href="mailto:miraiclub.fpt@gmail.com"
            className="group h-10 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white hover:bg-white/30 active:scale-95 transition-all duration-300 px-3 gap-0 hover:gap-2 hover:px-4"
          >
            <Mail className="w-5 h-5 shrink-0" />
            <span className="max-w-0 overflow-hidden group-hover:max-w-[150px] transition-all duration-300 whitespace-nowrap text-sm font-medium">Contact us</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Index;
