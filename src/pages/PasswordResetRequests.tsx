import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import Navigation from '@/components/Navigation';
import { Check, X, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { FancySpinner } from "@/components/FancySpinner";
interface PasswordResetRequest {
  id: string;
  user_email: string;
  user_name: string | null;
  status: string;
  created_at: string;
  handled_at: string | null;
}

const PasswordResetRequests = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState<{ id: string; action: 'approve' | 'reject' } | null>(null);

  const { data: requests, isLoading } = useQuery({
    queryKey: ['password-reset-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('password_reset_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as PasswordResetRequest[];
    },
  });

  const handleRequestMutation = useMutation({
    mutationFn: async ({ requestId, action }: { requestId: string; action: 'approve' | 'reject' }) => {
      const { data, error } = await supabase.functions.invoke('reset-user-password', {
        body: { requestId, action },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['password-reset-requests'] });
      toast({
        title: 'Thành công',
        description: variables.action === 'approve' 
          ? 'Đã reset mật khẩu về MSSV' 
          : 'Đã từ chối yêu cầu',
      });
      setSelectedRequest(null);
    },
    onError: (error: any) => {
      console.error('Error handling request:', error);
      toast({
        title: 'Lỗi',
        description: error.message || 'Có lỗi xảy ra',
        variant: 'destructive',
      });
      setSelectedRequest(null);
    },
  });

  const pendingRequests = requests?.filter(r => r.status === 'pending') || [];
  const processedRequests = requests?.filter(r => r.status !== 'pending') || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"><Clock className="h-3 w-3 mr-1" />Chờ xử lý</Badge>;
      case 'approved':
        return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20"><Check className="h-3 w-3 mr-1" />Đã chấp nhận</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20"><X className="h-3 w-3 mr-1" />Đã từ chối</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Quản lý yêu cầu đặt lại mật khẩu
            </h1>
            <p className="text-muted-foreground mt-2">
              Xem và xử lý các yêu cầu đặt lại mật khẩu từ người dùng
            </p>
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <FancySpinner className="h-8 w-8 text-primary" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Pending Requests */}
              <Card>
                <CardHeader>
                  <CardTitle>Yêu cầu chờ xử lý ({pendingRequests.length})</CardTitle>
                  <CardDescription>
                    Các yêu cầu đang chờ bạn xử lý
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {pendingRequests.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Không có yêu cầu nào đang chờ xử lý
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {pendingRequests.map((request) => (
                        <div
                          key={request.id}
                          className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent/50 transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{request.user_name || 'Không có tên'}</p>
                              {getStatusBadge(request.status)}
                            </div>
                            <p className="text-sm text-muted-foreground">{request.user_email}</p>
                            <p className="text-xs text-muted-foreground">
                              Yêu cầu lúc: {new Date(request.created_at).toLocaleString('vi-VN')}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 border-green-500/20 hover:bg-green-500/10"
                              onClick={() => setSelectedRequest({ id: request.id, action: 'approve' })}
                              disabled={handleRequestMutation.isPending}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Chấp nhận
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-500/20 hover:bg-red-500/10"
                              onClick={() => setSelectedRequest({ id: request.id, action: 'reject' })}
                              disabled={handleRequestMutation.isPending}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Từ chối
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Processed Requests */}
              <Card>
                <CardHeader>
                  <CardTitle>Lịch sử xử lý ({processedRequests.length})</CardTitle>
                  <CardDescription>
                    Các yêu cầu đã được xử lý
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {processedRequests.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      Chưa có yêu cầu nào được xử lý
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {processedRequests.map((request) => (
                        <div
                          key={request.id}
                          className="flex items-center justify-between p-4 border border-border rounded-lg"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{request.user_name || 'Không có tên'}</p>
                              {getStatusBadge(request.status)}
                            </div>
                            <p className="text-sm text-muted-foreground">{request.user_email}</p>
                            <div className="flex gap-4 text-xs text-muted-foreground">
                              <span>Yêu cầu: {new Date(request.created_at).toLocaleString('vi-VN')}</span>
                              {request.handled_at && (
                                <span>Xử lý: {new Date(request.handled_at).toLocaleString('vi-VN')}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedRequest?.action === 'approve' ? 'Xác nhận chấp nhận' : 'Xác nhận từ chối'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedRequest?.action === 'approve'
                ? 'Bạn có chắc chắn muốn reset mật khẩu của người dùng này về MSSV?'
                : 'Bạn có chắc chắn muốn từ chối yêu cầu này?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (selectedRequest) {
                  handleRequestMutation.mutate({ 
                    requestId: selectedRequest.id, 
                    action: selectedRequest.action 
                  });
                }
              }}
            >
              Xác nhận
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PasswordResetRequests;