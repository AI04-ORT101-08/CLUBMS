import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Wallet, Activity, UserCog, Shield, Settings, Calendar, Monitor, FileSpreadsheet, UserPlus, Volume2, Radio, Gamepad2, CheckCircle, Bug, Sparkles, X, Search, ArrowUpRight, Clock, PanelLeft, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, Area, AreaChart, PieChart, Pie, Cell } from 'recharts';
import { SidebarProvider } from "@/components/ui/sidebar";
import AdminSidebar from "@/components/AdminSidebar";

import { FancySpinner } from "@/components/FancySpinner";
const Admin = () => {
  const navigate = useNavigate();
  const { user, isAdmin, isSuperAdmin, userRole } = useAuth();

  // Tenant admins go to their own dashboard
  useEffect(() => {
    if (userRole === 'tenant_admin') {
      navigate('/tenant', { replace: true });
    }
  }, [userRole, navigate]);
  const [showTransactionsDialog, setShowTransactionsDialog] = useState(false);
  const [showDeptMembers, setShowDeptMembers] = useState(false);
  const [showRevenueDialog, setShowRevenueDialog] = useState(false);
  const [showBgPaymentsDialog, setShowBgPaymentsDialog] = useState(false);
  const [showBugReportsDialog, setShowBugReportsDialog] = useState(false); // kept for compat but unused
  const [showSpaceModDialog, setShowSpaceModDialog] = useState(false);
  const [modSearchQuery, setModSearchQuery] = useState("");
  const [addingModId, setAddingModId] = useState<string | null>(null);
  const [removingModId, setRemovingModId] = useState<string | null>(null);
  const { pendingCount, pendingPayments, manualConfirm } = useBackgroundPayment();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [mKeyCount, setMKeyCount] = useState(0);
  const [revenueRevealed, setRevenueRevealed] = useState(false);

  // Secret key combo: press 'm' 10 times to reveal revenue
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        setMKeyCount(prev => {
          const next = prev + 1;
          if (next >= 10) {
            setRevenueRevealed(true);
            return 0;
          }
          return next;
        });
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Reset on any other printable key
        setMKeyCount(0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  // Query for completed event registrations revenue (admin only)
  const { data: eventRevenueData } = useQuery({
    queryKey: ['event-revenue-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('event_registrations')
        .select('total_amount')
        .eq('payment_status', 'completed');
      if (error) {
        console.error('Event revenue query error:', error);
        return [];
      }
      return data || [];
    },
    enabled: isAdmin,
  });

  // Query for paid donations revenue (admin only)
  const { data: donationRevenueData } = useQuery({
    queryKey: ['donation-revenue-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('donations')
        .select('amount')
        .eq('status', 'paid');
      if (error) {
        console.error('Donation revenue query error:', error);
        return [];
      }
      return data || [];
    },
    enabled: isAdmin,
  });

  const eventRevenue = eventRevenueData?.reduce((sum, r: any) => sum + Number(r.total_amount || 0), 0) || 0;
  const donationRevenue = donationRevenueData?.reduce((sum, r: any) => sum + Number(r.amount || 0), 0) || 0;
  const fundRevenue = totalRevenue;
  const grandTotalRevenue = fundRevenue + eventRevenue + donationRevenue;

  // Query for members count
  const { data: membersCount } = useQuery({
    queryKey: ['members-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('members')
        .select('*', { count: 'exact', head: true });
      if (error) return 0;
      return count || 0;
    },
    enabled: isAdmin,
  });

  // Query for registration requests
  const { data: registrationRequests } = useQuery({
    queryKey: ['registration-requests-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('registration_requests')
        .select('id, status, created_at')
        .order('created_at', { ascending: false });
      if (error) return [];
      return data || [];
    },
    enabled: isAdmin,
  });

  const pendingRegistrations = registrationRequests?.filter((r: any) => r.status === 'pending').length || 0;

  // Query for events count (admin only)
  const { data: eventsCount } = useQuery({
    queryKey: ['events-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true });
      if (error) return 0;
      return count || 0;
    },
    enabled: isAdmin,
  });

  // Query for accounts count
  const { data: accountsCount } = useQuery({
    queryKey: ['accounts-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });
      if (error) return 0;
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
      if (error) return [];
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
        <main className="container mx-auto px-4 py-6 sm:py-10 max-w-5xl space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Xin chào, {member?.name || profile?.full_name || 'bạn'} 👋
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Quản lý tài khoản và hoạt động của bạn</p>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Quỹ CLB', icon: Wallet, path: '/club-funds', color: 'text-emerald-400', bg: 'bg-emerald-500/15', badge: activeFundsCount },
              { label: 'Trò chơi', icon: Gamepad2, path: '/game', color: 'text-orange-400', bg: 'bg-orange-500/15' },
              { label: 'Vé của tôi', icon: Calendar, path: '/tickets', color: 'text-blue-400', bg: 'bg-blue-500/15' },
              { label: 'MiraiSpace', icon: Sparkles, path: '/space', color: 'text-pink-400', bg: 'bg-pink-500/15' },
            ].map((item) => (
              <button key={item.label} onClick={() => navigate(item.path)} className="text-left group">
                <Card className="border-white/10 hover:border-primary/30 transition-all duration-300 group-hover:shadow-[var(--shadow-glow)] h-full">
                  <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                    <div className={`h-10 w-10 rounded-xl ${item.bg} flex items-center justify-center relative`}>
                      <item.icon className={`h-5 w-5 ${item.color}`} />
                      {item.badge && item.badge > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-foreground">{item.label}</span>
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>

          {/* Two Column Layout: Info + Department Members */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Member Info - 3 cols */}
            <Card className="border-white/10 lg:col-span-3">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Thông tin thành viên</CardTitle>
                    <CardDescription className="text-xs">Tài khoản MyMirai của bạn</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Họ và tên', value: member?.name || profile?.full_name || 'Chưa cập nhật' },
                    { label: 'Email', value: profile?.email, truncate: true },
                    ...(member ? [
                      { label: 'MSSV', value: member.mssv },
                      { label: 'Ban', value: member.department, capitalize: true },
                      { label: 'Khóa', value: member.khoa || 'Chưa xác định' },
                      ...(member.phone ? [{ label: 'Số điện thoại', value: member.phone }] : []),
                    ] : []),
                  ].map((field: any) => (
                    <div key={field.label} className="space-y-0.5 p-2.5 rounded-lg bg-white/5">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{field.label}</p>
                      <p className={`text-sm font-semibold text-foreground ${field.truncate ? 'truncate' : ''} ${field.capitalize ? 'capitalize' : ''}`}>
                        {field.value}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Department Members - 2 cols */}
            {member?.department && departmentMembers && departmentMembers.length > 0 && (
              <Card className="border-white/10 lg:col-span-2">
                <CardHeader className="pb-2">
                  <button
                    onClick={() => setShowDeptMembers(!showDeptMembers)}
                    className="flex items-center gap-3 w-full text-left"
                  >
                    <div className="h-10 w-10 rounded-xl bg-accent/15 flex items-center justify-center shrink-0">
                      <Users className="h-5 w-5 text-accent-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base capitalize">Ban {member.department}</CardTitle>
                      <CardDescription className="text-xs">{departmentMembers.length} thành viên</CardDescription>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${showDeptMembers ? 'rotate-180' : ''}`} />
                  </button>
                </CardHeader>
                {showDeptMembers && (
                  <CardContent className="pt-1">
                    <div className="space-y-1 max-h-[320px] overflow-y-auto scrollbar-thin pr-1">
                      {departmentMembers.map((m: any) => {
                        const obscuredMssv = m.mssv ? m.mssv.substring(0, 2) + 'X'.repeat(m.mssv.length - 2) : '';
                        const obscuredPhone = m.phone ? m.phone.substring(0, 2) + '***' + m.phone.substring(m.phone.length - 2) : '';
                        return (
                          <div key={m.id} className="flex items-center gap-2.5 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">
                            <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                              <span className="text-[11px] font-bold text-primary">{m.name?.charAt(0)?.toUpperCase()}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-medium text-foreground truncate">{m.name}</p>
                                {m.isLeader && (
                                  <Badge variant="outline" className="text-[9px] px-1 py-0 leading-tight border-amber-500/50 text-amber-400 shrink-0">
                                    TB
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[10px] text-muted-foreground truncate">
                                {obscuredMssv}{m.khoa ? ` · ${m.khoa}` : ''}{obscuredPhone ? ` · ${obscuredPhone}` : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                )}
              </Card>
            )}
          </div>

          {/* Fund status */}
          {activeFundsCount && activeFundsCount > 0 && (
            <button onClick={() => navigate('/club-funds')} className="w-full group">
              <Card className="border-white/10 hover:border-emerald-500/30 transition-all duration-300">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <Wallet className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-sm font-medium text-foreground">Có {activeFundsCount} quỹ đang hoạt động</p>
                    <p className="text-xs text-muted-foreground">Nhấn để xem chi tiết và đóng góp</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-emerald-400 transition-colors" />
                </CardContent>
              </Card>
            </button>
          )}
        </main>
      </div>
    );
  }

  const CHART_COLORS = ['hsl(0, 73%, 65%)', 'hsl(200, 70%, 55%)', 'hsl(150, 60%, 45%)', 'hsl(45, 90%, 55%)', 'hsl(280, 60%, 55%)'];

  // Recent transactions for activity feed
  const recentTransactions = completedPayments?.slice(0, 5) || [];

  // Transaction count by fund for pie chart
  const fundBreakdown = completedPayments?.reduce((acc: any[], payment: any) => {
    const fundName = payment.fund?.name || 'Khác';
    const existing = acc.find(item => item.name === fundName);
    if (existing) {
      existing.value += Number(payment.amount);
    } else {
      acc.push({ name: fundName, value: Number(payment.amount) });
    }
    return acc;
  }, []) || [];

  // Giao diện cho admin
  return (
    <div className="min-h-screen">
      <Navigation />
      <SidebarProvider>
        <div className="flex w-full min-h-[calc(100vh-64px)]">
          <main className="flex-1 px-4 sm:px-6 py-4 sm:py-6 space-y-6 overflow-auto">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
                  Dashboard
                </h1>
              </div>
              <p className="text-xs text-muted-foreground hidden sm:block">
                <Clock className="h-3 w-3 inline mr-1" />
                {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'Thành viên', value: membersCount || 0, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/15', onClick: () => navigate("/members") },
                { label: 'Tài khoản', value: accountsCount || 0, icon: UserCog, color: 'text-violet-400', bg: 'bg-violet-500/15', onClick: () => navigate("/user-management") },
                { label: 'Giao dịch', value: totalTransactions, icon: Activity, color: 'text-primary', bg: 'bg-primary/15', onClick: () => setShowTransactionsDialog(true) },
                { label: 'Doanh thu', value: totalRevenue > 0 ? `${(totalRevenue / 1000000).toFixed(1)}M` : '0', suffix: 'đ', icon: Wallet, color: 'text-emerald-400', bg: 'bg-emerald-500/15', onClick: () => setShowRevenueDialog(true) },
                { label: 'Sự kiện', value: eventsCount || 0, icon: Calendar, color: 'text-amber-400', bg: 'bg-amber-500/15', onClick: () => navigate("/events") },
              ].map((stat) => (
                <button key={stat.label} onClick={stat.onClick} className="text-left group">
                  <Card className="border-white/10 hover:border-primary/30 transition-all duration-300 group-hover:shadow-[var(--shadow-glow)]">
                    <CardContent className="p-3 sm:p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <div className={`h-7 w-7 rounded-lg ${stat.bg} flex items-center justify-center`}>
                          <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
                        </div>
                        <ArrowUpRight className="h-3 w-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <p className="text-xl sm:text-2xl font-bold text-foreground">
                        {stat.value}{stat.suffix && <span className="text-xs font-normal text-muted-foreground ml-0.5">{stat.suffix}</span>}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
                    </CardContent>
                  </Card>
                </button>
              ))}
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Revenue Chart */}
              <Card className="border-white/10 lg:col-span-2">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">Doanh thu theo ngày</CardTitle>
                    <button onClick={() => setShowRevenueDialog(true)} className="text-xs text-primary hover:underline">Chi tiết →</button>
                  </div>
                </CardHeader>
                <CardContent className="pb-4">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorRevDash" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.6}/>
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.05}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="date" stroke="rgba(255,255,255,0.3)" style={{ fontSize: '10px' }} tickLine={false} axisLine={false} />
                        <YAxis stroke="rgba(255,255,255,0.3)" style={{ fontSize: '10px' }} tickLine={false} axisLine={false} tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(0)}M` : v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
                        <Tooltip
                          formatter={(value: number) => [`${value.toLocaleString('vi-VN')} đ`, 'Doanh thu']}
                          contentStyle={{ backgroundColor: 'hsl(0 0% 10%)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', fontSize: '12px' }}
                          labelStyle={{ color: 'rgba(255,255,255,0.7)' }}
                        />
                        <Area type="monotone" dataKey="amount" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#colorRevDash)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">Chưa có dữ liệu giao dịch</div>
                  )}
                </CardContent>
              </Card>

              {/* Fund Breakdown Pie */}
              <Card className="border-white/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Phân bổ theo quỹ</CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  {fundBreakdown.length > 0 ? (
                    <div>
                      <ResponsiveContainer width="100%" height={150}>
                        <PieChart>
                          <Pie data={fundBreakdown} cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={3} dataKey="value">
                            {fundBreakdown.map((_: any, index: number) => (
                              <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number) => `${value.toLocaleString('vi-VN')} đ`} contentStyle={{ backgroundColor: 'hsl(0 0% 10%)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', fontSize: '11px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="space-y-1 mt-2">
                        {fundBreakdown.slice(0, 4).map((item: any, i: number) => (
                          <div key={item.name} className="flex items-center gap-2 text-xs">
                            <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                            <span className="truncate text-muted-foreground flex-1">{item.name}</span>
                            <span className="font-medium text-foreground">{(item.value / 1000).toFixed(0)}K</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">Chưa có dữ liệu</div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity + Transaction Count Bar Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Recent Activity */}
              <Card className="border-white/10">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">Hoạt động gần đây</CardTitle>
                    <button onClick={() => setShowTransactionsDialog(true)} className="text-xs text-primary hover:underline">Tất cả →</button>
                  </div>
                </CardHeader>
                <CardContent className="pb-4">
                  {recentTransactions.length > 0 ? (
                    <div className="space-y-3">
                      {recentTransactions.map((tx: any) => (
                        <div key={tx.id} className="flex items-start gap-3">
                          <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                            <Wallet className="h-3 w-3 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">{tx.user?.full_name || 'N/A'}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{tx.fund?.name} · {Number(tx.amount).toLocaleString('vi-VN')}đ</p>
                          </div>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {new Date(tx.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-6">Chưa có hoạt động</p>
                  )}

                  {/* Alerts */}
                  {(pendingBugCount > 0 || pendingRegistrations > 0 || pendingCount > 0) && (
                    <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                      {pendingRegistrations > 0 && (
                        <button onClick={() => navigate("/registration-requests")} className="w-full flex items-center gap-2 p-2 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 transition-colors">
                          <UserPlus className="h-3.5 w-3.5 text-cyan-400" />
                          <span className="text-xs text-cyan-400 font-medium">{pendingRegistrations} yêu cầu đăng ký mới</span>
                        </button>
                      )}
                      {pendingBugCount > 0 && (
                        <button onClick={() => navigate("/bug-reports")} className="w-full flex items-center gap-2 p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-colors">
                          <Bug className="h-3.5 w-3.5 text-red-400" />
                          <span className="text-xs text-red-400 font-medium">{pendingBugCount} lỗi chờ xử lý</span>
                        </button>
                      )}
                      {pendingCount > 0 && (
                        <button onClick={() => setShowBgPaymentsDialog(true)} className="w-full flex items-center gap-2 p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 transition-colors">
                          <Radio className="h-3.5 w-3.5 text-amber-400" />
                          <span className="text-xs text-amber-400 font-medium">{pendingCount} giao dịch đang quét</span>
                        </button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Transaction Count Bar Chart */}
              <Card className="border-white/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Số giao dịch theo ngày</CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                        <XAxis dataKey="date" stroke="rgba(255,255,255,0.3)" style={{ fontSize: '10px' }} tickLine={false} axisLine={false} />
                        <YAxis stroke="rgba(255,255,255,0.3)" style={{ fontSize: '10px' }} tickLine={false} axisLine={false} allowDecimals={false} />
                        <Tooltip
                          formatter={(value: number) => [`${value} giao dịch`, 'Số lượng']}
                          contentStyle={{ backgroundColor: 'hsl(0 0% 10%)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', fontSize: '12px' }}
                          labelStyle={{ color: 'rgba(255,255,255,0.7)' }}
                        />
                        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} opacity={0.8} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">Chưa có dữ liệu</div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Grand Total Revenue - Hidden until 'm' pressed 10 times */}
            {revenueRevealed ? (
              <Card className="border-white/10 bg-gradient-to-br from-emerald-500/10 via-primary/5 to-transparent animate-in fade-in slide-in-from-bottom-4 duration-500">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">Tổng doanh thu hiện tại</p>
                      <p className="text-3xl font-bold text-foreground mt-1">
                        {grandTotalRevenue.toLocaleString('vi-VN')} <span className="text-base font-normal text-muted-foreground">đ</span>
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-1">Bao gồm quỹ CLB, sự kiện và donate</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                        <p className="text-[10px] text-muted-foreground uppercase">Quỹ</p>
                        <p className="text-sm font-semibold text-emerald-400">{fundRevenue.toLocaleString('vi-VN')}đ</p>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                        <p className="text-[10px] text-muted-foreground uppercase">Sự kiện</p>
                        <p className="text-sm font-semibold text-cyan-400">{eventRevenue.toLocaleString('vi-VN')}đ</p>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                        <p className="text-[10px] text-muted-foreground uppercase">Donate</p>
                        <p className="text-sm font-semibold text-pink-400">{donationRevenue.toLocaleString('vi-VN')}đ</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-white/10 border-dashed bg-white/[0.02] hover:bg-white/[0.04] transition-colors cursor-help">
                <CardContent className="p-5 flex items-center justify-center min-h-[120px]">
                  <div className="text-center">
                    <Wallet className="h-6 w-6 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground/40">Nội dung đã bị ẩn</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Summary Stats Row */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="border-white/10">
                <CardContent className="p-4 text-center">
                  <p className="text-xl font-bold text-foreground">{totalRevenue.toLocaleString('vi-VN')} <span className="text-xs font-normal text-muted-foreground">đ</span></p>
                  <p className="text-[11px] text-muted-foreground mt-1">Tổng doanh thu</p>
                </CardContent>
              </Card>
              <Card className="border-white/10">
                <CardContent className="p-4 text-center">
                  <p className="text-xl font-bold text-foreground">{totalTransactions}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">Tổng giao dịch</p>
                </CardContent>
              </Card>
              <Card className="border-white/10">
                <CardContent className="p-4 text-center">
                  <p className="text-xl font-bold text-foreground">{averageTransaction > 0 ? `${(averageTransaction / 1000).toFixed(0)}K` : '0'} <span className="text-xs font-normal text-muted-foreground">đ</span></p>
                  <p className="text-[11px] text-muted-foreground mt-1">TB/giao dịch</p>
                </CardContent>
              </Card>
            </div>
          </main>
          <AdminSidebar
            pendingRegistrations={pendingRegistrations}
            pendingBugCount={pendingBugCount}
            pendingCount={pendingCount}
            onOpenSpaceMod={() => setShowSpaceModDialog(true)}
            onOpenBgPayments={() => setShowBgPaymentsDialog(true)}
          />
        </div>

        {/* Dialogs - outside main but inside SidebarProvider wrapper */}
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
                    {removingModId === mod.id ? <FancySpinner className="h-4 w-4" /> : <X className="h-4 w-4" />}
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
                      {addingModId === m.id ? <FancySpinner className="h-3 w-3" /> : "Thêm"}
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
      </SidebarProvider>
    </div>
  );
};

export default Admin;
