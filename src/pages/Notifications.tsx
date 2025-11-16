import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import Navigation from '@/components/Navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Bell, Send, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

const Notifications = () => {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [recipientType, setRecipientType] = useState<'all' | 'department' | 'individual'>('all');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [expandedNotificationId, setExpandedNotificationId] = useState<string | null>(null);

  // Fetch all notifications (for admin) or user's notifications
  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select(`
          *,
          created_by_profile:profiles!notifications_created_by_fkey(full_name, email),
          recipient_profile:profiles!notifications_recipient_user_id_fkey(full_name, email)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch all profiles for individual selection
  const { data: profiles } = useQuery({
    queryKey: ['all-profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .order('full_name');
      
      if (error) throw error;
      return data;
    },
    enabled: (isAdmin || isSuperAdmin) && recipientType === 'individual',
  });

  // Create notification mutation
  const createNotification = useMutation({
    mutationFn: async (notification: {
      title: string;
      content: string;
      recipient_type: string;
      recipient_department?: string;
      recipient_user_id?: string;
    }) => {
      const insertData: any = {
        title: notification.title,
        content: notification.content,
        recipient_type: notification.recipient_type,
        created_by: user?.id,
      };
      
      if (notification.recipient_department) {
        insertData.recipient_department = notification.recipient_department;
      }
      if (notification.recipient_user_id) {
        insertData.recipient_user_id = notification.recipient_user_id;
      }

      const { error } = await supabase
        .from('notifications')
        .insert(insertData);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({
        title: 'Thành công',
        description: 'Đã gửi thông báo',
      });
      setTitle('');
      setContent('');
      setRecipientType('all');
      setSelectedDepartment('');
      setSelectedUserId('');
    },
    onError: (error) => {
      console.error('Error creating notification:', error);
      toast({
        title: 'Lỗi',
        description: 'Không thể gửi thông báo',
        variant: 'destructive',
      });
    },
  });

  // Mark notification as read mutation
  const markAsRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true, read_at: new Date().toISOString() })
        .eq('id', notificationId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-notifications-count'] });
    },
    onError: (error) => {
      console.error('Error marking notification as read:', error);
    },
  });

  // Delete notification mutation
  const deleteNotification = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({
        title: 'Thành công',
        description: 'Đã xóa thông báo',
      });
    },
    onError: (error) => {
      console.error('Error deleting notification:', error);
      toast({
        title: 'Lỗi',
        description: 'Không thể xóa thông báo',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title || !content) {
      toast({
        title: 'Lỗi',
        description: 'Vui lòng điền đầy đủ thông tin',
        variant: 'destructive',
      });
      return;
    }

    if (recipientType === 'department' && !selectedDepartment) {
      toast({
        title: 'Lỗi',
        description: 'Vui lòng chọn ban',
        variant: 'destructive',
      });
      return;
    }

    if (recipientType === 'individual' && !selectedUserId) {
      toast({
        title: 'Lỗi',
        description: 'Vui lòng chọn người nhận',
        variant: 'destructive',
      });
      return;
    }

    createNotification.mutate({
      title,
      content,
      recipient_type: recipientType,
      recipient_department: recipientType === 'department' ? selectedDepartment : undefined,
      recipient_user_id: recipientType === 'individual' ? selectedUserId : undefined,
    });
  };

  const getRecipientBadge = (notification: any) => {
    if (notification.recipient_type === 'all') {
      return <Badge variant="secondary">Tất cả</Badge>;
    }
    if (notification.recipient_type === 'department') {
      return <Badge variant="outline">Ban {notification.recipient_department}</Badge>;
    }
    if (notification.recipient_type === 'individual') {
      return (
        <Badge>
          {notification.recipient_profile?.full_name || notification.recipient_profile?.email}
        </Badge>
      );
    }
  };

  const handleNotificationClick = (notification: any) => {
    if (!notification.read && !(isAdmin || isSuperAdmin)) {
      markAsRead.mutate(notification.id);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Bell className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Thông báo</h1>
        </div>

        {(isAdmin || isSuperAdmin) && (
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Gửi thông báo mới
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Tiêu đề</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nhập tiêu đề thông báo"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content">Nội dung</Label>
                  <Textarea
                    id="content"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Nhập nội dung thông báo"
                    rows={4}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient-type">Gửi đến</Label>
                  <Select
                    value={recipientType}
                    onValueChange={(value: any) => setRecipientType(value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="department">Chọn ban cụ thể</SelectItem>
                      <SelectItem value="individual">Chọn người cụ thể</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {recipientType === 'department' && (
                  <div className="space-y-2">
                    <Label htmlFor="department">Chọn ban</Label>
                    <Select
                      value={selectedDepartment}
                      onValueChange={setSelectedDepartment}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn ban" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nhân sự">Nhân sự</SelectItem>
                        <SelectItem value="media">Media</SelectItem>
                        <SelectItem value="content">Content</SelectItem>
                        <SelectItem value="tài chính">Tài chính</SelectItem>
                        <SelectItem value="design">Design</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {recipientType === 'individual' && (
                  <div className="space-y-2">
                    <Label htmlFor="user">Chọn người nhận</Label>
                    <Select
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn người nhận" />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles?.map((profile) => (
                          <SelectItem key={profile.id} value={profile.id}>
                            {profile.full_name || profile.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={createNotification.isPending}>
                  <Send className="h-4 w-4 mr-2" />
                  Gửi thông báo
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Danh sách thông báo</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground text-center py-8">Đang tải...</p>
            ) : !notifications || notifications.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">Chưa có thông báo nào</p>
            ) : (
              <div className="space-y-4">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 border rounded-lg space-y-2 hover:bg-accent/50 transition-colors cursor-pointer relative ${
                      !notification.read && !(isAdmin || isSuperAdmin) ? 'bg-accent/20 border-primary/30' : ''
                    }`}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    {!notification.read && !(isAdmin || isSuperAdmin) && (
                      <div className="absolute top-2 right-2">
                        <span className="h-2 w-2 bg-destructive rounded-full block animate-pulse" />
                      </div>
                    )}
                    <div className="flex items-start justify-between">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-foreground">{notification.title}</h3>
                          {!notification.read && !(isAdmin || isSuperAdmin) && (
                            <Badge variant="destructive" className="text-xs">Mới</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                          {notification.content}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap pt-2">
                          {getRecipientBadge(notification)}
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(notification.created_at), 'dd/MM/yyyy HH:mm', {
                              locale: vi,
                            })}
                          </span>
                          {(isAdmin || isSuperAdmin) && notification.created_by_profile && (
                            <span className="text-xs text-muted-foreground">
                              Bởi: {notification.created_by_profile.full_name || notification.created_by_profile.email}
                            </span>
                          )}
                        </div>
                      </div>
                      {(isAdmin || isSuperAdmin) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification.mutate(notification.id);
                          }}
                          disabled={deleteNotification.isPending}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Notifications;