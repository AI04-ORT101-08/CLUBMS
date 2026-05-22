import { useNavigate, useLocation } from "react-router-dom";
import {
  Users, UserCog, UserPlus, Calendar, FileSpreadsheet,
  Monitor, Volume2, Settings, Bug, Sparkles, Radio, LayoutDashboard, Home, PanelLeftClose, PanelRightClose, Bot, Gamepad2, Stamp, Mail, Building2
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
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";

  const isActive = (path: string) => location.pathname === path;

  const managementItems = [
    { label: 'Thành viên', icon: Users, path: '/members', color: 'text-blue-400' },
    { label: 'Phân quyền', icon: UserCog, path: '/user-management', color: 'text-violet-400' },
    { label: 'Đăng ký', icon: UserPlus, path: '/registration-requests', color: 'text-cyan-400', badge: pendingRegistrations },
    { label: 'Sự kiện', icon: Calendar, path: '/events', color: 'text-blue-400' },
    
    { label: 'Google Sheets', icon: FileSpreadsheet, path: '/google-sheets', color: 'text-green-400' },
    { label: 'Speaker', icon: Volume2, path: '/speaker-admin', color: 'text-teal-400' },
    { label: 'Discord', icon: Bot, path: '/discord', color: 'text-indigo-400' },
    { label: 'Quiz', icon: Gamepad2, path: '/admin/quiz', color: 'text-fuchsia-400' },
    { label: 'Stamp Collect', icon: Stamp, path: '/admin/stamps', color: 'text-orange-400' },
    { label: 'Email nội bộ', icon: Mail, path: '/admin/club-email', color: 'text-rose-400' },
    { label: 'Khách hàng', icon: Building2, path: '/admin/tenants', color: 'text-emerald-400' },
  ];

  const systemItems = [
    { label: 'Cài đặt', icon: Settings, path: '/system-settings', color: 'text-primary' },
    { label: 'Báo lỗi', icon: Bug, path: '/bug-reports', color: 'text-red-400', badge: pendingBugCount },
    { label: 'MiraiSpace', icon: Sparkles, action: onOpenSpaceMod, color: 'text-pink-400' },
    { label: 'Quét nền', icon: Radio, action: onOpenBgPayments, color: 'text-amber-400', badge: pendingCount },
  ];

  return (
    <Sidebar side="right" variant="floating" collapsible="icon" className="admin-sidebar pt-[72px] pb-14 pr-2">
      <SidebarHeader className="p-2 border-b border-white/10">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => navigate('/admin')}
              isActive={isActive('/admin')}
              tooltip={collapsed ? 'Dashboard' : undefined}
              className="hover:bg-white/5 data-[active=true]:bg-white/10"
            >
              <LayoutDashboard className="h-4 w-4 text-primary shrink-0" />
              {!collapsed && <span className="text-sm font-semibold text-foreground">Dashboard</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {!collapsed ? 'Quản lý' : ''}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managementItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    onClick={() => navigate(item.path)}
                    isActive={isActive(item.path)}
                    tooltip={collapsed ? item.label : undefined}
                    className="hover:bg-white/5 data-[active=true]:bg-white/10"
                  >
                    <item.icon className={`h-4 w-4 ${item.color} shrink-0`} />
                    {!collapsed && (
                      <span className="flex-1 text-sm">{item.label}</span>
                    )}
                    {!collapsed && item.badge && item.badge > 0 && (
                      <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-[10px] font-bold">
                        {item.badge}
                      </Badge>
                    )}
                    {collapsed && item.badge && item.badge > 0 && (
                      <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-destructive" />
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {!collapsed ? 'Hệ thống' : ''}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    onClick={() => item.action ? item.action() : navigate(item.path!)}
                    isActive={item.path ? isActive(item.path) : false}
                    tooltip={collapsed ? item.label : undefined}
                    className="hover:bg-white/5 data-[active=true]:bg-white/10"
                  >
                    <item.icon className={`h-4 w-4 ${item.color} shrink-0`} />
                    {!collapsed && (
                      <span className="flex-1 text-sm">{item.label}</span>
                    )}
                    {!collapsed && item.badge && item.badge > 0 && (
                      <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-[10px] font-bold">
                        {item.badge}
                      </Badge>
                    )}
                    {collapsed && item.badge && item.badge > 0 && (
                      <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-destructive" />
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Back to homepage */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => navigate('/')}
                  tooltip={collapsed ? 'Trang chủ' : undefined}
                  className="hover:bg-white/5"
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
      <SidebarFooter className="p-2 border-t border-white/10">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleSidebar}
              tooltip={collapsed ? 'Mở rộng' : undefined}
              className="hover:bg-white/5"
            >
              {collapsed ? (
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
