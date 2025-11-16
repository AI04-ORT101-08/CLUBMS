import { NavLink } from "./NavLink";
import { LayoutDashboard, CreditCard, MonitorPlay, Key, LogOut, User, UserPlus, UserCog, Wallet, Bell } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";
import { ThemeToggle } from "./ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { Badge } from "@/components/ui/badge";

const Navigation = () => {
  const { user, signOut, isSuperAdmin, isAdmin, userRole } = useAuth();
  const navigate = useNavigate();
  const { data: unreadCount } = useUnreadNotifications();

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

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
          
          <div className="flex items-center gap-1">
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
            <NavLink
              to="/club-funds"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <Wallet className="h-4 w-4" />
              Quỹ CLB
            </NavLink>
            <NavLink
              to="/notifications"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <div className="relative inline-flex">
                <Bell className="h-4 w-4" />
                {unreadCount && unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-2 w-2 bg-destructive rounded-full animate-pulse" />
                )}
              </div>
              Thông báo
            </NavLink>

            {isSuperAdmin && (
              <NavLink
                to="/registration-codes"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
                activeClassName="bg-primary text-primary-foreground hover:bg-primary"
              >
                <Key className="h-4 w-4" />
                Mã đăng ký
              </NavLink>
            )}

            <ThemeToggle />

            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="ml-2" size="icon">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {user.email?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium">{user.email}</p>
                      <p className="text-xs text-muted-foreground capitalize">{userRole}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isAdmin && (
                    <>
                      <DropdownMenuItem onClick={() => navigate('/user-management')}>
                        <UserCog className="mr-2 h-4 w-4" />
                        Quản lý tài khoản
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {isSuperAdmin && (
                    <>
                      <DropdownMenuItem onClick={() => navigate('/sync-accounts')}>
                        <UserPlus className="mr-2 h-4 w-4" />
                        Đồng bộ tài khoản
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
