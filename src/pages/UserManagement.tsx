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

import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

import { FancySpinner } from "@/components/FancySpinner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { UserCheck } from "lucide-react";
type UserRole = 'superadmin' | 'admin' | 'department_leader' | 'user' | 'external';
const DEPARTMENTS = ["nhân sự", "media", "content", "tài chính", "design"] as const;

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
          role: (userRole?.role || 'external') as UserRole,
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

  const [convertUser, setConvertUser] = useState<UserWithRole | null>(null);
  const [form, setForm] = useState({ name: "", mssv: "", phone: "", department: "" });

  const openConvert = (u: UserWithRole) => {
    setConvertUser(u);
    setForm({ name: u.full_name || "", mssv: "", phone: "", department: "" });
  };

  const convertMutation = useMutation({
    mutationFn: async () => {
      if (!convertUser) return;
      const name = form.name.trim();
      const mssv = form.mssv.trim().toUpperCase();
      if (!name || !mssv || !form.department) throw new Error("Vui lòng nhập họ tên, MSSV và chọn ban");
      if (/[0-9!@#$%^&*()_+=\[\]{};:"\\|,.<>/?~`]/.test(name)) throw new Error("Họ tên không được chứa số hoặc ký tự đặc biệt");
      const phone = form.phone.trim();
      if (phone && !/^0\d{9}$/.test(phone)) throw new Error("Số điện thoại phải gồm 10 số, bắt đầu bằng 0");

      const { data: existing } = await supabase.from('members').select('id').ilike('email', convertUser.email).maybeSingle();
      if (!existing) {
        const { error: mErr } = await supabase.from('members').insert({
          name, mssv, email: convertUser.email, phone: phone || null, department: form.department as any,
        });
        if (mErr) throw mErr;
      }
      const { data: roleRow } = await supabase.from('user_roles').select('id').eq('user_id', convertUser.id).maybeSingle();
      const { error: rErr } = roleRow
        ? await supabase.from('user_roles').update({ role: 'user' }).eq('user_id', convertUser.id)
        : await supabase.from('user_roles').insert({ user_id: convertUser.id, role: 'user' });
      if (rErr) throw rErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast.success('Đã chuyển thành tài khoản thành viên CLB');
      setConvertUser(null);
    },
    onError: (e: any) => toast.error(e.message || 'Không thể chuyển đổi tài khoản'),
  });

  const handleRoleChange = (userId: string, newRole: string) => {
    updateRoleMutation.mutate({ userId, newRole: newRole as UserRole });
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-2 text-foreground">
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
                <FancySpinner className="h-8 w-8 text-primary" />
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
                      {user.role === 'external' && (
                        <Badge variant="secondary" className="mt-1">Tài khoản Mirai Space</Badge>
                      )}
                    </div>
                    {user.role === 'external' && (
                      <Button size="sm" variant="outline" onClick={() => openConvert(user)}>
                        <UserCheck className="h-4 w-4 mr-1" /> Chuyển thành thành viên CLB
                      </Button>
                    )}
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
                          <SelectItem value="external" disabled={user.role !== 'external'}>
                            <span className="font-medium">🌐 Mirai Space</span>
                          </SelectItem>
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
        <Dialog open={!!convertUser} onOpenChange={(o) => !o && setConvertUser(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Chuyển thành thành viên CLB</DialogTitle>
              <DialogDescription>
                {convertUser?.email} sẽ được thêm vào danh sách thành viên và có quyền Thành viên. Tài khoản Mirai Space vẫn giữ nguyên.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div><Label>Họ tên</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>MSSV</Label><Input value={form.mssv} onChange={(e) => setForm({ ...form, mssv: e.target.value })} placeholder="VD: SE123456" /></div>
              <div><Label>Số điện thoại (không bắt buộc)</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div>
                <Label>Ban</Label>
                <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn ban" /></SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConvertUser(null)}>Hủy</Button>
              <Button onClick={() => convertMutation.mutate()} disabled={convertMutation.isPending}>
                {convertMutation.isPending && <FancySpinner className="h-4 w-4 mr-2" />}Xác nhận
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default UserManagement;