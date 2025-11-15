import { Card, CardContent } from "@/components/ui/card";
import { QrCode, CheckCircle2 } from "lucide-react";
import miraiLogo from "@/assets/mirai-logo.jpg";

const Kiosk = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary-light/10 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <img 
            src={miraiLogo} 
            alt="Mirai JC" 
            className="h-32 w-32 mx-auto mb-6 rounded-full object-cover shadow-[var(--shadow-medium)] border-4 border-primary/20" 
          />
          <h1 className="text-5xl font-bold mb-3 bg-gradient-to-r from-primary via-primary to-primary-light bg-clip-text text-transparent animate-pulse">
            MiraiPay Kiosk
          </h1>
          <p className="text-xl text-muted-foreground">Quét mã để thanh toán nhanh chóng</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border-primary/20 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-soft)] transition-shadow">
            <CardContent className="p-8 text-center">
              <div className="mb-6">
                <div className="inline-flex p-6 bg-gradient-to-br from-primary/10 to-primary-light/10 rounded-2xl">
                  <QrCode className="h-24 w-24 text-primary" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-2">Mã QR thanh toán</h2>
              <p className="text-muted-foreground mb-4">
                Quét mã QR để thực hiện thanh toán
              </p>
              <div className="p-6 bg-secondary rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Mã QR sẽ được hiển thị ở đây
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-[var(--shadow-medium)] hover:shadow-[var(--shadow-soft)] transition-shadow">
            <CardContent className="p-8">
              <div className="mb-6 text-center">
                <div className="inline-flex p-6 bg-gradient-to-br from-primary/10 to-primary-light/10 rounded-2xl">
                  <CheckCircle2 className="h-24 w-24 text-primary" />
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-4 text-center">Hướng dẫn sử dụng</h2>
              <ol className="space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    1
                  </span>
                  <span>Mở ứng dụng ngân hàng hoặc ví điện tử của bạn</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    2
                  </span>
                  <span>Chọn chức năng quét mã QR</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    3
                  </span>
                  <span>Quét mã QR hiển thị trên màn hình</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    4
                  </span>
                  <span>Xác nhận thanh toán trên ứng dụng của bạn</span>
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 text-center">
          <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-primary-light/5">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">
                💡 Chức năng Kiosk sẽ hiển thị mã QR thanh toán động được tích hợp với SePay
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Kiosk;
