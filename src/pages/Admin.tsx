import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Wallet, Activity } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Admin = () => {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">Quản lý hệ thống thanh toán MiraiPay</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card 
            className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
            onClick={() => navigate("/members")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản lý thành viên</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Xem danh sách</div>
              <p className="text-xs text-muted-foreground">Nhấn để quản lý</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Giao dịch hôm nay</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">0</div>
              <p className="text-xs text-muted-foreground">Đang chờ dữ liệu</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Doanh thu</CardTitle>
              <Wallet className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">0 VNĐ</div>
              <p className="text-xs text-muted-foreground">Đang chờ dữ liệu</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Trạng thái</CardTitle>
              <Activity className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">Online</div>
              <p className="text-xs text-muted-foreground">Hệ thống hoạt động bình thường</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle>Chào mừng đến Admin Dashboard</CardTitle>
            <CardDescription>
              Đây là nơi quản lý toàn bộ hệ thống thanh toán MiraiPay
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Các chức năng chi tiết sẽ được thêm vào sau. Hiện tại bạn có thể điều hướng giữa các trang
              thông qua menu phía trên.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Admin;
