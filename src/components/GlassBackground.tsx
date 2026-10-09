import { useLocation } from "react-router-dom";

// Keep the existing route shell and spacing contract, without decorative media.
const GlassBackground = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  const hasOwnShell = pathname === "/" || pathname.startsWith("/space") || pathname === "/auth/discord";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className={`relative min-h-screen ${hasOwnShell ? "" : "pt-16"}`}>{children}</div>
    </div>
  );
};

export default GlassBackground;
