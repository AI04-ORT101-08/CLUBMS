import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Volume2, Trash2, Send, Eye, EyeOff, X, AlertTriangle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";

import { FancySpinner } from "@/components/FancySpinner";
const SpeakerManagement = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showControlDialog, setShowControlDialog] = useState(false);
  const [showCancelConfirmDialog, setShowCancelConfirmDialog] = useState(false);
  const [paymentToCancel, setPaymentToCancel] = useState<{ id: string; amount: number; speakerName: string } | null>(null);
  const [selectedSpeaker, setSelectedSpeaker] = useState<any>(null);
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [newSpeaker, setNewSpeaker] = useState({
    name: '',
    password: '',
    bannerFile: null as File | null,
  });
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [cancellingPaymentId, setCancellingPaymentId] = useState<string | null>(null);
  const { registerPayment, markInactive } = useBackgroundPayment();

  const { data: speakers, isLoading } = useQuery({
    queryKey: ['speakers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('speakers')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch pending payments for all speakers
  const { data: pendingPayments } = useQuery({
    queryKey: ['pending-speaker-payments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('speaker_payments')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  const createSpeakerMutation = useMutation({
    mutationFn: async (data: { name: string; password: string; bannerFile: File | null }) => {
      let bannerUrl = null;
      
      // Upload banner if provided
      if (data.bannerFile) {
        const fileExt = data.bannerFile.name.split('.').pop();
        const fileName = `${Date.now()}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('pandoru-images')
          .upload(`speakers/${fileName}`, data.bannerFile);
        
        if (uploadError) throw uploadError;
        
        const { data: urlData } = supabase.storage
          .from('pandoru-images')
          .getPublicUrl(`speakers/${fileName}`);
        
        bannerUrl = urlData.publicUrl;
      }

      // Hash password using edge function
      const { data: hashData, error: hashError } = await supabase.functions.invoke('verify-kiosk-password', {
        body: { password: data.password, action: 'hash' }
      });

      if (hashError) throw hashError;

      const { error } = await supabase
        .from('speakers')
        .insert({
          name: data.name,
          password_hash: hashData.hash,
          banner_url: bannerUrl,
          created_by: user?.id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['speakers'] });
      setShowCreateDialog(false);
      setNewSpeaker({ name: '', password: '', bannerFile: null });
      toast.success('Đã tạo loa thành công');
    },
    onError: (error) => {
      console.error('Error creating speaker:', error);
      toast.error('Có lỗi xảy ra khi tạo loa');
    },
  });

  const deleteSpeakerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('speakers')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['speakers'] });
      toast.success('Đã xóa loa');
    },
    onError: (error) => {
      console.error('Error deleting speaker:', error);
      toast.error('Có lỗi xảy ra khi xóa loa');
    },
  });

  const handleCreateSpeaker = () => {
    if (!newSpeaker.name || !newSpeaker.password) {
      toast.error('Vui lòng nhập đầy đủ thông tin');
      return;
    }
    createSpeakerMutation.mutate(newSpeaker);
  };

  const openCancelConfirmDialog = (payment: any, speakerName: string) => {
    setPaymentToCancel({
      id: payment.id,
      amount: Number(payment.amount),
      speakerName
    });
    setShowCancelConfirmDialog(true);
  };

  const handleCancelPayment = async () => {
    if (!paymentToCancel) return;
    
    setCancellingPaymentId(paymentToCancel.id);
    try {
      const { error } = await supabase
        .from('speaker_payments')
        .update({ status: 'cancelled' })
        .eq('id', paymentToCancel.id);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['pending-speaker-payments'] });
      toast.success('Đã hủy thanh toán');
      setShowCancelConfirmDialog(false);
      setPaymentToCancel(null);
    } catch (error) {
      console.error('Error cancelling payment:', error);
      toast.error('Có lỗi xảy ra khi hủy thanh toán');
    } finally {
      setCancellingPaymentId(null);
    }
  };

  const handleSendPayment = async () => {
    if (!selectedSpeaker || !paymentAmount) {
      toast.error('Vui lòng nhập số tiền');
      return;
    }

    const amount = parseInt(paymentAmount.replace(/[^\d]/g, ''));
    if (isNaN(amount) || amount <= 0) {
      toast.error('Số tiền không hợp lệ');
      return;
    }

    setIsSending(true);
    try {
      // Generate transaction code
      const transactionCode = `SPK${Date.now()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      
      // Create payment record
      const { error } = await supabase
        .from('speaker_payments')
        .insert({
          speaker_id: selectedSpeaker.id,
          amount,
          transaction_code: transactionCode,
          status: 'pending',
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
        });

      if (error) throw error;

      toast.success(`Đã gửi thanh toán ${amount.toLocaleString('vi-VN')} VNĐ đến loa`);
      setPaymentAmount('');
      setShowControlDialog(false);
      queryClient.invalidateQueries({ queryKey: ['pending-speaker-payments'] });
      
      // Register with background verifier and start checking
      const paymentId = `speaker-${transactionCode}`;
      registerPayment(paymentId, "speaker", { 
        transactionCode, 
        speakerName: selectedSpeaker.name,
        amount,
        createdAt: Date.now(),
        isMember: false,
      });
      markInactive(paymentId); // Will be checked in background
      checkPayment(transactionCode, paymentId);
    } catch (error) {
      console.error('Error sending payment:', error);
      toast.error('Có lỗi xảy ra khi gửi thanh toán');
    } finally {
      setIsSending(false);
    }
  };

  const checkPayment = async (transactionCode: string, paymentId: string) => {
    const maxAttempts = 60; // 10 minutes with 10 second intervals
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts++;
      
      try {
        const { data, error } = await supabase.functions.invoke('verify-speaker-payment', {
          body: { transactionCode }
        });

        if (error) {
          console.error('Error calling verify-speaker-payment:', error);
          return;
        }

        console.log('verify-speaker-payment response:', data);

        if (data?.verified === true) {
          clearInterval(interval);
          toast.success('Thanh toán đã được xác nhận!');
          queryClient.invalidateQueries({ queryKey: ['speakers'] });
          queryClient.invalidateQueries({ queryKey: ['pending-speaker-payments'] });
        }
      } catch (error) {
        console.error('Error checking payment:', error);
      }

      if (attempts >= maxAttempts) {
        clearInterval(interval);
        
        // Mark as expired
        await supabase
          .from('speaker_payments')
          .update({ status: 'expired' })
          .eq('transaction_code', transactionCode);
          
        toast.error('Thanh toán đã hết hạn');
        queryClient.invalidateQueries({ queryKey: ['pending-speaker-payments'] });
      }
    }, 10000); // Check every 10 seconds
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPassword(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Get pending payment for a specific speaker
  const getPendingPaymentForSpeaker = (speakerId: string) => {
    return pendingPayments?.find(p => p.speaker_id === speakerId);
  };

  return (
    <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-primary" />
          Quản lý Loa Xác Nhận
        </CardTitle>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Tạo loa mới
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tạo loa xác nhận mới</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="speakerName">Tên loa</Label>
                <Input
                  id="speakerName"
                  value={newSpeaker.name}
                  onChange={(e) => setNewSpeaker({ ...newSpeaker, name: e.target.value })}
                  placeholder="VD: Loa Sảnh Chính"
                />
              </div>
              <div>
                <Label htmlFor="speakerPassword">Mật khẩu</Label>
                <Input
                  id="speakerPassword"
                  type="password"
                  value={newSpeaker.password}
                  onChange={(e) => setNewSpeaker({ ...newSpeaker, password: e.target.value })}
                  placeholder="Nhập mật khẩu"
                />
              </div>
              <div>
                <Label htmlFor="speakerBanner">Ảnh banner (tùy chọn)</Label>
                <Input
                  id="speakerBanner"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setNewSpeaker({ ...newSpeaker, bannerFile: e.target.files?.[0] || null })}
                />
              </div>
              <Button 
                onClick={handleCreateSpeaker} 
                className="w-full"
                disabled={createSpeakerMutation.isPending}
              >
                {createSpeakerMutation.isPending ? 'Đang tạo...' : 'Tạo loa'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">Đang tải...</div>
        ) : speakers?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            Chưa có loa nào. Tạo loa mới để bắt đầu.
          </div>
        ) : isMobile ? (
          // Mobile card layout
          <div className="space-y-4">
            {speakers?.map((speaker) => {
              const pendingPayment = getPendingPaymentForSpeaker(speaker.id);
              
              return (
                <div key={speaker.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{speaker.name}</p>
                      <Badge variant={speaker.is_active ? "default" : "secondary"} className="mt-1">
                        {speaker.is_active ? 'Hoạt động' : 'Tắt'}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedSpeaker(speaker);
                          setShowControlDialog(true);
                        }}
                        disabled={!!pendingPayment}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          if (confirm('Bạn có chắc muốn xóa loa này?')) {
                            deleteSpeakerMutation.mutate(speaker.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  
                  {pendingPayment && (
                    <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-xs text-muted-foreground mb-1">Đang chờ thanh toán</p>
                          <p className="text-lg font-bold text-yellow-600">
                            {Number(pendingPayment.amount).toLocaleString('vi-VN')} VNĐ
                          </p>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-10 px-4"
                          onClick={() => openCancelConfirmDialog(pendingPayment, speaker.name)}
                          disabled={cancellingPaymentId === pendingPayment.id}
                        >
                          {cancellingPaymentId === pendingPayment.id ? (
                            <FancySpinner className="h-4 w-4" />
                          ) : (
                            <>
                              <X className="h-4 w-4 mr-1" />
                              Hủy
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          // Desktop table layout
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tên loa</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Thanh toán đang chờ</TableHead>
                <TableHead>Mật khẩu</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {speakers?.map((speaker) => {
                const pendingPayment = getPendingPaymentForSpeaker(speaker.id);
                
                return (
                  <TableRow key={speaker.id}>
                    <TableCell className="font-medium">{speaker.name}</TableCell>
                    <TableCell>
                      <Badge variant={speaker.is_active ? "default" : "secondary"}>
                        {speaker.is_active ? 'Hoạt động' : 'Tắt'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {pendingPayment ? (
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                            {Number(pendingPayment.amount).toLocaleString('vi-VN')} VNĐ
                          </Badge>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="h-7 px-2"
                            onClick={() => openCancelConfirmDialog(pendingPayment, speaker.name)}
                            disabled={cancellingPaymentId === pendingPayment.id}
                          >
                            {cancellingPaymentId === pendingPayment.id ? (
                              <FancySpinner className="h-3 w-3" />
                            ) : (
                              <>
                                <X className="h-3 w-3 mr-1" />
                                Hủy
                              </>
                            )}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">Không có</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm">
                          {showPassword[speaker.id] ? '********' : '••••••••'}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => togglePasswordVisibility(speaker.id)}
                        >
                          {showPassword[speaker.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      {new Date(speaker.created_at).toLocaleDateString('vi-VN')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedSpeaker(speaker);
                            setShowControlDialog(true);
                          }}
                          disabled={!!pendingPayment}
                        >
                          <Send className="h-4 w-4 mr-1" />
                          Gửi thanh toán
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            if (confirm('Bạn có chắc muốn xóa loa này?')) {
                              deleteSpeakerMutation.mutate(speaker.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {/* Cancel Payment Confirm Dialog */}
        <Dialog open={showCancelConfirmDialog} onOpenChange={setShowCancelConfirmDialog}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Xác nhận hủy thanh toán
              </DialogTitle>
              <DialogDescription className="pt-2">
                Bạn có chắc muốn hủy thanh toán{' '}
                <span className="font-semibold text-foreground">
                  {paymentToCancel?.amount.toLocaleString('vi-VN')} VNĐ
                </span>{' '}
                trên loa <span className="font-semibold text-foreground">{paymentToCancel?.speakerName}</span>?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col sm:flex-row gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCancelConfirmDialog(false);
                  setPaymentToCancel(null);
                }}
                className="w-full sm:w-auto"
              >
                Không, giữ lại
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancelPayment}
                disabled={!!cancellingPaymentId}
                className="w-full sm:w-auto"
              >
                {cancellingPaymentId ? (
                  <>
                    <FancySpinner className="h-4 w-4 mr-2" />
                    Đang hủy...
                  </>
                ) : (
                  'Có, hủy thanh toán'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Payment Control Dialog */}
        <Dialog open={showControlDialog} onOpenChange={setShowControlDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Gửi thanh toán - {selectedSpeaker?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="paymentAmount">Số tiền (VNĐ)</Label>
                <Input
                  id="paymentAmount"
                  type="text"
                  value={paymentAmount}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^\d]/g, '');
                    const formatted = value ? parseInt(value).toLocaleString('vi-VN') : '';
                    setPaymentAmount(formatted);
                  }}
                  placeholder="VD: 50,000"
                />
              </div>
              <Button 
                onClick={handleSendPayment}
                className="w-full"
                disabled={isSending || !paymentAmount}
              >
                {isSending ? 'Đang gửi...' : 'Gửi đến loa'}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                Khi gửi, mã QR thanh toán sẽ hiển thị trên thiết bị loa
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default SpeakerManagement;
