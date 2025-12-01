import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Ticket, Mail, User } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface PaymentSuccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userName: string;
  userEmail: string;
  quantity: number;
  totalAmount: number;
  transactionCode: string;
}

export function PaymentSuccessDialog({
  open,
  onOpenChange,
  userName,
  userEmail,
  quantity,
  totalAmount,
  transactionCode,
}: PaymentSuccessDialogProps) {
  const navigate = useNavigate();

  const handleViewTickets = () => {
    onOpenChange(false);
    navigate("/tickets");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse"></div>
              <div className="relative bg-gradient-to-br from-primary to-primary-light p-4 rounded-full">
                <CheckCircle2 className="h-12 w-12 text-white" />
              </div>
            </div>
          </div>
          <DialogTitle className="text-center text-2xl">Thanh toán thành công!</DialogTitle>
          <DialogDescription className="text-center text-base">
            Vé của bạn đã được tạo và gửi đến email
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Thông tin người mua */}
          <div className="space-y-3 p-4 bg-secondary/50 rounded-lg">
            <h3 className="font-semibold text-sm text-muted-foreground mb-3">Thông tin người mua</h3>
            
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-primary mt-0.5" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Họ tên</p>
                <p className="font-medium">{userName}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-primary mt-0.5" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-medium break-all">{userEmail}</p>
              </div>
            </div>
          </div>

          {/* Thông tin vé */}
          <div className="space-y-3 p-4 bg-gradient-to-br from-primary/10 to-primary-light/10 rounded-lg border border-primary/20">
            <h3 className="font-semibold text-sm text-muted-foreground mb-3 flex items-center gap-2">
              <Ticket className="h-4 w-4" />
              Thông tin vé
            </h3>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Số lượng vé</span>
              <span className="font-bold text-lg text-primary">x{quantity}</span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-primary/20">
              <span className="text-sm text-muted-foreground">Tổng thanh toán</span>
              <span className="font-bold text-xl bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
                {totalAmount.toLocaleString("vi-VN")}đ
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Mã giao dịch</span>
              <span className="font-mono text-xs bg-background px-2 py-1 rounded">
                {transactionCode.slice(0, 12)}...
              </span>
            </div>
          </div>

          {/* Thông báo email */}
          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-3 rounded-lg">
            <p className="text-sm text-blue-900 dark:text-blue-100 flex items-start gap-2">
              <Mail className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>
                Email xác nhận kèm QR code đã được gửi đến <strong>{userEmail}</strong>
              </span>
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-2 pt-2">
            <Button 
              onClick={handleViewTickets}
              className="w-full bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity"
              size="lg"
            >
              <Ticket className="h-5 w-5 mr-2" />
              Xem vé của tôi
            </Button>
            <Button 
              onClick={() => onOpenChange(false)}
              variant="outline"
              className="w-full"
            >
              Đóng
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
