import { useState, useEffect } from "react";
import { NavLink } from "./NavLink";
import { 
  CheckSquare,
  CreditCard, 
  Globe,
  Home, 
   
  LogOut, 
  Menu, 
  MoreHorizontal,
  QrCode, 
  RefreshCw, 
  UserCog, 
  Wallet,
  UserX,
  Users,
  Calendar,
  Ticket,
  ShoppingCart,
  Wrench
} from "lucide-react";
import { useMaintenanceMode } from "@/hooks/useMaintenanceMode";
import { useToast } from "@/hooks/use-toast";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import miraiLogo from "@/assets/mirai-logo.jpg";
import f1Logo from "@/assets/f1-logo.png";
import { ThemeToggle } from "./ThemeToggle";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

// Maintenance Toggle Item component
const MaintenanceToggleItem = ({ onSignOut }: { onSignOut: () => Promise<void> }) => {
  const { isMaintenanceMode, toggleMaintenance, isToggling } = useMaintenanceMode();
  const { toast } = useToast();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const handleConfirm = async () => {
    const newState = !isMaintenanceMode;
    toggleMaintenance(newState, {
      onSuccess: async () => {
        toast({
          title: newState ? "Chế độ bảo trì đã bật" : "Chế độ bảo trì đã tắt",
          description: newState 
            ? "Đang đăng xuất tất cả người dùng..." 
            : "Hệ thống đã hoạt động bình thường",
        });
        setShowConfirmDialog(false);
        
        // If enabling maintenance, sign out all users including current admin
        if (newState) {
          await onSignOut();
        }
      },
      onError: (error: Error) => {
        toast({
          title: "Lỗi",
          description: error.message || "Không thể thay đổi chế độ bảo trì",
          variant: "destructive",
        });
        setShowConfirmDialog(false);
      }
    });
  };

  return (
    <>
      <DropdownMenuItem 
        onClick={(e) => {
          e.preventDefault();
          setShowConfirmDialog(true);
        }}
        disabled={isToggling}
        className={isMaintenanceMode ? "text-orange-600 dark:text-orange-400" : ""}
      >
        <Wrench className="mr-2 h-4 w-4" />
        {isToggling ? "Đang xử lý..." : isMaintenanceMode ? "Tắt bảo trì" : "Bật bảo trì"}
      </DropdownMenuItem>
      
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isMaintenanceMode ? "Tắt chế độ bảo trì?" : "Bật chế độ bảo trì?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isMaintenanceMode 
                ? "Hệ thống sẽ hoạt động trở lại bình thường và tất cả người dùng có thể truy cập."
                : "Tất cả người dùng (bao gồm cả bạn) sẽ bị đăng xuất khỏi hệ thống. Chỉ admin/superadmin mới có thể đăng nhập lại trong thời gian bảo trì."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isToggling}>Hủy</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirm}
              disabled={isToggling}
              className={isMaintenanceMode ? "" : "bg-destructive hover:bg-destructive/90"}
            >
              {isToggling ? "Đang xử lý..." : isMaintenanceMode ? "Tắt bảo trì" : "Bật bảo trì"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const Navigation = () => {
  const { user, userProfile, signOut, refreshProfile, isSuperAdmin, isAdmin, isDepartmentLeader, userRole } = useAuth();
  const navigate = useNavigate();
  
  const isMobile = useIsMobile();
  const [isF1Theme, setIsF1Theme] = useState(false);

  // Check if user has any assigned shopping sheets (RLS will restrict results to assigned users)
  const { data: hasShoppingAccess } = useQuery({
    queryKey: ["nav-shopping-access", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("google_sheets")
        .select("id")
        .not("shopping_mode_config", "is", null)
        .limit(1);

      if (error) return false;
      return (data?.length || 0) > 0;
    },
    enabled: !!user,
  });

  useEffect(() => {
    const checkTheme = () => {
      const theme = document.documentElement.getAttribute("data-theme");
      setIsF1Theme(theme === "f1");
    };

    checkTheme();

    // Observer to detect theme changes
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === "data-theme") {
          checkTheme();
        }
      });
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => observer.disconnect();
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const NavigationLinks = ({ closeOnClick = false }: { closeOnClick?: boolean }) => (
    <div className="flex md:flex-row flex-col md:items-center gap-1">
      {closeOnClick ? (
        <>
          <DrawerClose asChild>
            <NavLink
              to="/payment"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <CreditCard className="h-4 w-4" />
              <span>Payment</span>
            </NavLink>
          </DrawerClose>
          <DrawerClose asChild>
            <NavLink
              to="/kiosk"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <QrCode className="h-4 w-4" />
              <span>Kiosk</span>
            </NavLink>
          </DrawerClose>
          <DrawerClose asChild>
            <NavLink
              to="/club-funds"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary"
              activeClassName="bg-primary text-primary-foreground hover:bg-primary"
            >
              <Wallet className="h-4 w-4" />
              <span>Quỹ CLB</span>
            </NavLink>
          </DrawerClose>
        </>
      ) : (
        <>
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
        </>
      )}
      
      {/* Other menu - between Quỹ CLB and Thông báo */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:bg-secondary h-auto">
            <MoreHorizontal className="h-4 w-4" />
            <span className="hidden md:inline">Khác</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onClick={() => navigate('/admin')}>
            <Home className="mr-2 h-4 w-4" />
            Trang chủ
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/')}>
            <Globe className="mr-2 h-4 w-4" />
            Trang Hero
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/space')}>
            <Users className="mr-2 h-4 w-4" />
            MiraiSpace
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/tickets')}>
            <Ticket className="mr-2 h-4 w-4" />
            Vé của tôi
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/my-department')}>
            <Users className="mr-2 h-4 w-4" />
            Thành viên cùng ban
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate('/tasks')}>
            <CheckSquare className="mr-2 h-4 w-4" />
            Task
          </DropdownMenuItem>
          {hasShoppingAccess && (
            <DropdownMenuItem onClick={() => navigate('/shopping')}>
              <ShoppingCart className="mr-2 h-4 w-4" />
              Mua hàng
            </DropdownMenuItem>
          )}
          {/* Maintenance toggle - only for superadmin on desktop */}
          {isSuperAdmin && !isMobile && (
            <MaintenanceToggleItem onSignOut={handleLogout} />
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      
    </div>
  );

  return (
    <nav className="bg-white/10 backdrop-blur-md border-b border-white/20 shadow-sm fixed top-0 left-0 right-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div 
            className="flex items-center gap-1.5 sm:gap-2 cursor-pointer"
            onClick={() => navigate('/admin')}
          >
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-8 w-8 sm:h-10 sm:w-10 rounded-full object-cover" />
            {isF1Theme && (
              <>
                <span className="text-sm sm:text-base font-bold text-muted-foreground">×</span>
                <img src={f1Logo} alt="F1 Logo" className="h-5 sm:h-6 object-contain" />
              </>
            )}
            <span className="text-lg sm:text-xl font-bold text-primary ml-1">
              MyMirai
            </span>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4">
            {user && !isMobile && (
              <div className="hidden md:flex">
                <NavigationLinks />
              </div>
            )}
            
            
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
                        <NavigationLinks closeOnClick={true} />
                        <div className="border-t border-border my-2" />
                        <DrawerClose asChild>
                          <Button 
                            variant="ghost" 
                            className="justify-start w-full" 
                            onClick={() => navigate('/')}
                          >
                            <Globe className="mr-2 h-4 w-4" />
                            Trang Hero
                          </Button>
                        </DrawerClose>
                        <DrawerClose asChild>
                          <Button 
                            variant="ghost" 
                            className="justify-start w-full" 
                            onClick={() => navigate('/space')}
                          >
                            <Users className="mr-2 h-4 w-4" />
                            MiraiSpace
                          </Button>
                        </DrawerClose>
                        <div className="border-t border-border my-2" />
                        <AvatarUploadDialog 
                          currentAvatarUrl={userProfile?.avatar_url}
                          userEmail={user?.email}
                          onAvatarUpdated={refreshProfile}
                          inDrawer={true}
                        />
                        <ChangePasswordDialog inDrawer={true} />
                        <DrawerClose asChild>
                          <Button 
                            variant="ghost" 
                            className="justify-start w-full" 
                            onClick={() => navigate('/tickets')}
                          >
                            <Ticket className="mr-2 h-4 w-4" />
                            Vé của tôi
                          </Button>
                        </DrawerClose>
                        {hasShoppingAccess && (
                          <DrawerClose asChild>
                            <Button 
                              variant="ghost" 
                              className="justify-start w-full" 
                              onClick={() => navigate('/shopping')}
                            >
                              <ShoppingCart className="mr-2 h-4 w-4" />
                              Mua hàng
                            </Button>
                          </DrawerClose>
                        )}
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
                      <div className="pb-16" />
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
