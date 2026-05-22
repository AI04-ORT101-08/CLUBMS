import { useEffect, useState } from "react";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, KeyRound, Loader2 } from "lucide-react";
import { format } from "date-fns";

interface Tenant {
  id: string;
  name: string;
  owner_email: string;
  owner_user_id: string | null;
  expires_at: string;
  is_active: boolean;
  created_at: string;
}

const TenantManagement = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pwDialog, setPwDialog] = useState<{ open: boolean; tenant?: Tenant }>({ open: false });
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", expires_at: "" });
  const [newPassword, setNewPassword] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("tenant-admin", { body: { action: "list" } });
    if (error) toast.error(error.message);
    else setTenants(data?.tenants ?? []);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const handleCreate = async () => {
    if (!form.name || !form.email || !form.password || !form.expires_at) {
      toast.error("Vui lòng điền đủ thông tin");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("tenant-admin", {
      body: { action: "create", ...form, expires_at: new Date(form.expires_at).toISOString() },
    });
    setSubmitting(false);
    if (error || data?.error) {
      toast.error(error?.message || data?.error);
      return;
    }
    toast.success("Đã tạo khách hàng");
    setDialogOpen(false);
    setForm({ name: "", email: "", password: "", expires_at: "" });
    void load();
  };

  const handleToggleActive = async (t: Tenant) => {
    const { error } = await supabase.functions.invoke("tenant-admin", {
      body: { action: "update", id: t.id, is_active: !t.is_active },
    });
    if (error) toast.error(error.message);
    else { toast.success("Đã cập nhật"); void load(); }
  };

  const handleExtend = async (t: Tenant, days: number) => {
    const newDate = new Date(Math.max(Date.now(), new Date(t.expires_at).getTime()) + days * 86400000).toISOString();
    const { error } = await supabase.functions.invoke("tenant-admin", {
      body: { action: "update", id: t.id, expires_at: newDate },
    });
    if (error) toast.error(error.message);
    else { toast.success(`Đã gia hạn +${days} ngày`); void load(); }
  };

  const handleDelete = async (t: Tenant) => {
    if (!confirm(`Xoá khách hàng "${t.name}"? Toàn bộ dữ liệu sự kiện sẽ bị xoá.`)) return;
    const { error } = await supabase.functions.invoke("tenant-admin", {
      body: { action: "delete", id: t.id, user_id: t.owner_user_id },
    });
    if (error) toast.error(error.message);
    else { toast.success("Đã xoá"); void load(); }
  };

  const handleResetPassword = async () => {
    if (!pwDialog.tenant || !newPassword || newPassword.length < 6) {
      toast.error("Mật khẩu tối thiểu 6 ký tự");
      return;
    }
    const { error } = await supabase.functions.invoke("tenant-admin", {
      body: { action: "reset_password", user_id: pwDialog.tenant.owner_user_id, password: newPassword },
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Đã đặt lại mật khẩu");
      setPwDialog({ open: false });
      setNewPassword("");
    }
  };

  return (
    <>
      <Navigation />
      <div className="container mx-auto px-4 pt-24 pb-12 max-w-6xl">
        <Card className="bg-black/40 backdrop-blur-xl border-white/10">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Quản lý khách hàng</CardTitle>
            <Button onClick={() => setDialogOpen(true)} size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> Thêm khách hàng
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Hết hạn</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((t) => {
                    const expired = new Date(t.expires_at) < new Date();
                    return (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.name}</TableCell>
                        <TableCell>{t.owner_email}</TableCell>
                        <TableCell>{format(new Date(t.expires_at), "dd/MM/yyyy HH:mm")}</TableCell>
                        <TableCell>
                          {!t.is_active ? <Badge variant="secondary">Tắt</Badge>
                            : expired ? <Badge variant="destructive">Hết hạn</Badge>
                            : <Badge className="bg-emerald-500/20 text-emerald-300">Hoạt động</Badge>}
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="sm" variant="ghost" onClick={() => handleExtend(t, 30)}>+30d</Button>
                          <Button size="sm" variant="ghost" onClick={() => handleToggleActive(t)}>
                            {t.is_active ? "Tắt" : "Bật"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setPwDialog({ open: true, tenant: t })}>
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDelete(t)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {tenants.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Chưa có khách hàng nào</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Thêm khách hàng mới</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Tên khách hàng</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Email đăng nhập</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label>Mật khẩu</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <div><Label>Ngày hết hạn sử dụng</Label><Input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Huỷ</Button>
            <Button onClick={handleCreate} disabled={submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tạo"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pwDialog.open} onOpenChange={(o) => setPwDialog({ open: o })}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đặt lại mật khẩu cho {pwDialog.tenant?.name}</DialogTitle></DialogHeader>
          <Input type="text" placeholder="Mật khẩu mới" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPwDialog({ open: false })}>Huỷ</Button>
            <Button onClick={handleResetPassword}>Đặt lại</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TenantManagement;