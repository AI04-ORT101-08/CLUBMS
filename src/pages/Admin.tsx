import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Wallet, Activity, UserCog, Trash2, Shield, Settings, Calendar, Monitor, FileSpreadsheet } from "lucide-react";
import KioskManagement from "@/components/KioskManagement";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, Area, AreaChart } from 'recharts';

const Admin = () => {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [showTransactionsDialog, setShowTransactionsDialog] = useState(false);
  const [showRevenueDialog, setShowRevenueDialog] = useState(false);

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

  const handleDeleteAccount = async () => {
    if (!member?.id) {
      toast.error("Không tìm thấy thông tin thành viên");
      return;
    }

    setIsDeleting(true);
    try {
      const { error } = await supabase.functions.invoke('delete-member', {
        body: { memberId: member.id }
      });

      if (error) throw error;

      toast.success("Tài khoản đã được xóa thành công");
      
      // Sign out and redirect
      await supabase.auth.signOut();
      navigate('/auth');
    } catch (error: any) {
      console.error('Error deleting account:', error);
      toast.error(error.message || "Có lỗi xảy ra khi xóa tài khoản");
    } finally {
      setIsDeleting(false);
    }
  };

  // Giao diện cho user thường
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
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
                  Chi tiết tài khoản MiraiPay của bạn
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

            {member && (
              <Card className="border-destructive/20 shadow-[var(--shadow-soft)]">
                <CardHeader>
                  <CardTitle className="text-destructive">Khu vực nguy hiểm</CardTitle>
                  <CardDescription>
                    Hành động này không thể hoàn tác
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="w-full">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Xóa tài khoản của tôi
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Bạn có chắc chắn muốn xóa tài khoản?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Hành động này không thể hoàn tác. Tất cả thông tin tài khoản của bạn sẽ bị xóa vĩnh viễn khỏi hệ thống, bao gồm:
                          <ul className="list-disc list-inside mt-2 space-y-1">
                            <li>Thông tin thành viên</li>
                            <li>Tài khoản đăng nhập</li>
                            <li>Hồ sơ cá nhân</li>
                          </ul>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Hủy</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeleteAccount}
                          disabled={isDeleting}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>
            )}

            {member && (
              <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
                <CardHeader>
                  <CardTitle>Thành viên cùng ban</CardTitle>
                  <CardDescription>
                    Danh sách thành viên ban {member.department}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {departmentError && (
                    <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
                      Không thể tải danh sách thành viên. Vui lòng thử lại sau.
                    </div>
                  )}
                  {!departmentError && !departmentMembers && (
                    <div className="text-center text-muted-foreground py-4">
                      Đang tải danh sách thành viên...
                    </div>
                  )}
                  {departmentMembers && departmentMembers.length === 0 && (
                    <div className="text-center text-muted-foreground py-4">
                      Chưa có thành viên nào trong ban này
                    </div>
                  )}
                  {departmentMembers && departmentMembers.length > 0 && (
                    <div className="space-y-2">
                      {departmentMembers.map((m: any) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between p-3 border border-border rounded-lg hover:bg-secondary/50 transition-colors"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{m.name}</p>
                              {m.isLeader && (
                                <Badge variant="default" className="gap-1 text-xs">
                                  <Shield className="h-3 w-3" />
                                  Trưởng ban
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">{m.mssv} • {m.khoa}</p>
                          </div>
                          {m.email && (
                            <p className="text-sm text-muted-foreground">{m.email}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Giao diện cho admin
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">Quản lý hệ thống thanh toán MiraiPay</p>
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
        </div>

        <KioskManagement />

        <Card className="border-primary/20 shadow-[var(--shadow-soft)] mt-6">
          <CardHeader>
            <CardTitle>Chào mừng đến Admin Dashboard</CardTitle>
            <CardDescription>
              Đây là nơi quản lý toàn bộ hệ thống thanh toán MiraiPay
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Các chức năng chi tiết sẽ được thêm vào sau. Hiện tại bạn có thể điều hướng giữa các trang
              thông qua menu phía trên.
            </p>
          </CardContent>
        </Card>

        {/* Transactions Dialog */}
        <Dialog open={showTransactionsDialog} onOpenChange={setShowTransactionsDialog}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Chi tiết giao dịch</DialogTitle>
            </DialogHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Người chuyển</TableHead>
                  <TableHead>Quỹ</TableHead>
                  <TableHead>Số tiền</TableHead>
                  <TableHead>Mã giao dịch</TableHead>
                  <TableHead>Thời gian</TableHead>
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
                    <TableCell className="font-medium">
                      {Number(payment.amount).toLocaleString('vi-VN')} đ
                    </TableCell>
                    <TableCell className="font-mono text-xs">{payment.transaction_code}</TableCell>
                    <TableCell className="text-sm">
                      {new Date(payment.created_at).toLocaleString('vi-VN')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
      </main>
    </div>
  );
};

export default Admin;
