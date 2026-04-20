import { useLocation } from "react-router-dom";

const Footer = () => {
  const location = useLocation();
  
  // Hide footer on MiraiSpace routes
  if (location.pathname.startsWith('/space')) {
    return null;
  }

  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-white/10 backdrop-blur-md border-t border-white/20 text-white/70 z-40">
      <div className="container mx-auto px-4 py-2">
        <p className="text-xs text-center text-white/70">
          MyMirai version 6.9.0.1 <span className="font-medium text-white/90">"Antonelli"</span> | Tạo bởi <span className="font-medium">Vinhdd</span> | Bản quyền thuộc về{" "}
          <span className="font-medium">Miraijc</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;
