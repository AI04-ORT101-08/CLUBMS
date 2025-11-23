import { NavLink } from "./NavLink";
import { 
  Bell, 
  CheckSquare,
  CreditCard, 
  Home, 
  Key, 
  LogOut, 
  Menu, 
  QrCode, 
  RefreshCw, 
  UserCog, 
  Wallet,
  KeyRound,
  UserX,
  Users,
  Calendar,
  Ticket
} from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";
import { ThemeToggle } from "./ThemeToggle";
import { MusicToggle } from "./MusicToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { AvatarUploadDialog } from "./AvatarUploadDialog";

const Navigation = () => {
  const { user, userProfile, signOut, refreshProfile, isSuperAdmin, isAdmin, isDepartmentLeader, userRole } = useAuth();
  const navigate = useNavigate();
  const { data: unreadCount } = useUnreadNotifications();
  const isMobile = useIsMobile();

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const NavigationLinks = () => (
    <div className="flex md:flex-row flex-col md:items-center gap-1">
      <NavLink
        to="/admin"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <Home className="h-4 w-4" />
        <span>Admin</span>
      </NavLink>
      <NavLink
        to="/payment"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <CreditCard className="h-4 w-4" />
        <span>Payment</span>
      </NavLink>
      <NavLink
        to="/kiosk"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <QrCode className="h-4 w-4" />
        <span>Kiosk</span>
      </NavLink>
      <NavLink
        to="/club-funds"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <Wallet className="h-4 w-4" />
        <span>Quỹ CLB</span>
      </NavLink>
      <NavLink
        to="/tickets"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <Ticket className="h-4 w-4" />
        <span>Vé của tôi</span>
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
        <span>Thông báo</span>
      </NavLink>
      <NavLink
        to="/my-department"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <Users className="h-4 w-4" />
        <span>Thành viên cùng ban</span>
      </NavLink>
      <NavLink
        to="/tasks"
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
        activeClassName="bg-primary text-primary-foreground hover:bg-primary"
      >
        <CheckSquare className="h-4 w-4" />
        <span>Task</span>
      </NavLink>
      {isSuperAdmin && (
        <NavLink
          to="/registration-codes"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
          activeClassName="bg-primary text-primary-foreground hover:bg-primary"
        >
          <Key className="h-4 w-4" />
          <span>Mã đăng ký</span>
        </NavLink>
      )}
    </div>
  );

  return (
    <nav className="bg-card border-b border-border shadow-sm sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-2 sm:gap-3">
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-8 w-8 sm:h-10 sm:w-10 rounded-full object-cover" />
            <span className="text-lg sm:text-xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              MiraiPay
            </span>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4">
            {user && !isMobile && (
              <div className="hidden md:flex">
                <NavigationLinks />
              </div>
            )}
            
            <MusicToggle />
            <ThemeToggle />
            
            {user && (
              <>
                {isMobile ? (
                  <Drawer>
                    <DrawerTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <Menu className="h-5 w-5" />
                      </Button>
                    </DrawerTrigger>
                    <DrawerContent>
                      <DrawerHeader>
                        <DrawerTitle className="text-center">Menu</DrawerTitle>
                      </DrawerHeader>
                      <div className="flex flex-col p-4 space-y-1">
                        <DrawerClose asChild>
                          <div>
                            <NavigationLinks />
                          </div>
                        </DrawerClose>
                        <div className="border-t border-border my-2" />
                        <DrawerClose asChild>
                          <div>
                            <AvatarUploadDialog 
                              currentAvatarUrl={userProfile?.avatar_url}
                              userEmail={user?.email}
                              onAvatarUpdated={refreshProfile}
                            />
                          </div>
                        </DrawerClose>
                        <DrawerClose asChild>
                          <div>
                            <ChangePasswordDialog />
                          </div>
                        </DrawerClose>
                        {isAdmin && (
                          <>
                            <DrawerClose asChild>
                              <Button 
                                variant="ghost" 
                                className="justify-start w-full" 
                                onClick={() => navigate('/user-management')}
                              >
                                <UserCog className="mr-2 h-4 w-4" />
                                Quản lý người dùng
                              </Button>
                            </DrawerClose>
                            <DrawerClose asChild>
                              <Button 
                                variant="ghost" 
                                className="justify-start w-full" 
                                onClick={() => navigate('/password-reset-requests')}
                              >
                                <UserX className="mr-2 h-4 w-4" />
                                Quản lý quên mật khẩu
                              </Button>
                            </DrawerClose>
                            <DrawerClose asChild>
                              <Button 
                                variant="ghost" 
                                className="justify-start w-full" 
                                onClick={() => navigate('/events')}
                              >
                                <Calendar className="mr-2 h-4 w-4" />
                                Quản lý sự kiện
                              </Button>
                            </DrawerClose>
                          </>
                        )}
                        {isSuperAdmin && (
                          <DrawerClose asChild>
                            <Button 
                              variant="ghost" 
                              className="justify-start w-full" 
                              onClick={() => navigate('/sync-accounts')}
                            >
                              <RefreshCw className="mr-2 h-4 w-4" />
                              Đồng bộ tài khoản
                            </Button>
                          </DrawerClose>
                        )}
                        <DrawerClose asChild>
                          <Button 
                            variant="ghost" 
                            className="justify-start text-destructive w-full" 
                            onClick={handleLogout}
                          >
                            <LogOut className="mr-2 h-4 w-4" />
                            Đăng xuất
                          </Button>
                        </DrawerClose>
                      </div>
                    </DrawerContent>
                  </Drawer>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="rounded-full">
                        <Avatar>
                          <AvatarImage src={userProfile?.avatar_url || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {user.email?.[0]?.toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>
                        <div className="flex flex-col space-y-1">
                          <p className="text-sm font-medium">Tài khoản</p>
                          <p className="text-xs text-muted-foreground truncate max-w-[200px]">{user.email}</p>
                          {userRole && (
                            <p className="text-xs text-primary font-medium capitalize">{userRole}</p>
                          )}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <AvatarUploadDialog 
                          currentAvatarUrl={userProfile?.avatar_url}
                          userEmail={user?.email}
                          onAvatarUpdated={refreshProfile}
                        />
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <ChangePasswordDialog />
                      </DropdownMenuItem>
                      {isAdmin && (
                        <>
                          <DropdownMenuItem onClick={() => navigate('/user-management')}>
                            <UserCog className="mr-2 h-4 w-4" />
                            Quản lý người dùng
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate('/password-reset-requests')}>
                            <UserX className="mr-2 h-4 w-4" />
                            Quản lý quên mật khẩu
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate('/events')}>
                            <Calendar className="mr-2 h-4 w-4" />
                            Quản lý sự kiện
                          </DropdownMenuItem>
                        </>
                      )}
                      {isSuperAdmin && (
                        <DropdownMenuItem onClick={() => navigate('/sync-accounts')}>
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Đồng bộ tài khoản
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={handleLogout}>
                        <LogOut className="mr-2 h-4 w-4" />
                        Đăng xuất
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
