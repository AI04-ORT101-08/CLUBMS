import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Ticket, Search, LogIn, Heart, Mail, ArrowRight } from "lucide-react";
import miraiLogo from "@/assets/mirai-logo.jpg";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";

const Index = () => {
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);

  useEffect(() => {
    if (user && userRole && (userRole as string) !== "external") navigate("/admin");
  }, [user, userRole, navigate]);

  const actions = [
    { icon: Ticket, title: T("hero.buyTicket"), desc: "Chọn sự kiện và thanh toán online", to: "/payment", primary: true },
    { icon: Search, title: T("hero.checkTicket"), desc: "Tra cứu bằng mã vé, email hoặc số điện thoại", to: "/check-ticket" },
    { icon: LogIn, title: T("hero.loginClub"), desc: "Dành cho thành viên Mirai JC", to: "/auth" },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border">
        <div className="container mx-auto px-4 h-16 flex items-center gap-3">
          <img src={miraiLogo} alt="Mirai JC" className="h-9 w-9 rounded-full object-cover" />
          <span className="text-lg font-semibold">MyMirai</span>
        </div>
      </header>

      <section className="container mx-auto px-4 py-12 sm:py-20 flex-1 max-w-3xl">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Mirai Japanese Club</h1>
        <p className="mt-3 text-muted-foreground text-base sm:text-lg max-w-xl">{T("hero.subtitle")}</p>

        <div className="mt-10 grid gap-3">
          {actions.map((a) => (
            <button
              key={a.to}
              onClick={() => navigate(a.to)}
              className={`group flex items-center gap-4 rounded-lg border p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                a.primary ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "border-border bg-card hover:bg-muted"
              }`}
            >
              <a.icon className="h-6 w-6 shrink-0" />
              <span className="flex-1">
                <span className="block text-lg font-semibold">{a.title}</span>
                <span className={`block text-sm ${a.primary ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{a.desc}</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
            </button>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
          <button onClick={() => navigate("/donate")} className="inline-flex items-center gap-1.5 hover:text-foreground">
            <Heart className="h-4 w-4" /> Ủng hộ CLB
          </button>
          <a href="https://www.facebook.com/MiraiJClub" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Facebook</a>
          <a href="https://www.tiktok.com/@mirai_jc" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">TikTok</a>
          <a href="mailto:miraiclub.fpt@gmail.com" className="inline-flex items-center gap-1.5 hover:text-foreground">
            <Mail className="h-4 w-4" /> Liên hệ
          </a>
        </div>
      </section>
    </main>
  );
};

export default Index;
