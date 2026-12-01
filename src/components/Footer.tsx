import { useLocation } from "react-router-dom";

const Footer = () => {
  const location = useLocation();

  // Hide footer on MiraiSpace routes
  if (location.pathname.startsWith("/space")) {
    return null;
  }

  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-background border-t border-border text-muted-foreground z-40">
      <div className="container mx-auto px-4 py-2">
        <p className="text-xs text-center text-muted-foreground">
          MyMirai version 7.3.0.0 <span className="font-medium text-foreground">"Marquez"</span> | Tạo bởi{" "}
          <span className="font-medium">Vinhdd</span> | Bản quyền thuộc về <span className="font-medium">Miraijc</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
