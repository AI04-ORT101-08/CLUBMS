import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Wallet, Activity, UserCog, Shield, Settings, Calendar, Monitor, FileSpreadsheet, UserPlus, Volume2, Radio, Gamepad2, CheckCircle, Bug, Sparkles, X, Search, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useState } from "react";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, Area, AreaChart } from 'recharts';

const Admin = () => {
  const navigate = useNavigate();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const [showTransactionsDialog, setShowTransactionsDialog] = useState(false);
  const [showRevenueDialog, setShowRevenueDialog] = useState(false);
  const [showBgPaymentsDialog, setShowBgPaymentsDialog] = useState(false);
  const [showBugReportsDialog, setShowBugReportsDialog] = useState(false); // kept for compat but unused
  const [showSpaceModDialog, setShowSpaceModDialog] = useState(false);
  const [modSearchQuery, setModSearchQuery] = useState("");
  const [addingModId, setAddingModId] = useState<string | null>(null);
  const [removingModId, setRemovingModId] = useState<string | null>(null);
  const { pendingCount, pendingPayments, manualConfirm } = useBackgroundPayment();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      if (error) {
        console.error('Profile query error:', error);
        throw error;
      }
      return data;
    },
    enabled: !!user?.id,
    retry: 3,
    retryDelay: 1000,
  });

  const { data: member } = useQuery({
    queryKey: ['member', profile?.email],
    queryFn: async () => {
      if (!profile?.email) return null;
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('email', profile.email)
        .maybeSingle();
      
      if (error) {
        console.error('Member query error:', error);
        return null;
      }
      return data;
    },
    enabled: !!profile?.email,
    retry: 2,
    retryDelay: 500,
  });

  const { data: departmentMembers, error: departmentError } = useQuery({
    queryKey: ['department-members', member?.department],
    queryFn: async () => {
      if (!member?.department) return [];
      console.log('Querying department members for:', member.department);
      const { data: members, error } = await supabase
        .from('members')
        .select('*')
        .eq('department', member.department)
        .order('name');
      
      if (error) {
        console.error('Department members query error:', error);
        throw error;
      }

      // Get profiles and roles to identify department leaders
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, email');
      
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'department_leader');

      // Map emails to leader status
      const leaderEmails = new Set<string>();
      roles?.forEach(role => {
        const profile = profiles?.find(p => p.id === role.user_id);
        if (profile?.email) {
          leaderEmails.add(profile.email.toLowerCase());
        }
      });

      // Add isLeader flag to members
      const membersWithLeaderFlag = members?.map(m => ({
        ...m,
        isLeader: m.email ? leaderEmails.has(m.email.toLowerCase()) : false
      }));

      console.log('Department members found:', membersWithLeaderFlag?.length);
      return membersWithLeaderFlag;
    },
    enabled: !!member?.department && !isAdmin,
    retry: 2,
    retryDelay: 500,
  });

  const { data: activeFundsCount } = useQuery({
    queryKey: ['active-funds-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('club_funds')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);
      
      if (error) {
        console.error('Active funds count error:', error);
        return 0;
      }
      return count || 0;
    },
    enabled: !isAdmin,
  });

  // Query for completed payments statistics (admin only)
  const { data: completedPayments } = useQuery({
    queryKey: ['completed-payments-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fund_payments')
        .select(`
          *,
          user:profiles!user_id(full_name, email),
          fund:club_funds(name)
        `)
        .eq('status', 'completed')
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('Completed payments query error:', error);
        return [];
      }
      return data || [];
    },
    enabled: isAdmin,
  });

  const totalTransactions = completedPayments?.length || 0;
  const totalRevenue = completedPayments?.reduce((sum, payment) => sum + Number(payment.amount), 0) || 0;
  const averageTransaction = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;

  // Query for events count (admin only)
  const { data: eventsCount } = useQuery({
    queryKey: ['events-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true });
      
      if (error) {
        console.error('Events count error:', error);
        return 0;
      }
      return count || 0;
    },
    enabled: isAdmin,
  });

  // Query for bug reports (admin only)
  const { data: bugReports } = useQuery({
    queryKey: ['bug-reports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bug_reports')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Bug reports query error:', error);
        return [];
      }
      return data || [];
    },
    enabled: isAdmin,
  });

  const pendingBugCount = bugReports?.filter((r: any) => r.status === 'pending').length || 0;

  // Query for space moderators
  const { data: spaceModerators, refetch: refetchMods } = useQuery({
    queryKey: ['space-moderators'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('space_moderators')
        .select('id, user_id, created_at')
        .order('created_at', { ascending: false });
      if (error) return [];
      // Fetch profiles for moderators
      const userIds = (data || []).map((m: any) => m.user_id);
      if (userIds.length === 0) return [];
      const { data: profiles } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', userIds);
      return (data || []).map((m: any) => ({
        ...m,
        profile: profiles?.find((p: any) => p.id === m.user_id),
      }));
    },
    enabled: isAdmin,
  });

  // Query for club members (non-external) for moderator assignment
  const { data: clubMembers } = useQuery({
    queryKey: ['club-members-for-mod'],
    queryFn: async () => {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .neq('role', 'external' as any);
      if (!roles || roles.length === 0) return [];
      const userIds = [...new Set(roles.map((r: any) => r.user_id))];
      const { data: profiles } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', userIds);
      return (profiles || []).map((p: any) => ({
        ...p,
        roles: roles.filter((r: any) => r.user_id === p.id).map((r: any) => r.role),
      }));
    },
    enabled: isAdmin && showSpaceModDialog,
  });

  const addModerator = async (userId: string) => {
    setAddingModId(userId);
    const { error } = await supabase.from('space_moderators').insert({ user_id: userId, assigned_by: user?.id });
    if (error) {
      toast.error(error.message.includes('duplicate') ? 'Người này đã là moderator' : error.message);
    } else {
      toast.success('Đã thêm moderator');
      refetchMods();
    }
    setAddingModId(null);
  };

  const removeModerator = async (modId: string) => {
    setRemovingModId(modId);
    const { error } = await supabase.from('space_moderators').delete().eq('id', modId);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success('Đã xóa moderator');
      refetchMods();
    }
    setRemovingModId(null);
  };

  const filteredClubMembers = clubMembers?.filter((m: any) => {
    const modIds = new Set((spaceModerators || []).map((mod: any) => mod.user_id));
    if (modIds.has(m.id)) return false;
    if (!modSearchQuery) return true;
    const q = modSearchQuery.toLowerCase();
    return (m.full_name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q));
  }) || [];

  // Prepare chart data - group by date
  const chartData = completedPayments?.reduce((acc: any[], payment) => {
    const date = new Date(payment.created_at).toLocaleDateString('vi-VN');
    const existing = acc.find(item => item.date === date);
    if (existing) {
      existing.amount += Number(payment.amount);
      existing.count += 1;
    } else {
      acc.push({
        date,
        amount: Number(payment.amount),
        count: 1
      });
    }
    return acc;
  }, []) || [];


  // Giao diện cho user thường
  if (!isAdmin) {
    return (
       <div className="min-h-screen">
        <Navigation />
        <main className="container mx-auto px-4 py-4 sm:py-8">
          <div className="mb-6 sm:mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Thông tin cá nhân
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Xem thông tin tài khoản của bạn</p>
          </div>

          <div className="grid gap-4 sm:gap-6 mb-6 sm:mb-8">
            <Card 
              className="border-primary/20 shadow-[var(--shadow-soft)] cursor-pointer hover:shadow-[var(--shadow-medium)] transition-shadow"
              onClick={() => navigate('/club-funds')}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-primary" />
                    Quỹ CLB
                  </div>
                  {activeFundsCount && activeFundsCount > 0 && (
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                    </span>
                  )}
                </CardTitle>
                <CardDescription>
                  {activeFundsCount && activeFundsCount > 0 
                    ? `Có ${activeFundsCount} quỹ đang hoạt động` 
                    : 'Chưa có quỹ nào'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Nhấn để xem chi tiết các quỹ đóng góp của CLB
                </p>
              </CardContent>
            </Card>

            <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
              <CardHeader>
                <CardTitle>Thông tin thành viên</CardTitle>
                <CardDescription>
                  Chi tiết tài khoản MyMirai của bạn
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Họ và tên</p>
                  <p className="text-lg font-medium">{member?.name || profile?.full_name || 'Chưa cập nhật'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="text-lg font-medium">{profile?.email}</p>
                </div>
                {member && (
                  <>
                    <div>
                      <p className="text-sm text-muted-foreground">MSSV</p>
                      <p className="text-lg font-medium">{member.mssv}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Ban</p>
                      <p className="text-lg font-medium capitalize">{member.department}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Khóa</p>
                      <p className="text-lg font-medium">{member.khoa || 'Chưa xác định'}</p>
                    </div>
                    {member.phone && (
                      <div>
                        <p className="text-sm text-muted-foreground">Số điện thoại</p>
                        <p className="text-lg font-medium">{member.phone}</p>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card 
              className="border-primary/20 shadow-[var(--shadow-soft)] cursor-pointer hover:shadow-[var(--shadow-medium)] transition-shadow"
              onClick={() => navigate('/game')}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gamepad2 className="h-5 w-5 text-primary" />
                  Trò chơi
                </CardTitle>
                <CardDescription>Tài Xỉu realtime</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Nhấn để tham gia trò chơi cùng CLB
                </p>
              </CardContent>
            </Card>

          </div>
        </main>
      </div>
    );
  }

  // Giao diện cho admin
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">Quản lý hệ thống MyMirai</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/members")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý thành viên</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Xem danh sách</div>
              <p className="text-xs text-muted-foreground">Nhấn để quản lý</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/user-management")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý tài khoản</CardTitle>
              <UserCog className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Phân quyền</div>
              <p className="text-xs text-muted-foreground">Nhấn để quản lý</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => setShowTransactionsDialog(true)}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Tổng giao dịch</CardTitle>
              <Activity className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{totalTransactions}</div>
              <p className="text-xs text-muted-foreground">Giao dịch hoàn thành</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => setShowRevenueDialog(true)}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Doanh thu</CardTitle>
              <Wallet className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{totalRevenue.toLocaleString('vi-VN')} VNĐ</div>
              <p className="text-xs text-muted-foreground">Tổng thu từ quỹ</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/system-settings")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Cài đặt hệ thống</CardTitle>
              <Settings className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Tùy chỉnh</div>
              <p className="text-xs text-muted-foreground">Giao diện & hiệu ứng</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/events")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý sự kiện</CardTitle>
              <Calendar className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{eventsCount || 0}</div>
              <p className="text-xs text-muted-foreground">Sự kiện đang có</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/google-sheets")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Google Sheets</CardTitle>
              <FileSpreadsheet className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">Quản lý</div>
              <p className="text-xs text-muted-foreground">Kết nối & chỉnh sửa</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/registration-requests")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý đăng ký</CardTitle>
              <UserPlus className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Duyệt thành viên</div>
              <p className="text-xs text-muted-foreground">Phê duyệt yêu cầu đăng ký</p>
            </CardContent>
          </Card>

          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/game")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý trò chơi</CardTitle>
              <Gamepad2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Tài Xỉu</div>
              <p className="text-xs text-muted-foreground">Tạo phòng & quản lý game</p>
            </CardContent>
          </Card>

          <Card
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => setShowBgPaymentsDialog(true)}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quét nền</CardTitle>
              <div className="relative">
                <Radio className="h-4 w-4 text-primary" />
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{pendingCount}</div>
              <p className="text-xs text-muted-foreground">Giao dịch đang quét</p>
            </CardContent>
          </Card>

          <Card
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/bug-reports")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Báo cáo lỗi</CardTitle>
              <div className="relative">
                <Bug className="h-4 w-4 text-destructive" />
                {pendingBugCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-destructive"></span>
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{pendingBugCount}</div>
              <p className="text-xs text-muted-foreground">Lỗi chờ xử lý</p>
            </CardContent>
          </Card>
          <Card
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/kiosk-admin")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý Kiosk</CardTitle>
              <Monitor className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Kiosk</div>
              <p className="text-xs text-muted-foreground">Quản lý quầy bán vé</p>
            </CardContent>
          </Card>

          <Card
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/speaker-admin")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Loa xác nhận</CardTitle>
              <Volume2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Speaker</div>
              <p className="text-xs text-muted-foreground">Quản lý loa thanh toán</p>
            </CardContent>
          </Card>
        </div>

        <Card
          className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer mt-4"
          onClick={() => setShowSpaceModDialog(true)}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">MiraiSpace</CardTitle>
            <Sparkles className="h-4 w-4 text-pink-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-pink-500">{spaceModerators?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Moderator đang hoạt động</p>
          </CardContent>
        </Card>

        <Dialog open={showSpaceModDialog} onOpenChange={setShowSpaceModDialog}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto w-[95vw] sm:w-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-pink-500" />
                Quản lý Moderator MiraiSpace
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">Moderator hiện tại</h3>
              {isSuperAdmin && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border">
                  <Shield className="h-4 w-4 text-primary" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Superadmin</p>
                    <p className="text-xs text-muted-foreground">Mặc định có quyền moderator</p>
                  </div>
                  <Badge variant="secondary" className="text-xs">Mặc định</Badge>
                </div>
              )}
              {(spaceModerators || []).map((mod: any) => (
                <div key={mod.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border">
                  <div className="h-8 w-8 rounded-full bg-pink-500/20 flex items-center justify-center text-pink-500 text-xs font-bold shrink-0">
                    {mod.profile?.full_name?.charAt(0) || "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{mod.profile?.full_name || "Không rõ"}</p>
                    <p className="text-xs text-muted-foreground truncate">{mod.profile?.email}</p>
                  </div>
                  <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={removingModId === mod.id} onClick={() => removeModerator(mod.id)}>
                    {removingModId === mod.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                  </Button>
                </div>
              ))}
              {(!spaceModerators || spaceModerators.length === 0) && !isSuperAdmin && (
                <p className="text-sm text-muted-foreground text-center py-2">Chưa có moderator nào</p>
              )}
            </div>
            <div className="space-y-3 pt-2 border-t">
              <h3 className="text-sm font-semibold text-muted-foreground">Thêm moderator</h3>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input type="text" placeholder="Tìm thành viên CLB..." value={modSearchQuery} onChange={(e) => setModSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg bg-background" />
              </div>
              <div className="max-h-[200px] overflow-y-auto space-y-2">
                {filteredClubMembers.slice(0, 20).map((m: any) => (
                  <div key={m.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50">
                    <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                      {m.full_name?.charAt(0) || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{m.full_name || "Không rõ"}</p>
                      <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                    </div>
                    <Button size="sm" variant="outline" disabled={addingModId === m.id} onClick={() => addModerator(m.id)}>
                      {addingModId === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Thêm"}
                    </Button>
                  </div>
                ))}
                {filteredClubMembers.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-2">Không tìm thấy thành viên</p>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>


        {/* Transactions Dialog */}
        <Dialog open={showTransactionsDialog} onOpenChange={setShowTransactionsDialog}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto w-[95vw] sm:w-auto">
            <DialogHeader>
              <DialogTitle>Chi tiết giao dịch</DialogTitle>
            </DialogHeader>

            {/* Mobile: card layout */}
            <div className="sm:hidden space-y-3">
              {completedPayments?.map((payment: any) => (
                <div key={payment.id} className="p-3 rounded-lg border border-white/20 bg-white/10 backdrop-blur-md space-y-1">
                  <p className="font-medium text-sm">{payment.user?.full_name || 'N/A'}</p>
                  <p className="text-xs text-muted-foreground break-all">{payment.user?.email}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-muted-foreground">{payment.fund?.name || 'N/A'}</span>
                    <span className="text-sm font-bold text-primary">{Number(payment.amount).toLocaleString('vi-VN')} đ</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{new Date(payment.created_at).toLocaleString('vi-VN')}</p>
                </div>
              ))}
            </div>

            {/* Desktop: table layout */}
            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Người chuyển</TableHead>
                    <TableHead>Quỹ</TableHead>
                    <TableHead>Số tiền</TableHead>
                    <TableHead className="hidden md:table-cell">Mã giao dịch</TableHead>
                    <TableHead className="hidden md:table-cell">Thời gian</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {completedPayments?.map((payment: any) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{payment.user?.full_name || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground">{payment.user?.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>{payment.fund?.name || 'N/A'}</TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        {Number(payment.amount).toLocaleString('vi-VN')} đ
                      </TableCell>
                      <TableCell className="font-mono text-xs hidden md:table-cell">{payment.transaction_code}</TableCell>
                      <TableCell className="text-sm hidden md:table-cell whitespace-nowrap">
                        {new Date(payment.created_at).toLocaleString('vi-VN')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </DialogContent>
        </Dialog>

        {/* Revenue Dialog with Chart */}
        <Dialog open={showRevenueDialog} onOpenChange={setShowRevenueDialog}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Thống kê doanh thu</DialogTitle>
            </DialogHeader>
            <div className="space-y-6">
              {/* Statistics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Tổng doanh thu
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">
                      {totalRevenue.toLocaleString('vi-VN')} đ
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Số giao dịch
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">
                      {totalTransactions}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Trung bình/giao dịch
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">
                      {averageTransaction.toLocaleString('vi-VN')} đ
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Biểu đồ doanh thu theo ngày</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.1}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        stroke="hsl(var(--muted-foreground))"
                        style={{ fontSize: '12px' }}
                      />
                      <YAxis 
                        stroke="hsl(var(--muted-foreground))"
                        style={{ fontSize: '12px' }}
                      />
                      <Tooltip 
                        formatter={(value: number) => `${value.toLocaleString('vi-VN')} đ`}
                        labelFormatter={(label) => `Ngày: ${label}`}
                        contentStyle={{
                          backgroundColor: 'hsl(var(--popover))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Legend />
                      <Area 
                        type="monotone" 
                        dataKey="amount" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2}
                        fill="url(#colorRevenue)" 
                        name="Doanh thu (đ)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </DialogContent>
        </Dialog>

        {/* Background Payments Dialog */}
        <Dialog open={showBgPaymentsDialog} onOpenChange={setShowBgPaymentsDialog}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Giao dịch đang quét nền ({pendingCount})</DialogTitle>
            </DialogHeader>
            {pendingPayments.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">Không có giao dịch nào đang quét nền</p>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Người giao dịch</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Số tiền</TableHead>
                        <TableHead>Mã GD</TableHead>
                        <TableHead>Bắt đầu quét</TableHead>
                        <TableHead>Dừng quét</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Hành động</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingPayments.map((p: any) => {
                        const startTime = new Date(p.registeredAt);
                        const endTime = new Date(p.registeredAt + 30 * 60_000);
                        const elapsed = Date.now() - p.registeredAt;
                        const isExpired = elapsed >= 30 * 60_000;
                        const remaining = Math.max(0, Math.ceil((30 * 60_000 - elapsed) / 60_000));
                        const typeLabel = p.type === "event" ? "Vé sự kiện" : p.type === "fund" ? "Quỹ CLB" : "Loa";
                        const userName = p.type === "speaker" ? null : (p.payload?.userName || "Không rõ");
                        const amount = p.payload?.amount;
                        const transactionCode = p.payload?.transactionCode || p.payload?.registrationId || p.id;
                        const isMember = p.payload?.isMember ?? false;
                        
                        return (
                          <TableRow key={p.id}>
                            <TableCell>
                              <div className="flex flex-col gap-0.5">
                                <span className="font-medium text-sm">{userName ?? "Ẩn danh"}</span>
                                <Badge variant={isMember ? "default" : "outline"} className="w-fit text-[10px] px-1.5 py-0">
                                  {isMember ? "Thành viên" : "Người ngoài"}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{typeLabel}</Badge>
                            </TableCell>
                            <TableCell className="font-medium">
                              {amount ? `${Number(amount).toLocaleString('vi-VN')} đ` : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-xs max-w-[120px] truncate">
                              {transactionCode}
                            </TableCell>
                            <TableCell className="text-xs">
                              {startTime.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' })}
                            </TableCell>
                            <TableCell className="text-xs">
                              {endTime.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' })}
                              <span className="text-muted-foreground ml-1">({remaining}p)</span>
                            </TableCell>
                            <TableCell>
                              {isExpired ? (
                                <Badge variant="outline" className="text-red-400 border-red-400/50">Hết hạn</Badge>
                              ) : p.isActive ? (
                                <Badge className="bg-primary/20 text-primary">Đang mở</Badge>
                              ) : (
                                <Badge variant="outline" className="text-white/70 border-white/30">Quét nền</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {isExpired && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-xs border-green-500/50 text-green-400 hover:bg-green-500/20"
                                  disabled={confirmingId === p.id}
                                  onClick={async () => {
                                    setConfirmingId(p.id);
                                    await manualConfirm(p);
                                    setConfirmingId(null);
                                  }}
                                >
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  {confirmingId === p.id ? "Đang xử lý..." : "Xác nhận"}
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden space-y-3">
                  {pendingPayments.map((p: any) => {
                    const startTime = new Date(p.registeredAt);
                    const endTime = new Date(p.registeredAt + 30 * 60_000);
                    const elapsed = Date.now() - p.registeredAt;
                    const isExpired = elapsed >= 30 * 60_000;
                    const remaining = Math.max(0, Math.ceil((30 * 60_000 - elapsed) / 60_000));
                    const typeLabel = p.type === "event" ? "Vé sự kiện" : p.type === "fund" ? "Quỹ CLB" : "Loa";
                    const userName = p.type === "speaker" ? null : (p.payload?.userName || "Không rõ");
                    const amount = p.payload?.amount;
                    const transactionCode = p.payload?.transactionCode || p.payload?.registrationId || p.id;
                    const isMember = p.payload?.isMember ?? false;

                    return (
                      <Card key={p.id} className="border-white/20 bg-white/10 backdrop-blur-md">
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{userName ?? "Ẩn danh"}</span>
                              <Badge variant={isMember ? "default" : "outline"} className="text-[10px] px-1.5 py-0">
                                {isMember ? "TV" : "Ngoài"}
                              </Badge>
                            </div>
                            {isExpired ? (
                              <Badge variant="outline" className="text-red-400 border-red-400/50">Hết hạn</Badge>
                            ) : p.isActive ? (
                              <Badge className="bg-primary/20 text-primary">Đang mở</Badge>
                            ) : (
                              <Badge variant="outline" className="text-white/70 border-white/30">Quét nền</Badge>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <Badge variant="outline">{typeLabel}</Badge>
                            <span className="font-medium">
                              {amount ? `${Number(amount).toLocaleString('vi-VN')} đ` : "—"}
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <div className="flex justify-between">
                              <span>Mã GD:</span>
                              <span className="font-mono truncate max-w-[160px]">{transactionCode}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Bắt đầu:</span>
                              <span>{startTime.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' })}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Dừng quét:</span>
                              <span>
                                {endTime.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' })}
                                <span className="text-muted-foreground ml-1">({remaining}p)</span>
                              </span>
                            </div>
                          </div>
                          {isExpired && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full text-xs border-green-500/50 text-green-400 hover:bg-green-500/20 mt-2"
                              disabled={confirmingId === p.id}
                              onClick={async () => {
                                setConfirmingId(p.id);
                                await manualConfirm(p);
                                setConfirmingId(null);
                              }}
                            >
                              <CheckCircle className="h-3 w-3 mr-1" />
                              {confirmingId === p.id ? "Đang xử lý..." : "Xác nhận thủ công"}
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>



      </main>
    </div>
  );
};

export default Admin;
