import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreditCard, QrCode } from "lucide-react";
import miraiLogo from "@/assets/mirai-logo.jpg";

const Payment = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            <img src={miraiLogo} alt="Mirai JC" className="h-16 w-16 sm:h-24 sm:w-24 mx-auto mb-4 rounded-full object-cover shadow-[var(--shadow-medium)]" />
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              Thanh toán MiraiPay
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">Hệ thống thanh toán an toàn và nhanh chóng</p>
          </div>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                Thông tin thanh toán
              </CardTitle>
              <CardDescription>
                Nhập thông tin để thực hiện thanh toán qua SePay
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Số tiền (VNĐ)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="0"
                  className="text-lg"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Nội dung thanh toán</Label>
                <Input
                  id="description"
                  placeholder="Ví dụ: Thanh toán hội phí"
                />
              </div>

              <div className="pt-4 space-y-3">
                <Button className="w-full bg-gradient-to-r from-primary to-primary-light hover:opacity-90 transition-opacity" size="lg">
                  <QrCode className="mr-2 h-5 w-5" />
                  Tạo mã thanh toán
                </Button>
                <p className="text-xs text-center text-muted-foreground">
                  Chức năng thanh toán SePay sẽ được tích hợp sau
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 p-4 bg-secondary rounded-lg border border-primary/10">
            <p className="text-sm text-center text-muted-foreground">
              🔒 Thanh toán được bảo mật bởi SePay
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Payment;
