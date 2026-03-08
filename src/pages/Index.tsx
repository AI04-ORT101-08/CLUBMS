import { Button } from "@/components/ui/button";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState, useCallback } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Mail, Loader2, Ticket, Heart, Sparkles } from "lucide-react";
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
  const { user, userRole } = useAuth();
  const isClubMember = user && userRole && (userRole as string) !== 'external';
  const isMobile = useIsMobile();
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    if (user && searchParams.get('from') !== 'space') {
      // External accounts should NOT be redirected to internal pages
      if ((userRole as string) === 'external') return;
      if (userRole) navigate('/admin');
    }
  }, [user, userRole, navigate, searchParams]);

  const bgImage = isMobile ? bgMobile : bgDesktop;

  const handleAssetsLoaded = useCallback(() => {
    setFadeOut(true);
    setTimeout(() => setAssetsLoaded(true), 600);
  }, []);

  useEffect(() => {
    const imageSources = [miraiLogo, bgImage];
    let loaded = 0;
    const checkAllLoaded = () => { loaded++; if (loaded >= imageSources.length) handleAssetsLoaded(); };
    imageSources.forEach((src) => {
      const img = new Image();
      img.onload = checkAllLoaded;
      img.onerror = checkAllLoaded;
      img.src = src;
    });
  }, [bgImage, handleAssetsLoaded]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; document.documentElement.style.overflow = ''; };
  }, []);

  if (!assetsLoaded) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center bg-[hsl(240,40%,10%)] transition-opacity duration-500 ${fadeOut ? "opacity-0" : "opacity-100"}`}>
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
      className="fixed inset-0 flex flex-col items-center justify-center px-4 bg-cover bg-center bg-no-repeat animate-fade-in overflow-hidden"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      {/* Overlay with gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/70" />

      {/* Subtle animated particles effect via CSS */}
      <div className="absolute inset-0 opacity-30 pointer-events-none" style={{
        backgroundImage: 'radial-gradient(circle at 20% 50%, hsla(330,70%,70%,0.15) 0%, transparent 50%), radial-gradient(circle at 80% 20%, hsla(200,70%,70%,0.1) 0%, transparent 50%)',
      }} />

      <div className="text-center max-w-2xl relative z-10 flex flex-col items-center gap-5 sm:gap-7">
        {/* Logo with glow */}
        <div className="relative">
          <div className="absolute -inset-3 rounded-full bg-white/10 blur-xl" />
          <img
            src={miraiLogo}
            alt="Mirai JC Logo"
            className="h-20 w-20 sm:h-28 sm:w-28 rounded-full object-cover shadow-2xl ring-2 ring-white/30 relative"
          />
        </div>

        {/* Title & subtitle */}
        <div className="space-y-2 sm:space-y-3">
          <h1 className="text-5xl sm:text-7xl font-extrabold text-white tracking-tight drop-shadow-lg">
            MyMirai
          </h1>
          <p className="text-sm sm:text-lg text-white/70 max-w-md mx-auto leading-relaxed">
            Nền tảng quản lý thông minh dành cho Câu lạc bộ Mirai JC
          </p>
        </div>

        {/* Action buttons - 2 columns on mobile, row on desktop */}
        <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2.5 sm:gap-3 w-full sm:w-auto sm:justify-center">
          {isClubMember ? (
            <Button
              size="lg"
              onClick={() => navigate("/space")}
              className="h-12 sm:h-[52px] text-sm sm:text-base px-5 sm:px-7 shadow-lg hover:shadow-xl transition-all bg-[hsla(330,60%,55%,0.25)] text-white hover:bg-[hsla(330,60%,55%,0.4)] backdrop-blur-md border border-[hsla(330,60%,70%,0.3)] rounded-xl"
            >
              <Sparkles className="h-4 w-4 mr-1.5 sm:mr-2" />
              MiraiSpace
            </Button>
          ) : (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="lg"
                  className="h-12 sm:h-[52px] text-sm sm:text-base px-5 sm:px-7 shadow-lg hover:shadow-xl transition-all bg-[hsla(330,60%,55%,0.25)] text-white hover:bg-[hsla(330,60%,55%,0.4)] backdrop-blur-md border border-[hsla(330,60%,70%,0.3)] rounded-xl"
                >
                  <Sparkles className="h-4 w-4 mr-1.5 sm:mr-2" />
                  MiraiSpace
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-[hsla(0,0%,10%,0.8)] backdrop-blur-xl border border-white/20 text-white rounded-2xl">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-white text-xl">MiraiSpace</AlertDialogTitle>
                  <AlertDialogDescription className="text-white/70 text-base">
                    MiraiSpace sẽ ra mắt vào:
                  </AlertDialogDescription>
                  <CountdownTimer targetDate={new Date("2026-03-18T00:00:00+07:00")} />
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-col sm:flex-row gap-2">
                  <AlertDialogCancel className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white rounded-xl">Tắt</AlertDialogCancel>
                  <AlertDialogAction onClick={() => navigate("/space/auth")} className="bg-[hsla(330,60%,55%,0.6)] border border-[hsla(330,60%,70%,0.3)] text-white hover:bg-[hsla(330,60%,55%,0.8)] rounded-xl">
                    Đăng ký trước tài khoản
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          {/* Mua vé */}
          <Button
            size="lg"
            onClick={() => navigate("/payment")}
            className="h-12 sm:h-[52px] text-sm sm:text-base px-5 sm:px-7 shadow-lg hover:shadow-xl transition-all bg-primary/40 text-white hover:bg-primary/55 backdrop-blur-md border border-primary/30 rounded-xl"
          >
            <Ticket className="h-4 w-4 mr-1.5 sm:mr-2" />
            Mua vé
          </Button>

          {/* Kiểm tra vé */}
          <Button
            size="lg"
            onClick={() => navigate("/check-ticket")}
            className="h-12 sm:h-[52px] text-sm sm:text-base px-5 sm:px-7 shadow-lg hover:shadow-xl transition-all bg-white/10 text-white hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-xl"
          >
            Kiểm tra vé
          </Button>

          {/* Donate */}
          <Button
            size="lg"
            onClick={() => navigate("/donate")}
            className="h-12 sm:h-[52px] text-sm sm:text-base px-5 sm:px-7 shadow-lg hover:shadow-xl transition-all bg-[hsla(340,80%,60%,0.3)] text-white hover:bg-[hsla(340,80%,60%,0.45)] backdrop-blur-md border border-[hsla(340,80%,65%,0.35)] rounded-xl"
          >
            <Heart className="h-4 w-4 mr-1.5 sm:mr-2" />
            Donate
          </Button>
        </div>

        {/* Login button - separate, subtle */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button className="text-xs sm:text-sm text-white/50 hover:text-white/80 transition-colors underline underline-offset-4 decoration-white/20 hover:decoration-white/40">
              Đăng nhập thành viên CLB
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="bg-[hsla(0,0%,10%,0.8)] backdrop-blur-xl border border-white/20 text-white rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-white">Thông báo</AlertDialogTitle>
              <AlertDialogDescription className="text-white/70">
                Chức năng này chỉ dành cho thành viên CLB Mirai JC. Bạn có muốn tiếp tục?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white rounded-xl">Huỷ</AlertDialogCancel>
              <AlertDialogAction onClick={() => navigate("/auth")} className="bg-white/15 border border-white/20 text-white hover:bg-white/25 rounded-xl">Tiếp tục</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Social links */}
        <div className="flex gap-3 justify-center items-center pt-1">
          <a
            href="https://www.facebook.com/MiraiJClub"
            target="_blank"
            rel="noopener noreferrer"
            className="group h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 hover:border-white/30 active:scale-95 transition-all duration-200"
          >
            <svg className="w-4.5 h-4.5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
          </a>
          <a
            href="https://www.tiktok.com/@mirai_jc"
            target="_blank"
            rel="noopener noreferrer"
            className="group h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 hover:border-white/30 active:scale-95 transition-all duration-200"
          >
            <svg className="w-4.5 h-4.5" fill="currentColor" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.14z"/></svg>
          </a>
          <a
            href="mailto:miraiclub.fpt@gmail.com"
            className="group h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 hover:border-white/30 active:scale-95 transition-all duration-200"
          >
            <Mail className="w-4.5 h-4.5" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default Index;
