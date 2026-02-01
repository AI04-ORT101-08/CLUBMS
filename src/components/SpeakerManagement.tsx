import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Volume2, Trash2, Send, Eye, EyeOff, Copy } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const SpeakerManagement = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showControlDialog, setShowControlDialog] = useState(false);
  const [selectedSpeaker, setSelectedSpeaker] = useState<any>(null);
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [newSpeaker, setNewSpeaker] = useState({
    name: '',
    password: '',
    bannerFile: null as File | null,
  });
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isSending, setIsSending] = useState(false);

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
      
      // Start checking for payment
      checkPayment(transactionCode);
    } catch (error) {
      console.error('Error sending payment:', error);
      toast.error('Có lỗi xảy ra khi gửi thanh toán');
    } finally {
      setIsSending(false);
    }
  };

  const checkPayment = async (transactionCode: string) => {
    const maxAttempts = 60; // 10 minutes with 10 second intervals
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts++;
      
      try {
        const { data, error } = await supabase.functions.invoke('verify-payment', {
          body: { transactionCode }
        });

        // Check if verified is true or an array with items
        const isVerified = data?.verified === true || (Array.isArray(data?.verified) && data.verified.length > 0);
        
        if (isVerified) {
          clearInterval(interval);
          
          // Update payment status
          await supabase
            .from('speaker_payments')
            .update({ 
              status: 'completed',
              confirmed_at: new Date().toISOString()
            })
            .eq('transaction_code', transactionCode);

          toast.success('Thanh toán đã được xác nhận!');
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
      }
    }, 10000); // Check every 10 seconds
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPassword(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Đã sao chép');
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
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tên loa</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Mật khẩu</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {speakers?.map((speaker) => (
                <TableRow key={speaker.id}>
                  <TableCell className="font-medium">{speaker.name}</TableCell>
                  <TableCell>
                    <Badge variant={speaker.is_active ? "default" : "secondary"}>
                      {speaker.is_active ? 'Hoạt động' : 'Tắt'}
                    </Badge>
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
              ))}
            </TableBody>
          </Table>
        )}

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
