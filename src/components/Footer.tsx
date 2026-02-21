import { useLocation } from "react-router-dom";

const Footer = () => {
  const location = useLocation();
  const isGlass = location.pathname === "/" || location.pathname.startsWith("/payment");

  return (
    <footer
      className={`fixed bottom-0 left-0 right-0 backdrop-blur-sm border-t z-40 ${
        isGlass
          ? "bg-white/15 border-white/20 text-white/70"
          : "bg-background/80 border-border"
      }`}
    >
      <div className="container mx-auto px-4 py-2">
        <p className={`text-xs text-center ${isGlass ? "text-white/70" : "text-muted-foreground"}`}>
          MyMirai version 3.6.0.0 | Tạo bởi <span className="font-medium">Vinhdd</span> | Bản quyền thuộc về{" "}
          <span className="font-medium">Miraijc</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
