import { useState } from "react";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

type UserRole = 'superadmin' | 'admin' | 'department_leader' | 'user';

interface UserWithRole {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
}

const UserManagement = () => {
  const queryClient = useQueryClient();

  const { data: users, isLoading } = useQuery({
    queryKey: ['users-with-roles'],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email, full_name, avatar_url');

      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('*');

      if (rolesError) throw rolesError;

      const usersWithRoles: UserWithRole[] = profiles.map(profile => {
        const userRole = roles.find(r => r.user_id === profile.id);
        return {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          avatar_url: profile.avatar_url,
          role: (userRole?.role || 'user') as UserRole,
        };
      });

      return usersWithRoles;
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: UserRole }) => {
      const { error } = await supabase
        .from('user_roles')
        .update({ role: newRole })
        .eq('user_id', userId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast.success('Đã cập nhật quyền thành công');
    },
    onError: (error) => {
      console.error('Error updating role:', error);
      toast.error('Không thể cập nhật quyền');
    },
  });

  const handleRoleChange = (userId: string, newRole: string) => {
    updateRoleMutation.mutate({ userId, newRole: newRole as UserRole });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Quản lý tài khoản
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Phân quyền và quản lý người dùng. Chọn role phù hợp cho từng thành viên.
          </p>
        </div>

        <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle className="text-xl sm:text-2xl">Danh sách tài khoản</CardTitle>
            <CardDescription className="text-sm">
              Click vào dropdown "Quyền" bên dưới để thay đổi quyền của người dùng
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : users?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Chưa có tài khoản nào trong hệ thống
              </div>
            ) : (
              <div className="space-y-3">
                {users?.map((user) => (
                  <div
                    key={user.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-border rounded-lg hover:bg-secondary/50 transition-colors"
                  >
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={user.avatar_url || undefined} alt={user.full_name || user.email} />
                      <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                        {(user.full_name || user.email).split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm sm:text-base truncate">
                        {user.full_name || 'Chưa có tên'}
                      </p>
                      <p className="text-xs sm:text-sm text-muted-foreground truncate">
                        {user.email}
                      </p>
                    </div>
                    <div className="w-full sm:w-52">
                      <label className="text-xs font-medium text-muted-foreground mb-1 block sm:hidden">
                        Quyền:
                      </label>
                      <Select
                        value={user.role}
                        onValueChange={(value) => handleRoleChange(user.id, value)}
                        disabled={updateRoleMutation.isPending}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">
                            <span className="font-medium">👤 Thành viên</span>
                          </SelectItem>
                          <SelectItem value="department_leader">
                            <span className="font-medium">👔 Trưởng ban</span>
                          </SelectItem>
                          <SelectItem value="admin">
                            <span className="font-medium">⚙️ Admin</span>
                          </SelectItem>
                          <SelectItem value="superadmin">
                            <span className="font-medium">🔐 Super Admin</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <h3 className="font-semibold mb-2 text-sm sm:text-base">💡 Hướng dẫn phân quyền:</h3>
          <ul className="space-y-1 text-xs sm:text-sm text-muted-foreground">
            <li>• <strong>Thành viên:</strong> Xem thông tin và nộp quỹ</li>
            <li>• <strong>Trưởng ban:</strong> Tạo và quản lý task cho ban của mình</li>
            <li>• <strong>Admin:</strong> Quản lý toàn bộ hệ thống (thành viên, quỹ, thông báo)</li>
            <li>• <strong>Super Admin:</strong> Quyền cao nhất, quản lý mã đăng ký và đồng bộ tài khoản</li>
          </ul>
        </div>
      </main>
    </div>
  );
};

export default UserManagement;