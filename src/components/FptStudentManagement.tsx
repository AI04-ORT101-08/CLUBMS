import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Check, X, Eye, GraduationCap, Search, Save, Send } from "lucide-react";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";

import { FancySpinner } from "@/components/FancySpinner";
const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

interface FptStudentManagementProps {
  eventId: string;
  eventTitle: string;
  fptTicketQuota: number | null;
  onQuotaUpdated?: () => void;
}

const FptStudentManagement = ({ eventId, eventTitle, fptTicketQuota, onQuotaUpdated }: FptStudentManagementProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewingDoc, setViewingDoc] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const revokeViewingDoc = (docUrl: string | null) => {
    if (docUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(docUrl);
    }
  };

  const closeDoc = () => {
    revokeViewingDoc(viewingDoc);
    setViewingDoc(null);
  };

  const getStudentDocPath = (value: string) => {
    if (!value) return null;
    if (!value.startsWith("http")) return value;

    const match = value.match(/\/storage\/v1\/object\/(?:public|sign)\/fpt-student-docs\/([^?]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  };

  const openDoc = async (storedValue: string) => {
    setLoadingDoc(true);
    revokeViewingDoc(viewingDoc);
    setViewingDoc(null);

    try {
      const path = getStudentDocPath(storedValue);
      if (!path) {
        throw new Error("Không tìm thấy đường dẫn ảnh hợp lệ");
      }

      const { data, error } = await supabase.storage.from("fpt-student-docs").download(path);

      if (error) throw error;

      setViewingDoc(URL.createObjectURL(data));
    } catch (err: any) {
      toast({
        title: "Lỗi",
        description: err.message || "Không thể tải ảnh xác minh",
        variant: "destructive",
      });
    } finally {
      setLoadingDoc(false);
    }
  };

  const [rejectReason, setRejectReason] = useState("");
  const [quotaInput, setQuotaInput] = useState(fptTicketQuota?.toString() || "");
  const [savingQuota, setSavingQuota] = useState(false);

  // Paid FPT ticket option (price + quota). Flow xử lý sẽ update sau.
  const { data: eventRow } = useQuery({
    queryKey: ["event-fpt-paid", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("fpt_paid_ticket_price, fpt_paid_ticket_quota")
        .eq("id", eventId)
        .single();
      if (error) throw error;
      return data as any;
    },
  });
  const [paidEnabled, setPaidEnabled] = useState(false);
  const [paidPriceInput, setPaidPriceInput] = useState("");
  const [paidQuotaInput, setPaidQuotaInput] = useState("");
  const [savingPaid, setSavingPaid] = useState(false);

  // Hydrate from event row when it loads
  const [hydrated, setHydrated] = useState(false);
  if (eventRow && !hydrated) {
    const price = eventRow.fpt_paid_ticket_price;
    const quota = eventRow.fpt_paid_ticket_quota;
    setPaidEnabled(price != null);
    setPaidPriceInput(price != null ? String(price) : "");
    setPaidQuotaInput(quota != null ? String(quota) : "");
    setHydrated(true);
  }

  const handleSavePaid = async () => {
    setSavingPaid(true);
    try {
      const payload: any = paidEnabled
        ? {
            fpt_paid_ticket_price: paidPriceInput.trim() ? Number(paidPriceInput) : null,
            fpt_paid_ticket_quota: paidQuotaInput.trim() ? parseInt(paidQuotaInput) : null,
          }
        : { fpt_paid_ticket_price: null, fpt_paid_ticket_quota: null };
      const { error } = await supabase.from("events").update(payload).eq("id", eventId);
      if (error) throw error;
      toast({ title: "Đã cập nhật vé SV FPT trả phí" });
      queryClient.invalidateQueries({ queryKey: ["event-fpt-paid", eventId] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    } finally {
      setSavingPaid(false);
    }
  };

  const handleSaveQuota = async () => {
    setSavingQuota(true);
    try {
      const val = quotaInput.trim() ? parseInt(quotaInput) : null;
      const { error } = await supabase.from("events").update({ fpt_ticket_quota: val }).eq("id", eventId);
      if (error) throw error;
      toast({ title: "Đã cập nhật số lượng vé FPT" });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      onQuotaUpdated?.();
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    } finally {
      setSavingQuota(false);
    }
  };

  const { data: registrations, isLoading } = useQuery({
    queryKey: ["fpt-registrations", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fpt_student_registrations" as any)
        .select("*, event_registration:event_registration_id(payment_status, transaction_code, updated_at)")
        .eq("event_id", eventId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as any[]).map((row) => ({
        ...row,
        payment_status: row.event_registration?.payment_status ?? null,
        payment_transaction_code: row.event_registration?.transaction_code ?? null,
      }));
    },
  });

  const approvedCount = registrations?.filter((r) => r.status === "approved" && (r.ticket_type ?? "free") === "free").length || 0;

  const approveMutation = useMutation({
    mutationFn: async (regId: string) => {
      const reg = registrations?.find((r) => r.id === regId);
      if (!reg) throw new Error("Không tìm thấy đăng ký");

      const isPaid = reg.ticket_type === "paid";

      // Check quota per ticket type
      if (isPaid) {
        const paidQuota = eventRow?.fpt_paid_ticket_quota;
        const paidApproved = registrations?.filter((r) => r.status === "approved" && r.ticket_type === "paid").length || 0;
        if (paidQuota && paidApproved >= paidQuota) {
          throw new Error("Đã đạt giới hạn số lượng vé SV FPT trả phí");
        }
      } else {
        const freeApproved = registrations?.filter((r) => r.status === "approved" && (r.ticket_type ?? "free") === "free").length || 0;
        if (fptTicketQuota && freeApproved >= fptTicketQuota) {
          throw new Error("Đã đạt giới hạn số lượng vé SV FPT");
        }
      }

      if (isPaid) {
        // Paid flow: approve + create pending event_registration + payment_token.
        // KHÔNG tạo ticket / gửi email tự động. Admin sẽ bấm "Gửi link thanh toán" riêng.
        const price = Number(eventRow?.fpt_paid_ticket_price ?? 0);
        const paymentToken = crypto.randomUUID();

        const { data: regData, error: regErr } = await supabase
          .from("event_registrations")
          .insert({
            event_id: eventId,
            user_name: reg.student_name,
            user_email: reg.email,
            quantity: 1,
            total_amount: price,
            payment_status: "pending",
            payment_method: "fpt_student_paid",
          })
          .select()
          .single();
        if (regErr) throw regErr;

        const { error: updateErr } = await supabase
          .from("fpt_student_registrations" as any)
          .update({
            status: "approved",
            approved_by: user?.id,
            approved_at: new Date().toISOString(),
            payment_token: paymentToken,
            event_registration_id: regData.id,
          })
          .eq("id", regId);
        if (updateErr) throw updateErr;

        return { isPaid: true };
      }

      // Update status
      const { error: updateErr } = await supabase
        .from("fpt_student_registrations" as any)
        .update({
          status: "approved",
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", regId);
      if (updateErr) throw updateErr;

      // Create event_registration with completed status (free ticket)
      const { data: regData, error: regErr } = await supabase
        .from("event_registrations")
        .insert({
          event_id: eventId,
          user_name: reg.student_name,
          user_email: reg.email,
          quantity: 1,
          total_amount: 0,
          payment_status: "completed",
          payment_method: "fpt_student",
        })
        .select()
        .single();
      if (regErr) throw regErr;

      // Generate ticket using atomic function
      const { error: ticketErr } = await supabase.rpc("generate_tickets_atomic" as any, {
        p_registration_id: regData.id,
      });
      if (ticketErr) throw ticketErr;

      // Mark ticket as FPT student
      await supabase
        .from("tickets")
        .update({ is_fpt_student: true } as any)
        .eq("registration_id", regData.id);

      // Send email notification
      try {
        await supabase.functions.invoke("send-ticket-email", {
          body: { registrationId: regData.id },
        });
      } catch (e) {
        console.warn("Email send failed:", e);
      }
      return { isPaid: false };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["fpt-registrations", eventId] });
      toast({
        title: "Đã duyệt",
        description: data?.isPaid
          ? "Đã xác minh SV FPT. Bấm 'Gửi link thanh toán' để gửi email cho sinh viên."
          : "Vé đã được tạo và gửi email cho sinh viên",
      });
    },
    onError: (err: Error) => {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ regId, reason }: { regId: string; reason: string }) => {
      const { error } = await supabase
        .from("fpt_student_registrations" as any)
        .update({ status: "rejected", reject_reason: reason })
        .eq("id", regId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fpt-registrations", eventId] });
      setRejectingId(null);
      setRejectReason("");
      toast({ title: "Đã từ chối", description: "Đăng ký đã bị từ chối" });
    },
    onError: () => {
      toast({ title: "Lỗi", description: "Không thể từ chối đăng ký", variant: "destructive" });
    },
  });

  const sendPaymentLinkMutation = useMutation({
    mutationFn: async (fptRegistrationId: string) => {
      const { error } = await supabase.functions.invoke("send-fpt-payment-email", {
        body: { fptRegistrationId },
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fpt-registrations", eventId] });
      toast({
        title: "Đã gửi link thanh toán",
        description: "Email thanh toán đã được gửi cho sinh viên",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Lỗi",
        description: err.message || "Không thể gửi link thanh toán",
        variant: "destructive",
      });
    },
  });

  const canSendPaymentLink = (registration: any) =>
    registration.status === "approved" &&
    registration.ticket_type === "paid" &&
    !!registration.event_registration_id &&
    registration.payment_status !== "completed";

  const filtered =
    registrations?.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.student_name?.toLowerCase().includes(q) ||
          r.mssv?.toLowerCase().includes(q) ||
          r.email?.toLowerCase().includes(q)
        );
      }
      return true;
    }) || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Đã duyệt</Badge>;
      case "rejected":
        return <Badge variant="destructive">Từ chối</Badge>;
      default:
        return <Badge variant="secondary">Chờ duyệt</Badge>;
    }
  };

  if (isLoading) return <div className="text-center py-8 text-muted-foreground">Đang tải...</div>;

  return (
    <div className="space-y-4">
      {/* Quota Setup */}
      <div className="rounded-lg border border-orange-500/20 bg-orange-500/5 p-4 space-y-3">
        <Label className="text-sm font-medium flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-orange-400" />
          Số lượng vé SV FPT
        </Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min="0"
            placeholder="Không giới hạn"
            value={quotaInput}
            onChange={(e) => setQuotaInput(e.target.value)}
            className="w-40 h-9 text-sm"
          />
          <Button size="sm" onClick={handleSaveQuota} disabled={savingQuota} className="h-9">
            {savingQuota ? <FancySpinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5 mr-1" />}
            Lưu
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Để trống nếu không giới hạn số lượng vé</p>
      </div>

      {/* Paid FPT Ticket Setup */}
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Label className="text-sm font-medium flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-amber-400" />
            Vé SV FPT trả phí
          </Label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={paidEnabled}
              onChange={(e) => setPaidEnabled(e.target.checked)}
              className="h-4 w-4 accent-amber-500"
            />
            Bật
          </label>
        </div>
        {paidEnabled && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Giá vé (VNĐ)</Label>
              <Input
                type="number"
                min="0"
                placeholder="VD: 50000"
                value={paidPriceInput}
                onChange={(e) => setPaidPriceInput(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Số lượng vé</Label>
              <Input
                type="number"
                min="0"
                placeholder="Không giới hạn"
                value={paidQuotaInput}
                onChange={(e) => setPaidQuotaInput(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Cấu hình giá & số lượng riêng cho vé SV FPT trả phí.</p>
          <Button size="sm" onClick={handleSavePaid} disabled={savingPaid} className="h-9">
            {savingPaid ? <FancySpinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5 mr-1" />}
            Lưu
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-orange-400" />
          <span className="text-muted-foreground">SV FPT đã duyệt:</span>
          <strong>
            {approvedCount}
            {fptTicketQuota ? `/${fptTicketQuota}` : ""}
          </strong>
          {fptTicketQuota && (
            <span className="text-xs text-muted-foreground">
              (còn {Math.max(0, fptTicketQuota - approvedCount)} vé)
            </span>
          )}
        </div>
        <span className="text-muted-foreground">Tổng đăng ký: {registrations?.length || 0}</span>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-60">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm tên, MSSV, email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-white/20 bg-white/10 px-2 text-sm"
        >
          <option value="all">Tất cả</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Từ chối</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          {searchQuery || statusFilter !== "all" ? "Không tìm thấy kết quả" : "Chưa có đăng ký vé SV FPT nào"}
        </div>
      ) : (
        <>
          {/* Desktop */}
          <div className="rounded-md border border-white/10 hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>MSSV</TableHead>
                  <TableHead>Lớp</TableHead>
                  <TableHead>Khoá</TableHead>
                  <TableHead>Email</TableHead>
                    <TableHead>Xác minh</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.student_name}</TableCell>
                    <TableCell className="font-mono text-sm">{r.mssv}</TableCell>
                    <TableCell>{r.class_name}</TableCell>
                    <TableCell>{r.khoa}</TableCell>
                    <TableCell className="text-sm">{r.email}</TableCell>
                     <TableCell>
                       {(r.ticket_type ?? "free") === "paid" ? (
                         <div className="space-y-1">
                           <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30">FPT trả phí</Badge>
                           <p className="text-xs text-muted-foreground">Không cần ảnh</p>
                         </div>
                       ) : (
                         <Button
                           variant="ghost"
                           size="sm"
                           onClick={() => openDoc(r.student_doc_url)}
                           disabled={loadingDoc || !r.student_doc_url}
                         >
                           <Eye className="h-3.5 w-3.5" />
                         </Button>
                       )}
                     </TableCell>
                     <TableCell>
                       <div className="space-y-2">
                         {getStatusBadge(r.status)}
                         {(r.ticket_type ?? "free") === "paid" && (
                           <div className="space-y-1 text-xs">
                             <Badge variant={r.payment_status === "completed" ? "default" : "secondary"} className="whitespace-nowrap">
                               {r.payment_status === "completed" ? "Đã TT" : "Chưa TT"}
                             </Badge>
                             <p className="text-muted-foreground">Đã gửi link: {r.payment_link_sent_count || 0} lần</p>
                           </div>
                         )}
                       </div>
                     </TableCell>
                      <TableCell>
                       <div className="flex flex-wrap gap-1 items-center">
                       {r.status === "pending" && (
                         <>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-green-400 hover:text-green-300"
                            onClick={() => approveMutation.mutate(r.id)}
                            disabled={approveMutation.isPending}
                          >
                            {approveMutation.isPending ? (
                              <FancySpinner className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-400 hover:text-red-300"
                            onClick={() => setRejectingId(r.id)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                         </>
                      )}
                      {canSendPaymentLink(r) && (
                         <div className="flex flex-col gap-1">
                           <Button
                             size="sm"
                             variant="outline"
                             className="h-8"
                             onClick={() => sendPaymentLinkMutation.mutate(r.id)}
                             disabled={sendPaymentLinkMutation.isPending || r.payment_status === "completed"}
                           >
                             {sendPaymentLinkMutation.isPending ? (
                               <FancySpinner className="h-3.5 w-3.5" />
                             ) : (
                               <>
                                 <Send className="h-3.5 w-3.5 mr-1" />
                                 Gửi link thanh toán
                               </>
                             )}
                           </Button>
                           {r.payment_link_last_sent_at && (
                             <span className="text-[11px] text-muted-foreground">
                               Gần nhất: {format(toZonedTime(new Date(r.payment_link_last_sent_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}
                             </span>
                           )}
                         </div>
                      )}
                      {r.status === "rejected" && r.reject_reason && (
                        <span className="text-xs text-muted-foreground" title={r.reject_reason}>
                          Lý do: {r.reject_reason}
                        </span>
                      )}
                       </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((r: any) => (
              <div key={r.id} className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{r.student_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.mssv} • {r.class_name} • {r.khoa}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{r.email}</p>
                  </div>
                  {getStatusBadge(r.status)}
                </div>
                <div className="flex items-center gap-2">
                  {(r.ticket_type ?? "free") === "paid" ? (
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30">FPT trả phí</Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => openDoc(r.student_doc_url)}
                      disabled={loadingDoc || !r.student_doc_url}
                    >
                      <Eye className="h-3 w-3 mr-1" /> Xem ảnh
                    </Button>
                  )}
                  {r.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        className="bg-green-500/20 text-green-400 hover:bg-green-500/30 text-xs"
                        onClick={() => approveMutation.mutate(r.id)}
                        disabled={approveMutation.isPending}
                      >
                        <Check className="h-3 w-3 mr-1" /> Duyệt
                      </Button>
                      <Button size="sm" variant="destructive" className="text-xs" onClick={() => setRejectingId(r.id)}>
                        <X className="h-3 w-3 mr-1" /> Từ chối
                      </Button>
                    </>
                  )}
                  {canSendPaymentLink(r) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      onClick={() => sendPaymentLinkMutation.mutate(r.id)}
                      disabled={sendPaymentLinkMutation.isPending || r.payment_status === "completed"}
                    >
                      {sendPaymentLinkMutation.isPending ? (
                        <FancySpinner className="h-3 w-3" />
                      ) : (
                        <>
                          <Send className="h-3 w-3 mr-1" /> Gửi link
                        </>
                      )}
                    </Button>
                  )}
                </div>
                {(r.ticket_type ?? "free") === "paid" && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Thanh toán: {r.payment_status === "completed" ? "Đã TT" : "Chưa TT"}</span>
                    <span>Gửi link: {r.payment_link_sent_count || 0} lần</span>
                  </div>
                )}
                {canSendPaymentLink(r) && r.payment_link_last_sent_at && (
                  <p className="text-[11px] text-muted-foreground">
                    Gửi gần nhất: {format(toZonedTime(new Date(r.payment_link_last_sent_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Doc viewer dialog */}
      <Dialog
        open={!!viewingDoc}
        onOpenChange={(open) => {
          if (!open) closeDoc();
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ảnh xác minh sinh viên</DialogTitle>
          </DialogHeader>
          {viewingDoc && (
            <img
              src={viewingDoc}
              alt="Student doc"
              className="w-full rounded-lg max-h-[75vh] object-contain bg-black/20"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Reject reason dialog */}
      <Dialog
        open={!!rejectingId}
        onOpenChange={() => {
          setRejectingId(null);
          setRejectReason("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Lý do từ chối</DialogTitle>
            <DialogDescription>Nhập lý do để sinh viên biết vì sao bị từ chối</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="VD: Ảnh không rõ MSSV..."
            rows={3}
          />
          <Button
            variant="destructive"
            disabled={!rejectReason.trim() || rejectMutation.isPending}
            onClick={() => rejectingId && rejectMutation.mutate({ regId: rejectingId, reason: rejectReason })}
          >
            {rejectMutation.isPending ? <FancySpinner className="h-4 w-4 mr-2" /> : null}
            Xác nhận từ chối
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FptStudentManagement;
