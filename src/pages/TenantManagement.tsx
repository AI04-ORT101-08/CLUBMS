import { useEffect, useMemo, useState } from "react";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, KeyRound, Loader2, Search, Pencil, History, Copy, RefreshCw, MoreHorizontal, Eye, Power, CalendarPlus, CheckCircle2, XCircle, Building2, Mail, Phone, Wallet, Image as ImageIcon, FileText } from "lucide-react";
import { format } from "date-fns";

interface TenantUsage {
  events_count: number;
  events_active: number;
  tickets_count: number;
  tickets_this_month: number;
  registrations_count: number;
  revenue_this_month: number;
}
interface Tenant {
  id: string;
  name: string;
  slug: string | null;
  owner_email: string;
  owner_user_id: string | null;
  expires_at: string;
  is_active: boolean;
  created_at: string;
  plan: string;
  max_events: number | null;
  max_tickets_per_month: number | null;
  contact_phone: string | null;
  sender_email_name: string | null;
  notes: string | null;
  logo_url: string | null;
  brand_color: string | null;
  sepay_api_token: string | null;
  sepay_account_number: string | null;
  sepay_bank_code: string | null;
  sepay_account_holder: string | null;
  usage?: TenantUsage;
}

const emptyForm = {
  name: "", email: "", password: "", expires_at: "",
  plan: "standard", contact_phone: "", sender_email_name: "",
  max_events: "" as string | number, max_tickets_per_month: "" as string | number,
  notes: "",
};

const genPassword = () => Math.random().toString(36).slice(-4) + Math.random().toString(36).slice(-4).toUpperCase() + "!" + Math.floor(Math.random() * 100);

const statusOf = (t: Tenant) => {
  if (!t.is_active) return { label: "Đã tắt", cls: "bg-muted text-muted-foreground" };
  const days = Math.floor((new Date(t.expires_at).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Hết hạn", cls: "bg-destructive/20 text-destructive" };
  if (days <= 7) return { label: `Còn ${days}d`, cls: "bg-amber-500/20 text-amber-400" };
  return { label: "Hoạt động", cls: "bg-emerald-500/20 text-emerald-400" };
};

const TenantManagement = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "expired" | "disabled">("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState<Tenant | null>(null);
  const [pwDialog, setPwDialog] = useState<Tenant | null>(null);
  const [auditOpen, setAuditOpen] = useState<Tenant | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [credentialsDialog, setCredentialsDialog] = useState<{ email: string; password: string } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState<Tenant | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [editForm, setEditForm] = useState({ ...emptyForm });
  const [newPassword, setNewPassword] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("tenant-admin", { body: { action: "list" } });
    if (error) toast.error(error.message);
    else setTenants(data?.tenants ?? []);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    return tenants.filter((t) => {
      if (q && !`${t.name} ${t.owner_email}`.toLowerCase().includes(q.toLowerCase())) return false;
      const days = (new Date(t.expires_at).getTime() - Date.now()) / 86400000;
      if (filter === "active") return t.is_active && days >= 0;
      if (filter === "expired") return t.is_active && days < 0;
      if (filter === "disabled") return !t.is_active;
      return true;
    });
  }, [tenants, q, filter]);

  const totals = useMemo(() => ({
    total: tenants.length,
    active: tenants.filter((t) => t.is_active && new Date(t.expires_at) > new Date()).length,
    expiringSoon: tenants.filter((t) => {
      const d = (new Date(t.expires_at).getTime() - Date.now()) / 86400000;
      return t.is_active && d >= 0 && d <= 7;
    }).length,
    revenue: tenants.reduce((s, t) => s + Number(t.usage?.revenue_this_month ?? 0), 0),
  }), [tenants]);

  const handleCreate = async () => {
    if (!form.name || !form.email || !form.password || !form.expires_at) {
      toast.error("Vui lòng điền đủ thông tin bắt buộc");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("tenant-admin", {
      body: {
        action: "create",
        name: form.name, email: form.email, password: form.password,
        expires_at: new Date(form.expires_at).toISOString(),
        plan: form.plan, contact_phone: form.contact_phone || null,
        sender_email_name: form.sender_email_name || null,
        max_events: form.max_events ? Number(form.max_events) : null,
        max_tickets_per_month: form.max_tickets_per_month ? Number(form.max_tickets_per_month) : null,
        notes: form.notes || null,
      },
    });
    setSubmitting(false);
    if (error || data?.error) { toast.error(error?.message || data?.error); return; }
    setCredentialsDialog({ email: form.email, password: form.password });
    setCreateOpen(false);
    setForm({ ...emptyForm });
    void load();
  };

  const openEdit = (t: Tenant) => {
    setEditForm({
      name: t.name, email: t.owner_email, password: "",
      expires_at: format(new Date(t.expires_at), "yyyy-MM-dd'T'HH:mm"),
      plan: t.plan || "standard",
      contact_phone: t.contact_phone || "",
      sender_email_name: t.sender_email_name || "",
      max_events: t.max_events ?? "",
      max_tickets_per_month: t.max_tickets_per_month ?? "",
      notes: t.notes || "",
    });
    setEditOpen(t);
  };

  const saveEdit = async () => {
    if (!editOpen) return;
    setSubmitting(true);
    const { error } = await supabase.functions.invoke("tenant-admin", {
      body: {
        action: "update",
        id: editOpen.id,
        name: editForm.name,
        expires_at: new Date(editForm.expires_at).toISOString(),
        plan: editForm.plan,
        contact_phone: editForm.contact_phone || null,
        sender_email_name: editForm.sender_email_name || null,
        max_events: editForm.max_events ? Number(editForm.max_events) : null,
        max_tickets_per_month: editForm.max_tickets_per_month ? Number(editForm.max_tickets_per_month) : null,
        notes: editForm.notes || null,
      },
    });
    setSubmitting(false);
    if (error) toast.error(error.message);
    else { toast.success("Đã cập nhật"); setEditOpen(null); void load(); }
  };

  const handleToggleActive = async (t: Tenant) => {
    const { error } = await supabase.functions.invoke("tenant-admin", { body: { action: "update", id: t.id, is_active: !t.is_active } });
    if (error) toast.error(error.message);
    else { toast.success(t.is_active ? "Đã tắt tài khoản" : "Đã kích hoạt"); void load(); }
  };

  const handleExtend = async (t: Tenant, days: number) => {
    const newDate = new Date(Math.max(Date.now(), new Date(t.expires_at).getTime()) + days * 86400000).toISOString();
    const { error } = await supabase.functions.invoke("tenant-admin", { body: { action: "update", id: t.id, expires_at: newDate } });
    if (error) toast.error(error.message);
    else { toast.success(`Đã gia hạn +${days} ngày`); void load(); }
  };

  const handleDelete = async (t: Tenant) => {
    const c = prompt(`Nhập tên "${t.name}" để xác nhận xoá vĩnh viễn (toàn bộ dữ liệu sự kiện sẽ mất):`);
    if (c !== t.name) return;
    const { error } = await supabase.functions.invoke("tenant-admin", { body: { action: "delete", id: t.id, user_id: t.owner_user_id } });
    if (error) toast.error(error.message);
    else { toast.success("Đã xoá"); void load(); }
  };

  const handleResetPassword = async () => {
    if (!pwDialog || !newPassword || newPassword.length < 6) { toast.error("Mật khẩu tối thiểu 6 ký tự"); return; }
    const { error } = await supabase.functions.invoke("tenant-admin", { body: { action: "reset_password", user_id: pwDialog.owner_user_id, password: newPassword } });
    if (error) toast.error(error.message);
    else { toast.success("Đã đặt lại mật khẩu"); setPwDialog(null); setNewPassword(""); }
  };

  const openAudit = async (t: Tenant) => {
    setAuditOpen(t);
    setAuditLogs([]);
    const { data } = await supabase.functions.invoke("tenant-admin", { body: { action: "audit_log", id: t.id } });
    setAuditLogs(data?.logs ?? []);
  };

  return (
    <>
      <Navigation />
      <div className="container mx-auto px-4 pt-24 pb-12 max-w-7xl">
        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {[
            { label: "Tổng khách hàng", value: totals.total },
            { label: "Đang hoạt động", value: totals.active },
            { label: "Sắp hết hạn (≤7d)", value: totals.expiringSoon },
            { label: "Doanh thu tháng", value: totals.revenue.toLocaleString("vi-VN") + " ₫" },
          ].map((s) => (
            <Card key={s.label} className="!bg-background/95 !backdrop-blur-none border border-border shadow-sm !text-foreground">
              <CardContent className="p-4">
                <p className="text-xs text-foreground/60">{s.label}</p>
                <p className="text-2xl font-semibold mt-1 text-foreground">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="!bg-background/95 !backdrop-blur-none border border-border shadow-sm !text-foreground">
          <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-lg">Quản lý khách hàng</CardTitle>
            <div className="flex gap-2 items-center flex-wrap">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Tìm tên/email..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 h-9 w-56" />
              </div>
              <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
                <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả</SelectItem>
                  <SelectItem value="active">Hoạt động</SelectItem>
                  <SelectItem value="expired">Hết hạn</SelectItem>
                  <SelectItem value="disabled">Đã tắt</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="ghost" size="icon" onClick={load} className="h-9 w-9"><RefreshCw className="h-4 w-4" /></Button>
              <Button onClick={() => { setForm({ ...emptyForm, password: genPassword() }); setCreateOpen(true); }} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> Thêm khách hàng
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>Gói</TableHead>
                      <TableHead>Cài đặt</TableHead>
                      <TableHead>Sử dụng</TableHead>
                      <TableHead className="text-right">Doanh thu tháng</TableHead>
                      <TableHead>Hết hạn</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((t) => {
                      const st = statusOf(t);
                      const evLimit = t.max_events ? `/${t.max_events}` : "";
                      const tkLimit = t.max_tickets_per_month ? `/${t.max_tickets_per_month}` : "";
                      const sepayOK = !!(t.sepay_api_token && t.sepay_account_number);
                      const brandOK = !!(t.sender_email_name || t.logo_url);
                      return (
                        <TableRow key={t.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => setDetailsOpen(t)}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {t.logo_url ? (
                                <img src={t.logo_url} alt="" className="h-9 w-9 rounded object-cover border border-border" />
                              ) : (
                                <div className="h-9 w-9 rounded bg-primary/10 flex items-center justify-center shrink-0">
                                  <Building2 className="h-4 w-4 text-primary" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-medium truncate">{t.name}</div>
                                <div className="text-xs text-muted-foreground truncate">{t.owner_email}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell><Badge variant="outline" className="uppercase text-xs">{t.plan}</Badge></TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={sepayOK ? "default" : "outline"} className={`text-[10px] gap-1 ${sepayOK ? "" : "text-muted-foreground"}`}>
                                {sepayOK ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />} SePay
                              </Badge>
                              <Badge variant={brandOK ? "default" : "outline"} className={`text-[10px] gap-1 ${brandOK ? "" : "text-muted-foreground"}`}>
                                {brandOK ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />} Brand
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            <div>{t.usage?.events_count ?? 0}{evLimit} sự kiện</div>
                            <div>{t.usage?.tickets_this_month ?? 0}{tkLimit} vé/tháng</div>
                          </TableCell>
                          <TableCell className="tabular-nums text-right whitespace-nowrap">{Number(t.usage?.revenue_this_month ?? 0).toLocaleString("vi-VN")} ₫</TableCell>
                          <TableCell className="text-sm whitespace-nowrap">{format(new Date(t.expires_at), "dd/MM/yyyy")}</TableCell>
                          <TableCell><Badge className={st.cls}>{st.label}</Badge></TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button size="icon" variant="ghost" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuItem onClick={() => setDetailsOpen(t)}><Eye className="h-4 w-4 mr-2" />Xem chi tiết</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openEdit(t)}><Pencil className="h-4 w-4 mr-2" />Sửa thông tin</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExtend(t, 30)}><CalendarPlus className="h-4 w-4 mr-2" />Gia hạn +30 ngày</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExtend(t, 90)}><CalendarPlus className="h-4 w-4 mr-2" />Gia hạn +90 ngày</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setPwDialog(t)}><KeyRound className="h-4 w-4 mr-2" />Đặt lại mật khẩu</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openAudit(t)}><History className="h-4 w-4 mr-2" />Lịch sử</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleToggleActive(t)}><Power className="h-4 w-4 mr-2" />{t.is_active ? "Tắt tài khoản" : "Kích hoạt"}</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(t)}><Trash2 className="h-4 w-4 mr-2" />Xoá vĩnh viễn</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filtered.length === 0 && (
                      <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">Không có khách hàng phù hợp</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Thêm khách hàng mới</DialogTitle></DialogHeader>
          <Tabs defaultValue="basic">
            <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="basic">Cơ bản</TabsTrigger><TabsTrigger value="limits">Gói & Giới hạn</TabsTrigger></TabsList>
            <TabsContent value="basic" className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tên khách hàng *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div><Label>SĐT liên hệ</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
              </div>
              <div><Label>Email đăng nhập *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div>
                <Label>Mật khẩu *</Label>
                <div className="flex gap-2">
                  <Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <Button type="button" variant="outline" onClick={() => setForm({ ...form, password: genPassword() })}>Tạo</Button>
                </div>
              </div>
              <div><Label>Hết hạn sử dụng *</Label><Input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></div>
              <div><Label>Tên hiển thị khi gửi email vé</Label><Input placeholder="VD: Ban tổ chức ABC" value={form.sender_email_name} onChange={(e) => setForm({ ...form, sender_email_name: e.target.value })} /></div>
              <div><Label>Ghi chú nội bộ</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </TabsContent>
            <TabsContent value="limits" className="space-y-3 pt-3">
              <div>
                <Label>Gói dịch vụ</Label>
                <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="standard">Standard</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Số sự kiện tối đa (trống = không giới hạn)</Label><Input type="number" min={0} value={form.max_events} onChange={(e) => setForm({ ...form, max_events: e.target.value })} /></div>
                <div><Label>Số vé/tháng tối đa</Label><Input type="number" min={0} value={form.max_tickets_per_month} onChange={(e) => setForm({ ...form, max_tickets_per_month: e.target.value })} /></div>
              </div>
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Huỷ</Button>
            <Button onClick={handleCreate} disabled={submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tạo khách hàng"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editOpen} onOpenChange={(o) => !o && setEditOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Sửa khách hàng {editOpen?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Tên</Label><Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></div>
              <div><Label>SĐT</Label><Input value={editForm.contact_phone} onChange={(e) => setEditForm({ ...editForm, contact_phone: e.target.value })} /></div>
            </div>
            <div><Label>Hết hạn</Label><Input type="datetime-local" value={editForm.expires_at} onChange={(e) => setEditForm({ ...editForm, expires_at: e.target.value })} /></div>
            <div>
              <Label>Gói</Label>
              <Select value={editForm.plan} onValueChange={(v) => setEditForm({ ...editForm, plan: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Số sự kiện tối đa</Label><Input type="number" value={editForm.max_events} onChange={(e) => setEditForm({ ...editForm, max_events: e.target.value })} /></div>
              <div><Label>Số vé/tháng</Label><Input type="number" value={editForm.max_tickets_per_month} onChange={(e) => setEditForm({ ...editForm, max_tickets_per_month: e.target.value })} /></div>
            </div>
            <div><Label>Tên hiển thị khi gửi email</Label><Input value={editForm.sender_email_name} onChange={(e) => setEditForm({ ...editForm, sender_email_name: e.target.value })} /></div>
            <div><Label>Ghi chú</Label><Textarea rows={2} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(null)}>Huỷ</Button>
            <Button onClick={saveEdit} disabled={submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset password */}
      <Dialog open={!!pwDialog} onOpenChange={(o) => !o && setPwDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đặt lại mật khẩu cho {pwDialog?.name}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Mật khẩu mới</Label>
            <div className="flex gap-2">
              <Input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => setNewPassword(genPassword())}>Tạo</Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPwDialog(null)}>Huỷ</Button>
            <Button onClick={handleResetPassword}>Đặt lại</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials display */}
      <Dialog open={!!credentialsDialog} onOpenChange={(o) => !o && setCredentialsDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tài khoản đã tạo</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Vui lòng lưu lại thông tin đăng nhập bên dưới. Mật khẩu sẽ không hiển thị lại.</p>
            <div className="space-y-2 p-3 bg-muted rounded-md font-mono text-sm">
              <div className="flex justify-between items-center"><span>{credentialsDialog?.email}</span>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(credentialsDialog!.email); toast.success("Copied"); }}><Copy className="h-3 w-3" /></Button>
              </div>
              <div className="flex justify-between items-center"><span>{credentialsDialog?.password}</span>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(credentialsDialog!.password); toast.success("Copied"); }}><Copy className="h-3 w-3" /></Button>
              </div>
            </div>
            <Button className="w-full" onClick={() => {
              navigator.clipboard.writeText(`Email: ${credentialsDialog!.email}\nMật khẩu: ${credentialsDialog!.password}`);
              toast.success("Đã copy đầy đủ");
            }}>Copy tất cả</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Audit log */}
      <Dialog open={!!auditOpen} onOpenChange={(o) => !o && setAuditOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Lịch sử — {auditOpen?.name}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {auditLogs.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">Chưa có hoạt động</p>}
            {auditLogs.map((l) => (
              <div key={l.id} className="text-sm p-2 border-l-2 border-primary/50 bg-muted/30">
                <div className="flex justify-between">
                  <span className="font-medium">{l.action}</span>
                  <span className="text-xs text-muted-foreground">{format(new Date(l.created_at), "dd/MM/yyyy HH:mm")}</span>
                </div>
                <div className="text-xs text-muted-foreground">{l.actor_email}</div>
                {Object.keys(l.details || {}).length > 0 && (
                  <pre className="text-[10px] mt-1 opacity-70 overflow-x-auto">{JSON.stringify(l.details, null, 0)}</pre>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Details dialog */}
      <Dialog open={!!detailsOpen} onOpenChange={(o) => !o && setDetailsOpen(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {detailsOpen?.logo_url ? (
                <img src={detailsOpen.logo_url} alt="" className="h-10 w-10 rounded object-cover border border-border" />
              ) : (
                <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center"><Building2 className="h-5 w-5 text-primary" /></div>
              )}
              <div>
                <div>{detailsOpen?.name}</div>
                <div className="text-xs font-normal text-muted-foreground">{detailsOpen?.owner_email}</div>
              </div>
            </DialogTitle>
          </DialogHeader>
          {detailsOpen && (() => {
            const t = detailsOpen;
            const st = statusOf(t);
            const Row = ({ icon: Icon, label, value, mono }: { icon: any; label: string; value: React.ReactNode; mono?: boolean }) => (
              <div className="flex items-start gap-3 py-2 border-b border-border/50 last:border-0">
                <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className={`text-sm break-words ${mono ? "font-mono" : ""}`}>{value ?? <span className="text-muted-foreground italic">Chưa có</span>}</div>
                </div>
              </div>
            );
            return (
              <div className="space-y-4">
                {/* Status header */}
                <div className="flex flex-wrap gap-2">
                  <Badge className={st.cls}>{st.label}</Badge>
                  <Badge variant="outline" className="uppercase">{t.plan}</Badge>
                  <Badge variant="outline">Tạo {format(new Date(t.created_at), "dd/MM/yyyy")}</Badge>
                  <Badge variant="outline">Hết hạn {format(new Date(t.expires_at), "dd/MM/yyyy HH:mm")}</Badge>
                </div>

                {/* Usage stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { label: "Sự kiện", value: `${t.usage?.events_count ?? 0}${t.max_events ? `/${t.max_events}` : ""}` },
                    { label: "Đang mở", value: t.usage?.events_active ?? 0 },
                    { label: "Vé tháng", value: `${t.usage?.tickets_this_month ?? 0}${t.max_tickets_per_month ? `/${t.max_tickets_per_month}` : ""}` },
                    { label: "Doanh thu tháng", value: Number(t.usage?.revenue_this_month ?? 0).toLocaleString("vi-VN") + " ₫" },
                  ].map((s) => (
                    <div key={s.label} className="rounded border border-border p-3 bg-muted/30">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.label}</div>
                      <div className="text-lg font-semibold mt-1">{s.value}</div>
                    </div>
                  ))}
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {/* Contact & Branding */}
                  <div className="rounded border border-border p-4">
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-2"><Building2 className="h-4 w-4" />Thông tin công ty</h4>
                    <Row icon={Mail} label="Email đăng nhập" value={t.owner_email} mono />
                    <Row icon={Phone} label="SĐT liên hệ" value={t.contact_phone} />
                    <Row icon={Mail} label="Tên gửi email vé" value={t.sender_email_name} />
                    <Row icon={ImageIcon} label="Logo URL" value={t.logo_url ? <a href={t.logo_url} target="_blank" rel="noreferrer" className="text-primary underline break-all">{t.logo_url}</a> : null} />
                    <Row icon={FileText} label="Slug" value={t.slug} mono />
                  </div>

                  {/* SePay config */}
                  <div className="rounded border border-border p-4">
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-2"><Wallet className="h-4 w-4" />Cấu hình SePay</h4>
                    <Row icon={KeyRound} label="API Token" value={t.sepay_api_token ? (
                      <span className="flex items-center gap-2">
                        <span className="font-mono">••••{t.sepay_api_token.slice(-4)}</span>
                        <Badge variant="outline" className="text-[10px]"><CheckCircle2 className="h-2.5 w-2.5 mr-1" />Đã cấu hình</Badge>
                      </span>
                    ) : null} />
                    <Row icon={Wallet} label="Số tài khoản" value={t.sepay_account_number} mono />
                    <Row icon={Wallet} label="Mã ngân hàng" value={t.sepay_bank_code} mono />
                    <Row icon={Building2} label="Chủ tài khoản" value={t.sepay_account_holder} />
                  </div>
                </div>

                {/* Limits */}
                <div className="rounded border border-border p-4">
                  <h4 className="text-sm font-semibold mb-2">Giới hạn gói</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">Số sự kiện tối đa: </span>{t.max_events ?? "Không giới hạn"}</div>
                    <div><span className="text-muted-foreground">Vé/tháng: </span>{t.max_tickets_per_month ?? "Không giới hạn"}</div>
                  </div>
                </div>

                {/* Notes */}
                {t.notes && (
                  <div className="rounded border border-border p-4">
                    <h4 className="text-sm font-semibold mb-2">Ghi chú nội bộ</h4>
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">{t.notes}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => { setDetailsOpen(null); openEdit(t); }}><Pencil className="h-4 w-4 mr-2" />Sửa</Button>
                  <Button variant="outline" size="sm" onClick={() => { setDetailsOpen(null); setPwDialog(t); }}><KeyRound className="h-4 w-4 mr-2" />Đặt lại mật khẩu</Button>
                  <Button variant="outline" size="sm" onClick={() => { setDetailsOpen(null); openAudit(t); }}><History className="h-4 w-4 mr-2" />Lịch sử</Button>
                  <Button variant="outline" size="sm" onClick={() => handleExtend(t, 30)}><CalendarPlus className="h-4 w-4 mr-2" />+30 ngày</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TenantManagement;