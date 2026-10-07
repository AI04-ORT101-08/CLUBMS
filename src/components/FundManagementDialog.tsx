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
import { Check, X, User, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  const queryClient = useQueryClient();
  const { isAdmin, isSuperAdmin } = useAuth();

  // Fetch all members
  const { data: members = [] } = useQuery({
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
  const { data: payments = [] } = useQuery({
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
  const { data: profiles = [] } = useQuery({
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

  const handleTogglePayment = (member: any) => {
    togglePaymentMutation.mutate({
      memberId: member.id,
      memberEmail: member.email,
      shouldMarkAsPaid: !member.hasPaid,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dark flex max-w-2xl max-h-[90dvh] flex-col overflow-hidden !bg-popover text-popover-foreground border-border/10">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Quản lý quỹ: {fundName}
          </DialogTitle>
          <DialogDescription>
            Theo dõi tình trạng nộp quỹ của các thành viên
          </DialogDescription>
        </DialogHeader>

        <div className="grid shrink-0 grid-cols-3 gap-2 sm:gap-4">
          <div className="bg-primary/10 p-4 rounded-lg border border-primary/20">
            <p className="text-sm text-muted-foreground mb-1">Tổng thành viên</p>
            <p className="text-2xl font-bold text-foreground">{members.length}</p>
          </div>
          <div className="bg-green-500/10 p-4 rounded-lg border border-green-500/20">
            <p className="text-sm text-muted-foreground mb-1">Đã nộp</p>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">{paidMembers.length}</p>
          </div>
          <div className="bg-orange-500/10 p-4 rounded-lg border border-orange-500/20">
            <p className="text-sm text-muted-foreground mb-1">Chưa nộp</p>
            <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{unpaidMembers.length}</p>
          </div>
        </div>

        <div className="shrink-0 bg-primary/5 p-3 rounded-lg border border-primary/10">
          <p className="text-sm text-muted-foreground">Tổng tiền đã thu</p>
          <p className="text-xl font-bold text-primary">{totalPaid.toLocaleString('vi-VN')}đ</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="grid w-full shrink-0 grid-cols-3">
            <TabsTrigger value="all">
              Tất cả ({members.length})
            </TabsTrigger>
            <TabsTrigger value="paid">
              Đã nộp ({paidMembers.length})
            </TabsTrigger>
            <TabsTrigger value="unpaid">
              Chưa nộp ({unpaidMembers.length})
            </TabsTrigger>
          </TabsList>

          <div className="min-h-0 max-h-[50dvh] flex-1 mt-4 pr-2 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
            <TabsContent value="all" className="space-y-2 mt-0">
              {membersWithPaymentStatus.map(member => (
                <MemberCard 
                  key={member.id} 
                  member={member} 
                  fundAmount={fundAmount} 
                  canEdit={isAdmin || isSuperAdmin}
                  onTogglePayment={handleTogglePayment}
                  isLoading={togglePaymentMutation.isPending}
                />
              ))}
            </TabsContent>

            <TabsContent value="paid" className="space-y-2 mt-0">
              {paidMembers.map(member => (
                <MemberCard 
                  key={member.id} 
                  member={member} 
                  fundAmount={fundAmount} 
                  canEdit={isAdmin || isSuperAdmin}
                  onTogglePayment={handleTogglePayment}
                  isLoading={togglePaymentMutation.isPending}
                />
              ))}
            </TabsContent>

            <TabsContent value="unpaid" className="space-y-2 mt-0">
              {unpaidMembers.map(member => (
                <MemberCard 
                  key={member.id} 
                  member={member} 
                  fundAmount={fundAmount} 
                  canEdit={isAdmin || isSuperAdmin}
                  onTogglePayment={handleTogglePayment}
                  isLoading={togglePaymentMutation.isPending}
                />
              ))}
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function MemberCard({ 
  member, 
  fundAmount, 
  canEdit, 
  onTogglePayment, 
  isLoading 
}: { 
  member: any; 
  fundAmount: number; 
  canEdit: boolean;
  onTogglePayment: (member: any) => void;
  isLoading: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 p-3 border border-border/10 rounded-lg !bg-muted text-foreground hover:!bg-accent/80 transition-colors sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground break-words">{member.name}</p>
          {member.hasPaid ? (
            <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
              <Check className="h-3 w-3 mr-1" />
              Đã nộp
            </Badge>
          ) : (
            <Badge variant="secondary" className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20">
              <X className="h-3 w-3 mr-1" />
              Chưa nộp
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-muted-foreground">
          <span>MSSV: {member.mssv}</span>
          <span>•</span>
          <span>{member.department}</span>
        </div>
        {member.payment && (
          <p className="text-xs text-muted-foreground mt-1">
            Nộp ngày: {new Date(member.payment.created_at).toLocaleDateString('vi-VN')}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
        <div className="text-right">
          {member.hasPaid ? (
            <p className="text-sm font-semibold text-green-600 dark:text-green-400">
              {Number(member.payment?.amount).toLocaleString('vi-VN')}đ
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {fundAmount.toLocaleString('vi-VN')}đ
            </p>
          )}
        </div>
        {canEdit && member.email && (
          <Button
            variant={member.hasPaid ? "outline" : "default"}
            size="sm"
            onClick={() => onTogglePayment(member)}
            disabled={isLoading}
            className="min-w-[100px]"
          >
            <Edit className="h-3 w-3 mr-1" />
            {member.hasPaid ? "Hủy xác nhận" : "Xác nhận"}
          </Button>
        )}
      </div>
    </div>
  );
}
