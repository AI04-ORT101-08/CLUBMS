import { useMiraiSpaceEnabled } from "@/hooks/useFeatureFlag";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Users, UserCog, UserPlus, Calendar, FileSpreadsheet,
  Settings, Bug, Sparkles, Radio, LayoutDashboard, Home, PanelLeftClose, PanelRightClose, Bot, Gamepad2, Stamp, Mail, Building2, Wallet, X
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";

interface AdminSidebarProps {
  pendingRegistrations?: number;
  pendingBugCount?: number;
  pendingCount?: number;
  onOpenSpaceMod?: () => void;
  onOpenBgPayments?: () => void;
}

const AdminSidebar = ({
  pendingRegistrations = 0,
  pendingBugCount = 0,
  pendingCount = 0,
  onOpenSpaceMod,
  onOpenBgPayments,
}: AdminSidebarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";
  const { enabled: spaceEnabled } = useMiraiSpaceEnabled();

  const isActive = (path: string) => location.pathname === path;

  type Item = { label: string; icon: any; path?: string; action?: () => void; color: string; badge?: number };
  const groups: { title: string; items: Item[] }[] = [
    { title: 'Sự kiện', items: [
      { label: 'Sự kiện & vé', icon: Calendar, path: '/events', color: 'text-muted-foreground' },
      { label: 'Quét thanh toán', icon: Radio, action: onOpenBgPayments, color: 'text-muted-foreground', badge: pendingCount },
    ]},
    { title: 'Thành viên', items: [
      { label: 'Danh sách', icon: Users, path: '/members', color: 'text-muted-foreground' },
      { label: 'Duyệt đăng ký', icon: UserPlus, path: '/registration-requests', color: 'text-muted-foreground', badge: pendingRegistrations },
      { label: 'Tài khoản & quyền', icon: UserCog, path: '/user-management', color: 'text-muted-foreground' },
    ]},
    { title: 'Tài chính & dữ liệu', items: [
      { label: 'Quỹ CLB', icon: Wallet, path: '/club-funds', color: 'text-muted-foreground' },
      { label: 'Google Sheets', icon: FileSpreadsheet, path: '/google-sheets', color: 'text-muted-foreground' },
    ]},
    { title: 'Liên lạc', items: [
      { label: 'Email nội bộ', icon: Mail, path: '/admin/club-email', color: 'text-muted-foreground' },
      { label: 'Discord', icon: Bot, path: '/discord', color: 'text-muted-foreground' },
    ]},
    { title: 'Hệ thống', items: [
      { label: 'Cài đặt', icon: Settings, path: '/system-settings', color: 'text-muted-foreground' },
      { label: 'Báo lỗi', icon: Bug, path: '/bug-reports', color: 'text-muted-foreground', badge: pendingBugCount },
      { label: 'Khách hàng', icon: Building2, path: '/admin/tenants', color: 'text-muted-foreground' },
      ...(spaceEnabled ? [
        { label: 'MiraiSpace', icon: Sparkles, action: onOpenSpaceMod, color: 'text-muted-foreground' },
        { label: 'Quiz', icon: Gamepad2, path: '/admin/quiz', color: 'text-muted-foreground' },
        { label: 'Stamp Collect', icon: Stamp, path: '/admin/stamps', color: 'text-muted-foreground' },
      ] : []),
    ]},
  ];

  const selectItem = (item: Pick<Item, 'path' | 'action'>) => {
    if (isMobile) setOpenMobile(false);
    if (item.action) item.action();
    else if (item.path) navigate(item.path);
  };

  return (
    <Sidebar side="right" variant="sidebar" collapsible="icon" className="admin-sidebar pt-16 pb-14">
      <SidebarHeader className="p-2 border-b border-sidebar-border">
        {isMobile && (
          <div className="flex items-center justify-between gap-2 px-2 py-3">
            <SheetTitle className="text-base">Menu quản trị</SheetTitle>
            <Button variant="ghost" size="icon" aria-label="Đóng menu quản trị" onClick={() => setOpenMobile(false)}><X className="h-5 w-5" /></Button>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => selectItem({ path: '/admin' })}
              isActive={isActive('/admin')}
              tooltip={collapsed ? 'Dashboard' : undefined}
              className="h-11 hover:bg-sidebar-accent data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
            >
              <LayoutDashboard className="h-4 w-4 text-primary shrink-0" />
              {!collapsed && <span className="text-sm font-semibold">Tổng quan</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel className="text-[11px] font-medium text-muted-foreground">
              {!collapsed ? group.title : ''}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      onClick={() => selectItem(item)}
                      isActive={item.path ? isActive(item.path) : false}
                      tooltip={collapsed ? item.label : undefined}
                      className="h-11 hover:bg-sidebar-accent data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
                    >
                      <item.icon className={`h-4 w-4 ${item.color} shrink-0`} />
                      {!collapsed && <span className="flex-1 text-sm">{item.label}</span>}
                      {!collapsed && !!item.badge && item.badge > 0 && (
                        <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-[10px] font-bold">{item.badge}</Badge>
                      )}
                      {collapsed && !!item.badge && item.badge > 0 && (
                        <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-destructive" />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        {/* Back to homepage */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => selectItem({ path: '/' })}
                  tooltip={collapsed ? 'Trang chủ' : undefined}
                  className="h-11 hover:bg-sidebar-accent"
                >
                  <Home className="h-4 w-4 text-muted-foreground shrink-0" />
                  {!collapsed && <span className="text-sm text-muted-foreground">Trang chủ</span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Toggle button inside sidebar */}
      <SidebarFooter className="p-2 border-t border-sidebar-border pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleSidebar}
              tooltip={collapsed ? 'Mở rộng' : undefined}
              className="hover:bg-sidebar-accent"
            >
              {isMobile ? (
                <><X className="h-4 w-4 text-muted-foreground shrink-0" /><span className="text-sm">Đóng menu</span></>
              ) : collapsed ? (
                <PanelLeftClose className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <>
                  <PanelRightClose className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">Thu gọn</span>
                </>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AdminSidebar;
