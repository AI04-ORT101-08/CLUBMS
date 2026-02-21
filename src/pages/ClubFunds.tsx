import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Wallet, CreditCard, QrCode, Users, Mail, ChevronDown } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import miraiLogo from "@/assets/mirai-logo.jpg";
import FundManagementDialog from "@/components/FundManagementDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

interface ClubFund {
  id: string;
  name: string;
  amount: number;
  description: string | null;
  created_at: string;
  is_active: boolean;
}

const ClubFunds = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAdmin, isSuperAdmin, user } = useAuth();
  const isMobile = useIsMobile();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [selectedFund, setSelectedFund] = useState<ClubFund | null>(null);
  const [currentPayment, setCurrentPayment] = useState<{
    transactionCode: string;
    qrUrl: string;
    expiresAt: Date;
  } | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(300); // 5 minutes in seconds
  const [fundName, setFundName] = useState("");
  const [fundAmount, setFundAmount] = useState("");
  const [fundDescription, setFundDescription] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [managementDialogOpen, setManagementDialogOpen] = useState(false);
  const [selectedFundForManagement, setSelectedFundForManagement] = useState<any>(null);
  
  // Email settings states
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(false);
  const [notifyAllOnCreate, setNotifyAllOnCreate] = useState(false);
  const [sendPaymentReminders, setSendPaymentReminders] = useState(false);

  const canManageFunds = isAdmin || isSuperAdmin;
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();

  // Countdown timer effect
  useEffect(() => {
    if (!isPaymentDialogOpen || !currentPayment) {
      return;
    }

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const expiresTime = currentPayment.expiresAt.getTime();
      const remaining = Math.floor((expiresTime - now) / 1000);

      if (remaining <= 0) {
        setTimeRemaining(0);
        setIsPaymentDialogOpen(false);
        setCurrentPayment(null);
        toast({
          title: "Hết thời gian",
          description: "Giao dịch đã hết hạn. Vui lòng thử lại.",
          variant: "destructive",
        });
      } else {
        setTimeRemaining(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPaymentDialogOpen, currentPayment, toast]);

  // Payment verification polling
  useEffect(() => {
    if (!currentPayment || paymentVerified) {
      return;
    }

    // Register with background verifier
    const paymentId = `fund-${currentPayment.transactionCode}`;
    registerPayment(paymentId, "fund", { 
      transactionCode: currentPayment.transactionCode, 
      userName: user?.email || "Không rõ",
      amount: selectedFund?.amount || 0,
      fundName: selectedFund?.name || "",
      createdAt: Date.now(),
      isMember: true,
    });
    
    if (isPaymentDialogOpen) {
      markActive(paymentId);
    } else {
      markInactive(paymentId);
    }

    // Only do fast polling when dialog is open
    if (!isPaymentDialogOpen) return;

    const verifyPayment = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('verify-payment', {
          body: { transaction_code: currentPayment.transactionCode }
        });
        
        if (error) {
          console.error('Payment verification error:', error);
          return;
        }

        if (data?.verified && data.verified.length > 0) {
          setPaymentVerified(true);
          setIsPaymentDialogOpen(false);
          setIsVerifying(true);
          removePayment(paymentId);

          // Send payment success email
          if (selectedFund && user) {
            try {
              await supabase.functions.invoke('send-fund-email', {
                body: {
                  type: 'payment_success',
                  fundId: selectedFund.id,
                  recipientEmail: user.email,
                  recipientName: user.user_metadata?.full_name || user.email,
                  paymentAmount: data.verified[0].amount
                }
              });
            } catch (emailError) {
              console.error('Error sending payment success email:', emailError);
            }
          }
          
          setTimeout(() => {
            setIsVerifying(false);
            setCurrentPayment(null);
            setPaymentVerified(false);
            toast({
              title: "Thanh toán thành công! ✅",
              description: `Đã xác nhận thanh toán ${data.verified[0].amount.toLocaleString('vi-VN')}đ`,
            });
            queryClient.invalidateQueries({ queryKey: ['club-funds'] });
          }, 5000);
        }
      } catch (error) {
        console.error('Error verifying payment:', error);
      }
    };

    verifyPayment();
    const interval = setInterval(verifyPayment, 3000);

    return () => clearInterval(interval);
  }, [isPaymentDialogOpen, currentPayment, paymentVerified, toast, queryClient, registerPayment, markActive, markInactive, removePayment, selectedFund, user]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const { data: funds, isLoading } = useQuery({
    queryKey: ['club-funds'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('club_funds')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as ClubFund[];
    }
  });

  // Query to check which funds current user has paid
  const { data: userPayments } = useQuery({
    queryKey: ['user-fund-payments', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from('fund_payments')
        .select('fund_id, status')
        .eq('user_id', user.id)
        .eq('status', 'completed');
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id && !canManageFunds,
  });

  const paidFundIds = new Set((userPayments || []).map(p => p.fund_id));

  const createFundMutation = useMutation({
    mutationFn: async (newFund: { 
      name: string; 
      amount: number; 
      description: string;
      email_notifications_enabled: boolean;
      notify_all_on_create: boolean;
      send_payment_reminders: boolean;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data: fundData, error } = await supabase
        .from('club_funds')
        .insert({
          name: newFund.name,
          amount: newFund.amount,
          description: newFund.description,
          created_by: user?.id,
          email_notifications_enabled: newFund.email_notifications_enabled,
          notify_all_on_create: newFund.notify_all_on_create,
          send_payment_reminders: newFund.send_payment_reminders
        })
        .select()
        .single();
      
      if (error) throw error;

      // Send notification email if enabled
      if (newFund.email_notifications_enabled && newFund.notify_all_on_create && fundData) {
        try {
          await supabase.functions.invoke('send-fund-email', {
            body: {
              type: 'fund_created',
              fundId: fundData.id
            }
          });
        } catch (emailError) {
          console.error('Error sending fund creation emails:', emailError);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['club-funds'] });
      toast({
        title: "Thành công",
        description: "Đã tạo quỹ mới",
      });
      setIsDialogOpen(false);
      setFundName("");
      setFundAmount("");
      setFundDescription("");
      setEmailNotificationsEnabled(false);
      setNotifyAllOnCreate(false);
      setSendPaymentReminders(false);
    },
    onError: (error: any) => {
      toast({
        title: "Lỗi",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const deleteFundMutation = useMutation({
    mutationFn: async (fundId: string) => {
      const { error } = await supabase
        .from('club_funds')
        .update({ is_active: false })
        .eq('id', fundId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['club-funds'] });
      toast({
        title: "Thành công",
        description: "Đã xóa quỹ",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Lỗi",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleCreateFund = () => {
    const amount = parseFloat(fundAmount);
    if (!fundName || !fundAmount || amount <= 0) {
      toast({
        title: "Lỗi",
        description: "Vui lòng nhập đầy đủ thông tin hợp lệ",
        variant: "destructive",
      });
      return;
    }

    createFundMutation.mutate({
      name: fundName,
      amount: amount,
      description: fundDescription,
      email_notifications_enabled: emailNotificationsEnabled,
      notify_all_on_create: notifyAllOnCreate,
      send_payment_reminders: sendPaymentReminders
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  };

  const generateTransactionCode = () => {
    // Generate format: 2 letters + 6 digits (e.g., DH102969)
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const randomLetters = Array.from({ length: 2 }, () => 
      letters.charAt(Math.floor(Math.random() * letters.length))
    ).join('');
    const randomNumbers = Math.floor(100000 + Math.random() * 900000);
    return `${randomLetters}${randomNumbers}`;
  };

  const generateQRUrl = (amount: number, transactionCode: string) => {
    const baseUrl = 'https://qr.sepay.vn/img';
    const params = new URLSearchParams({
      acc: 'VQRQAELYF2308',
      bank: 'MBBank',
      amount: amount.toString(),
      des: transactionCode
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const createPaymentMutation = useMutation({
    mutationFn: async ({ fundId, amount, transactionCode }: { 
      fundId: string; 
      amount: number; 
      transactionCode: string;
    }) => {
      if (!user?.id) throw new Error('User not authenticated');
      
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 5);
      
      const { error } = await supabase
        .from('fund_payments')
        .insert({
          fund_id: fundId,
          user_id: user.id,
          transaction_code: transactionCode,
          amount: amount,
          expires_at: expiresAt.toISOString(),
          status: 'pending'
        });
      
      if (error) throw error;
    },
    onError: (error: any) => {
      console.error('Payment creation error:', error);
      toast({
        title: "Lỗi",
        description: "Không thể tạo giao dịch. Vui lòng thử lại.",
        variant: "destructive",
      });
      setIsPaymentDialogOpen(false);
    }
  });

  const handleFundClick = async (fund: ClubFund) => {
    if (!canManageFunds) {
      const transactionCode = generateTransactionCode();
      const qrUrl = generateQRUrl(fund.amount, transactionCode);
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 5);
      
      setSelectedFund(fund);
      setCurrentPayment({ transactionCode, qrUrl, expiresAt });
      setTimeRemaining(300); // Reset to 5 minutes
      setPaymentVerified(false); // Reset verification status
      setIsPaymentDialogOpen(true);
      
      // Create payment record
      await createPaymentMutation.mutateAsync({
        fundId: fund.id,
        amount: fund.amount,
        transactionCode
      });
    }
  };

  const handlePayment = () => {
    toast({
      title: "Hướng dẫn thanh toán",
      description: "Vui lòng quét mã QR và chuyển khoản đúng số tiền. Hệ thống sẽ tự động xác nhận sau khi nhận được thanh toán.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-3 sm:mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Quỹ CLB
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Danh sách các quỹ đóng góp cho câu lạc bộ</p>
          </div>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-primary" />
                    Danh sách quỹ
                  </CardTitle>
                  <CardDescription>
                    {canManageFunds ? "Quản lý các quỹ đóng góp của CLB" : "Xem các quỹ cần đóng góp"}
                  </CardDescription>
                </div>
                {canManageFunds && (
                  <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-gradient-to-r from-primary to-primary-light hover:opacity-90">
                        <Plus className="mr-2 h-4 w-4" />
                        Tạo quỹ mới
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Tạo quỹ mới</DialogTitle>
                        <DialogDescription>
                          Nhập thông tin quỹ đóng góp mới
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">Tên quỹ</Label>
                          <Input
                            id="name"
                            placeholder="Ví dụ: Quỹ hoạt động tháng 11"
                            value={fundName}
                            onChange={(e) => setFundName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="amount">Số tiền (VNĐ)</Label>
                          <Input
                            id="amount"
                            type="number"
                            placeholder="50000"
                            value={fundAmount}
                            onChange={(e) => setFundAmount(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="description">Mô tả (tuỳ chọn)</Label>
                          <Textarea
                            id="description"
                            placeholder="Mô tả về quỹ này..."
                            value={fundDescription}
                            onChange={(e) => setFundDescription(e.target.value)}
                          />
                        </div>
                        
                        {/* Email Settings */}
                        <div className="space-y-3 pt-2 border-t">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Mail className="h-4 w-4 text-muted-foreground" />
                              <Label htmlFor="email-notifications" className="font-medium">
                                Thông báo email
                              </Label>
                            </div>
                            <Switch
                              id="email-notifications"
                              checked={emailNotificationsEnabled}
                              onCheckedChange={(checked) => {
                                setEmailNotificationsEnabled(checked);
                                if (!checked) {
                                  setNotifyAllOnCreate(false);
                                  setSendPaymentReminders(false);
                                }
                              }}
                            />
                          </div>
                          
                          {emailNotificationsEnabled && (
                            <div className="ml-6 space-y-3 animate-in slide-in-from-top-2 duration-200">
                              <div className="flex items-start gap-3">
                                <Checkbox
                                  id="notify-all"
                                  checked={notifyAllOnCreate}
                                  onCheckedChange={(checked) => setNotifyAllOnCreate(checked as boolean)}
                                />
                                <div className="grid gap-1.5 leading-none">
                                  <label
                                    htmlFor="notify-all"
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                  >
                                    Thông báo khi tạo quỹ
                                  </label>
                                  <p className="text-xs text-muted-foreground">
                                    Gửi email thông báo cho toàn bộ thành viên khi quỹ được tạo
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex items-start gap-3">
                                <Checkbox
                                  id="payment-reminders"
                                  checked={sendPaymentReminders}
                                  onCheckedChange={(checked) => setSendPaymentReminders(checked as boolean)}
                                />
                                <div className="grid gap-1.5 leading-none">
                                  <label
                                    htmlFor="payment-reminders"
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                  >
                                    Nhắc nhở nộp quỹ
                                  </label>
                                  <p className="text-xs text-muted-foreground">
                                    Tự động gửi email nhắc nhở những người chưa nộp quỹ mỗi 3 ngày (bắt đầu sau 3 ngày kể từ ngày tạo)
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          onClick={handleCreateFund}
                          disabled={createFundMutation.isPending}
                          className="bg-gradient-to-r from-primary to-primary-light"
                        >
                          {createFundMutation.isPending ? "Đang tạo..." : "Tạo quỹ"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Đang tải...</div>
              ) : funds && funds.length > 0 ? (
                <>
                  {/* Desktop Table View */}
                  {!isMobile ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Tên quỹ</TableHead>
                            <TableHead>Số tiền</TableHead>
                            <TableHead>Mô tả</TableHead>
                            <TableHead>Ngày tạo</TableHead>
                            {!canManageFunds && <TableHead>Trạng thái</TableHead>}
                            {canManageFunds && <TableHead className="text-right">Thao tác</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {funds.map((fund) => (
                            <TableRow 
                              key={fund.id}
                              className={!canManageFunds ? "cursor-pointer hover:bg-secondary/50" : ""}
                              onClick={() => handleFundClick(fund)}
                            >
                              <TableCell className="font-medium">{fund.name}</TableCell>
                              <TableCell className="text-primary font-semibold">
                                {formatCurrency(fund.amount)}
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {fund.description || "-"}
                              </TableCell>
                              <TableCell>
                                {new Date(fund.created_at).toLocaleDateString('vi-VN')}
                              </TableCell>
                              {!canManageFunds && (
                                <TableCell>
                                  {paidFundIds.has(fund.id) ? (
                                    <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                                      ✓ Đã nộp
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20">
                                      Chưa nộp
                                    </Badge>
                                  )}
                                </TableCell>
                              )}
                              {canManageFunds && (
                                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex gap-2 justify-end">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedFundForManagement(fund);
                                        setManagementDialogOpen(true);
                                      }}
                                    >
                                      <Users className="h-4 w-4 mr-1" />
                                      Quản lý
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => deleteFundMutation.mutate(fund.id)}
                                      disabled={deleteFundMutation.isPending}
                                    >
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    /* Mobile Card View */
                    <div className="space-y-3">
                      {funds.map((fund) => (
                        <Card 
                          key={fund.id}
                          className={!canManageFunds ? "cursor-pointer hover:bg-secondary/50 transition-colors" : ""}
                          onClick={() => !canManageFunds && handleFundClick(fund)}
                        >
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-3">
                              <div className="flex-1">
                                <h3 className="font-semibold text-base mb-1">{fund.name}</h3>
                                <p className="text-lg font-bold text-primary">
                                  {formatCurrency(fund.amount)}
                                </p>
                              </div>
                              {!canManageFunds && (
                                <div>
                                  {paidFundIds.has(fund.id) ? (
                                    <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                                      ✓ Đã nộp
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20">
                                      Chưa nộp
                                    </Badge>
                                  )}
                                </div>
                              )}
                            </div>
                            
                            {fund.description && (
                              <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                                {fund.description}
                              </p>
                            )}
                            
                            <div className="flex justify-between items-center text-xs text-muted-foreground">
                              <span>
                                {new Date(fund.created_at).toLocaleDateString('vi-VN')}
                              </span>
                              
                              {canManageFunds && (
                                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedFundForManagement(fund);
                                      setManagementDialogOpen(true);
                                    }}
                                  >
                                    <Users className="h-4 w-4 mr-1" />
                                    Quản lý
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteFundMutation.mutate(fund.id)}
                                    disabled={deleteFundMutation.isPending}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  {canManageFunds ? "Chưa có quỹ nào. Nhấn 'Tạo quỹ mới' để bắt đầu." : "Chưa có quỹ nào cần đóng góp"}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment Dialog/Drawer - Use Drawer on mobile, Dialog on desktop */}
          {isMobile ? (
            <Drawer open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
              <DrawerContent className="max-h-[95vh]">
                <DrawerHeader className="pb-2">
                  <DrawerTitle className="flex items-center gap-2 text-lg">
                    <CreditCard className="h-5 w-5 text-primary" />
                    Thanh toán quỹ
                  </DrawerTitle>
                </DrawerHeader>
                
                {selectedFund && currentPayment && (
                  <div className="px-4 pb-4 overflow-y-auto">
                    <div className="mb-3 flex justify-between items-center py-2 border-b">
                      <span className="text-sm text-muted-foreground">Thời gian còn lại</span>
                      <span className={`font-mono font-semibold text-base ${timeRemaining <= 60 ? 'text-destructive animate-pulse' : 'text-primary'}`}>
                        {formatTime(timeRemaining)}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="bg-card border rounded-lg p-3">
                        <h3 className="text-sm font-semibold mb-2">Thông tin quỹ</h3>
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Tên quỹ:</span>
                            <span className="font-medium">{selectedFund.name}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Số tiền:</span>
                            <span className="font-semibold text-primary">{formatCurrency(selectedFund.amount)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Mã GD:</span>
                            <span className="font-mono font-medium">{currentPayment.transactionCode}</span>
                          </div>
                          {selectedFund.description && (
                            <div className="pt-1.5 mt-1.5 border-t text-xs text-muted-foreground">
                              {selectedFund.description}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-lg border-2 border-primary/20">
                        <div className="flex flex-col items-center gap-2">
                          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <QrCode className="h-4 w-4 text-primary" />
                            Quét mã QR để thanh toán
                          </div>
                          <img 
                            src={currentPayment.qrUrl} 
                            alt="QR Code thanh toán" 
                            className="w-56 h-56 object-contain"
                          />
                          <div className="text-center space-y-0.5 w-full">
                            <p className="text-xs text-muted-foreground">
                              Ngân hàng: <span className="font-medium text-foreground">MB Bank</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              STK: <span className="font-medium text-foreground">VQRQAELYF2308</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Nội dung: <span className="font-medium text-foreground">{currentPayment.transactionCode}</span>
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-primary/10 p-2.5 rounded-lg border border-primary/20">
                        <p className="text-xs text-center text-muted-foreground">
                          ⚠️ Vui lòng chuyển khoản đúng số tiền và <span className="font-semibold">giữ nguyên nội dung</span> để hệ thống tự động xác nhận.
                          {timeRemaining <= 60 && (
                            <span className="block mt-1 text-destructive font-semibold">
                              ⏰ Giao dịch sắp hết hạn!
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setIsPaymentDialogOpen(false);
                            setCurrentPayment(null);
                          }}
                        >
                          Đóng
                        </Button>
                        <Button
                          onClick={handlePayment}
                          className="bg-gradient-to-r from-primary to-primary-light"
                        >
                          <CreditCard className="mr-2 h-4 w-4" />
                          Đã thanh toán
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </DrawerContent>
            </Drawer>
          ) : (
            <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" />
                    Thanh toán quỹ
                  </DialogTitle>
                  <DialogDescription className="flex items-center justify-between">
                    <span>Quét mã QR để thanh toán</span>
                    <span className={`font-mono font-semibold ${timeRemaining <= 60 ? 'text-destructive animate-pulse' : 'text-primary'}`}>
                      {formatTime(timeRemaining)}
                    </span>
                  </DialogDescription>
                </DialogHeader>
                
                {selectedFund && currentPayment && (
                  <div className="space-y-4 py-4">
                    <Card className="border-primary/20">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base">Thông tin quỹ</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Tên quỹ:</span>
                          <span className="text-sm font-medium">{selectedFund.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Số tiền:</span>
                          <span className="text-sm font-semibold text-primary">
                            {formatCurrency(selectedFund.amount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Mã GD:</span>
                          <span className="text-sm font-mono font-medium">{currentPayment.transactionCode}</span>
                        </div>
                        {selectedFund.description && (
                          <div className="pt-2 border-t">
                            <p className="text-xs text-muted-foreground">{selectedFund.description}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <div className="bg-white p-4 rounded-lg border-2 border-primary/20">
                      <div className="flex flex-col items-center gap-3">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                          <QrCode className="h-4 w-4 text-primary" />
                          Quét mã QR để thanh toán
                        </div>
                        <img 
                          src={currentPayment.qrUrl} 
                          alt="QR Code thanh toán" 
                          className="w-64 h-64 object-contain"
                        />
                        <div className="text-center space-y-1">
                          <p className="text-xs text-muted-foreground">
                            Ngân hàng: <span className="font-medium text-foreground">MB Bank</span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            STK: <span className="font-medium text-foreground">VQRQAELYF2308</span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Nội dung: <span className="font-medium text-foreground">{currentPayment.transactionCode}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-primary/10 p-3 rounded-lg border border-primary/20">
                      <p className="text-xs text-center text-muted-foreground">
                        ⚠️ Vui lòng chuyển khoản đúng số tiền và <span className="font-semibold">giữ nguyên nội dung chuyển khoản</span> để hệ thống tự động xác nhận. 
                        {timeRemaining <= 60 && (
                          <span className="block mt-1 text-destructive font-semibold">
                            ⏰ Giao dịch sắp hết hạn!
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                )}

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsPaymentDialogOpen(false);
                      setCurrentPayment(null);
                    }}
                  >
                    Đóng
                  </Button>
                  <Button
                    onClick={handlePayment}
                    className="bg-gradient-to-r from-primary to-primary-light"
                  >
                    <CreditCard className="mr-2 h-4 w-4" />
                    Đã thanh toán
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}

          {/* Payment Verification Loading Dialog */}
          <Dialog open={isVerifying} onOpenChange={() => {}}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader className="sr-only">
                <DialogTitle>Đang xác nhận thanh toán</DialogTitle>
                <DialogDescription>Vui lòng chờ trong giây lát</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col items-center justify-center py-8 space-y-6">
                <div className="relative">
                  <div className="w-24 h-24 border-4 border-primary/20 rounded-full"></div>
                  <div className="absolute top-0 left-0 w-24 h-24 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
                
                <div className="text-center space-y-2">
                  <h3 className="text-xl font-semibold text-foreground">
                    Đang xác nhận thanh toán...
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Vui lòng chờ trong giây lát
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Fund Management Dialog */}
        {selectedFundForManagement && (
          <FundManagementDialog
            fundId={selectedFundForManagement.id}
            fundName={selectedFundForManagement.name}
            fundAmount={selectedFundForManagement.amount}
            open={managementDialogOpen}
            onOpenChange={setManagementDialogOpen}
          />
        )}
      </main>
    </div>
  );
};

export default ClubFunds;