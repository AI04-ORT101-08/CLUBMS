import { NavLink } from "./NavLink";
import { LayoutDashboard, CreditCard, MonitorPlay } from "lucide-react";
import miraiLogo from "@/assets/mirai-logo.jpg";

const Navigation = () => {
  return (
    <nav className="bg-card border-b border-border">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-10 w-10 rounded-full object-cover" />
            <span className="text-xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              MiraiPay
            </span>
          </div>
          
          <div className="flex gap-1">
            <NavLink
              to="/admin"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <LayoutDashboard className="h-4 w-4" />
              Admin
            </NavLink>
            <NavLink
              to="/payment"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <CreditCard className="h-4 w-4" />
              Payment
            </NavLink>
            <NavLink
              to="/kiosk"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <MonitorPlay className="h-4 w-4" />
              Kiosk
            </NavLink>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
