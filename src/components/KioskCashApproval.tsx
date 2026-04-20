import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Banknote, CheckCircle2, X, RefreshCw, Clock } from "lucide-react";

interface Props {
  eventId: string;
}

interface CashRegistration {
  id: string;
  user_name: string;
  user_email: string;
  quantity: number;
  total_amount: number;
  transaction_code: string | null;
  created_at: string;
}

const KioskCashApproval = ({ eventId }: Props) => {
  const { toast } = useToast();
  const [items, setItems] = useState<CashRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchPending = async () => {
    const { data, error } = await supabase
      .from("event_registrations")
      .select("id, user_name, user_email, quantity, total_amount, transaction_code, created_at")
      .eq("event_id", eventId)
      .eq("payment_method", "kiosk_cash")
      .eq("payment_status", "pending")
      .order("created_at", { ascending: false });
    if (!error && data) setItems(data as CashRegistration[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchPending();
    const channel = supabase
      .channel(`kiosk-cash-${eventId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_registrations", filter: `event_id=eq.${eventId}` },
        () => fetchPending()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const handleConfirm = async (id: string) => {
    setProcessingId(id);
    const { error } = await supabase
      .from("event_registrations")
      .update({ payment_status: "completed" })
      .eq("id", id);
    if (error) {
      setProcessingId(null);
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }

    // Generate tickets, then send confirmation email
    const { error: ticketError } = await supabase.functions.invoke("generate-ticket", {
      body: { registrationId: id },
    });
    if (ticketError) {
      setProcessingId(null);
      toast({
        title: "Đã xác nhận nhưng tạo vé lỗi",
        description: ticketError.message,
        variant: "destructive",
      });
      return;
    }

    const { error: emailError } = await supabase.functions.invoke("send-ticket-email", {
      body: { registrationId: id },
    });
    setProcessingId(null);
    if (emailError) {
      toast({
        title: "Đã xác nhận, nhưng gửi email lỗi",
        description: emailError.message,
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Đã xác nhận", description: "Đã xác nhận thanh toán tiền mặt. Vé đã được gửi qua email." });
    fetchPending();
  };

  const handleCancel = async (id: string) => {
    if (!confirm("Hủy giao dịch này?")) return;
    setProcessingId(id);
    const { error } = await supabase
      .from("event_registrations")
      .update({ payment_status: "cancelled" })
      .eq("id", id);
    setProcessingId(null);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Đã hủy", description: "Giao dịch đã bị hủy." });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Banknote className="h-5 w-5" /> Yêu cầu thanh toán tiền mặt từ Kiosk
              {items.length > 0 && <Badge variant="destructive">{items.length}</Badge>}
            </CardTitle>
            <CardDescription>
              Khách thanh toán tiền mặt tại Kiosk. Nhận tiền xong, bấm <strong>Xác nhận</strong> để gửi vé.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={fetchPending}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">Đang tải...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">Chưa có yêu cầu nào đang chờ.</p>
        ) : (
          items.map((it) => (
            <div
              key={it.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold truncate">{it.user_name}</p>
                  <Badge variant="outline" className="font-mono text-xs">{it.transaction_code}</Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">{it.user_email}</p>
                <p className="text-sm mt-1">
                  <strong>{it.quantity}</strong> vé · <strong>{Number(it.total_amount).toLocaleString("vi-VN")} VNĐ</strong>
                </p>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1">
                  <Clock className="h-3 w-3" />
                  {new Date(it.created_at).toLocaleTimeString("vi-VN")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleConfirm(it.id)}
                  disabled={processingId === it.id}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" /> Xác nhận
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCancel(it.id)}
                  disabled={processingId === it.id}
                >
                  <X className="h-4 w-4 mr-1" /> Hủy
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export default KioskCashApproval;
