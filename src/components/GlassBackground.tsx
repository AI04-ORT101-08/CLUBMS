import { useIsMobile } from "@/hooks/use-mobile";
import { useLocation } from "react-router-dom";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

const GlassBackground = ({ children }: { children: React.ReactNode }) => {
  const isMobile = useIsMobile();
  const location = useLocation();
  const bgImage = isMobile ? bgMobile : bgDesktop;
  const isHeroPage = location.pathname === "/";
  const isSpacePage = location.pathname.startsWith("/space");
  const isDiscordAuth = location.pathname === "/auth/discord";
  const hideBackground = isHeroPage || isSpacePage || isDiscordAuth;
  return (
    <div className="min-h-screen relative">
      {!hideBackground && (
        <>
          <div
            className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0"
            style={{ backgroundImage: `url(${bgImage})` }}
          />
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-0" />
        </>
      )}
      <div className={`relative z-10 min-h-screen ${hideBackground ? '' : 'pt-16'}`}>
        {children}
      </div>
    </div>
  );
};

export default GlassBackground;
