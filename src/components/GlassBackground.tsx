import { useIsMobile } from "@/hooks/use-mobile";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const GlassBackground = ({ children }: { children: React.ReactNode }) => {
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;

  return (
    <div className="min-h-screen relative">
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0"
        style={{ backgroundImage: `url(${bgImage})` }}
      />
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-0" />
      <div className="relative z-10 min-h-screen pt-16">
        {children}
      </div>
    </div>
  );
};

export default GlassBackground;
