import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, X, Search, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface FundManagementDialogProps {
  fundId: string;
  fundName: string;
  fundAmount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Member {
  id: string;
  name: string;
  mssv: string;
  email: string | null;
  department: string;
}

interface Payment {
  user_id: string;
  amount: number;
  status: string;
  created_at: string;
}

export default function FundManagementDialog({
  fundId,
  fundName,
  fundAmount,
  open,
  onOpenChange,
}: FundManagementDialogProps) {
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const { isAdmin, isSuperAdmin } = useAuth();

  // Fetch all members
  const { data: members = [], isLoading: membersLoading, isError: membersError, refetch: refetchMembers } = useQuery({
    queryKey: ['members'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order('name');
      
      if (error) throw error;
      return data as Member[];
    },
    enabled: open,
  });

  // Fetch all completed payments for this fund
  const { data: payments = [], isLoading: paymentsLoading, isError: paymentsError, refetch: refetchPayments } = useQuery({
    queryKey: ['fund-payments', fundId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fund_payments')
        .select('user_id, amount, status, created_at')
        .eq('fund_id', fundId)
        .eq('status', 'completed')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Payment[];
    },
    enabled: open,
  });

  // Get user IDs who have paid
  const paidUserIds = new Set(payments.map(p => p.user_id));

  // Map payments to members by email
  const { data: profiles = [], isLoading: profilesLoading, isError: profilesError, refetch: refetchProfiles } = useQuery({
    queryKey: ['profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email');
      
      if (error) throw error;
      return data;
    },
    enabled: open && members.length > 0,
  });

  // Create email to user_id mapping
  const emailToUserId = new Map(profiles.map(p => [p.email, p.id]));

  const membersWithPaymentStatus = members.map(member => {
    const userId = member.email ? emailToUserId.get(member.email) : null;
    const hasPaid = userId ? paidUserIds.has(userId) : false;
    const payment = userId ? payments.find(p => p.user_id === userId) : null;
    
    return {
      ...member,
      hasPaid,
      payment,
    };
  });

  const paidMembers = membersWithPaymentStatus.filter(m => m.hasPaid);
  const unpaidMembers = membersWithPaymentStatus.filter(m => !m.hasPaid);

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  // Mutation to manually toggle payment status
  const togglePaymentMutation = useMutation({
    mutationFn: async ({ memberId, memberEmail, shouldMarkAsPaid }: { memberId: string; memberEmail: string | null; shouldMarkAsPaid: boolean }) => {
      if (!memberEmail) {
        throw new Error("Thành viên chưa có email liên kết");
      }

      // Get user_id from email
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', memberEmail)
        .single();

      if (profileError || !profile) {
        throw new Error("Không tìm thấy tài khoản người dùng với email này");
      }

      const userId = profile.id;

      if (shouldMarkAsPaid) {
        // Create a completed payment record
        const { error } = await supabase
          .from('fund_payments')
          .insert({
            fund_id: fundId,
            user_id: userId,
            amount: fundAmount,
            status: 'completed',
            transaction_code: `MANUAL-${Date.now()}`,
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          });

        if (error) throw error;
      } else {
        // Delete the completed payment record
        const { error } = await supabase
          .from('fund_payments')
          .delete()
          .eq('fund_id', fundId)
          .eq('user_id', userId)
          .eq('status', 'completed');

        if (error) throw error;
      }
    },
    onSuccess: (_, variables) => {
      toast.success(variables.shouldMarkAsPaid ? "Đã xác nhận thanh toán thành công" : "Đã hủy xác nhận thanh toán");
      queryClient.invalidateQueries({ queryKey: ['fund-payments', fundId] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Có lỗi xảy ra khi cập nhật trạng thái thanh toán");
    },
  });

  const handleTogglePayment = (member: MemberWithPayment) => {
    togglePaymentMutation.mutate({
      memberId: member.id,
      memberEmail: member.email,
      shouldMarkAsPaid: !member.hasPaid,
    });
  };

  const loading = membersLoading || paymentsLoading || (members.length > 0 && profilesLoading);
  const failed = membersError || paymentsError || profilesError;
  const filteredMembers = (activeTab === "paid" ? paidMembers : activeTab === "unpaid" ? unpaidMembers : membersWithPaymentStatus)
    .filter(member => `${member.name} ${member.mssv} ${member.department}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90dvh] max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:h-[85dvh]">
        <div className="shrink-0 border-b border-border p-4 sm:p-6">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="break-words text-lg leading-snug">{fundName}</DialogTitle>
            <DialogDescription>Quản lý nộp quỹ · {fundAmount.toLocaleString('vi-VN')} ₫ / thành viên</DialogDescription>
          </DialogHeader>
          <dl className="mt-4 grid grid-cols-3 divide-x divide-border text-center">
            <div><dt className="text-xs text-muted-foreground">Thành viên</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{loading ? "—" : members.length}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Đã nộp</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-success">{loading ? "—" : paidMembers.length}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Chưa nộp</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-warning">{loading ? "—" : unpaidMembers.length}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
            <span className="text-muted-foreground">Tổng tiền đã thu</span>
            <span className="font-semibold tabular-nums text-foreground">{loading ? "—" : `${totalPaid.toLocaleString('vi-VN')} ₫`}</span>
          </div>
        </div>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 space-y-3 px-4 py-3 sm:px-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Tìm thành viên" placeholder="Tìm tên, MSSV hoặc ban" value={search} onChange={event => setSearch(event.target.value)} className="pl-9" />
            </div>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="all" className="px-1 text-xs sm:text-sm">Tất cả</TabsTrigger>
              <TabsTrigger value="paid" className="px-1 text-xs sm:text-sm">Đã nộp</TabsTrigger>
              <TabsTrigger value="unpaid" className="px-1 text-xs sm:text-sm">Chưa nộp</TabsTrigger>
            </TabsList>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-4 sm:px-6">
            <TabsContent value={activeTab} className="mt-0">
              {loading ? <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Đang tải thành viên...</div>
                : failed ? <div className="space-y-3 py-12 text-center"><p className="text-sm text-muted-foreground">Không tải được tình trạng nộp quỹ.</p><Button variant="outline" onClick={() => { refetchMembers(); refetchPayments(); refetchProfiles(); }}>Thử lại</Button></div>
                : filteredMembers.length === 0 ? <p className="py-12 text-center text-sm text-muted-foreground">{search ? "Không tìm thấy thành viên phù hợp." : "Không có thành viên trong danh sách này."}</p>
                : filteredMembers.map(member => <MemberRow key={member.id} member={member} fundAmount={fundAmount} canEdit={isAdmin || isSuperAdmin} onTogglePayment={handleTogglePayment} isLoading={togglePaymentMutation.isPending} />)}
            </TabsContent>
          </div>
          <div className="shrink-0 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-6">{loading ? "Đang tải..." : `${filteredMembers.length} thành viên`}</div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

type MemberWithPayment = Member & { hasPaid: boolean; payment: Payment | null | undefined };

function MemberRow({ member, fundAmount, canEdit, onTogglePayment, isLoading }: {
  member: MemberWithPayment;
  fundAmount: number;
  canEdit: boolean;
  onTogglePayment: (member: MemberWithPayment) => void;
  isLoading: boolean;
}) {
  return (
    <div className="space-y-3 border-b border-border py-4 last:border-b-0 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold text-foreground">{member.name}</p>
        <p className="mt-1 break-words text-xs text-muted-foreground">{member.mssv} · {member.department}</p>
        {member.payment && <p className="mt-1 text-xs text-muted-foreground">Ngày nộp: {new Date(member.payment.created_at).toLocaleDateString('vi-VN')}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <div>
          <Badge variant="outline" className={member.hasPaid ? "border-success/20 bg-success-muted text-success" : "border-warning/20 bg-warning-muted text-warning"}>
            {member.hasPaid && <Check className="mr-1 h-3 w-3" />}{member.hasPaid ? "Đã nộp" : "Chưa nộp"}
          </Badge>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">{Number(member.hasPaid ? member.payment?.amount : fundAmount).toLocaleString('vi-VN')} ₫</p>
        </div>
        {canEdit && member.email && <Button variant={member.hasPaid ? "outline" : "default"} size="sm" onClick={() => onTogglePayment(member)} disabled={isLoading} className="min-h-10 min-w-[120px]">
          {member.hasPaid ? <X /> : <Check />}{member.hasPaid ? "Hủy xác nhận" : "Xác nhận"}
        </Button>}
      </div>
    </div>
  );
}
