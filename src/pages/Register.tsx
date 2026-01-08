import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, UserPlus } from "lucide-react";
import miraiLogo from "@/assets/mirai-logo.jpg";

const departments = [
  { value: "event", label: "Event" },
  { value: "marketing", label: "Marketing" },
  { value: "hr", label: "HR" },
  { value: "design", label: "Design" },
  { value: "sponsorship", label: "Sponsorship" },
  { value: "academic", label: "Academic" },
];

const Register = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    mssv: "",
    email: "",
    phone: "",
    department: "",
    password: "",
    confirmPassword: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.fullName || !formData.mssv || !formData.email || !formData.department || !formData.password) {
      toast.error("Vui lòng điền đầy đủ thông tin bắt buộc");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    if (formData.password.length < 6) {
      toast.error("Mật khẩu phải có ít nhất 6 ký tự");
      return;
    }

    setLoading(true);

    try {
      // Check if email already exists
      const { data: existingEmail } = await supabase
        .from("registration_requests")
        .select("id")
        .eq("email", formData.email.toLowerCase())
        .eq("status", "pending")
        .maybeSingle();

      if (existingEmail) {
        toast.error("Email này đã có yêu cầu đăng ký đang chờ xử lý");
        setLoading(false);
        return;
      }

      // Check if MSSV already exists
      const { data: existingMssv } = await supabase
        .from("registration_requests")
        .select("id")
        .eq("mssv", formData.mssv)
        .eq("status", "pending")
        .maybeSingle();

      if (existingMssv) {
        toast.error("MSSV này đã có yêu cầu đăng ký đang chờ xử lý");
        setLoading(false);
        return;
      }

      // Insert registration request
      const { error } = await supabase.from("registration_requests").insert({
        full_name: formData.fullName,
        mssv: formData.mssv,
        email: formData.email.toLowerCase(),
        phone: formData.phone || null,
        department: formData.department as any,
        password_hash: formData.password, // Will be used when creating the account
      });

      if (error) {
        console.error("Registration error:", error);
        if (error.code === "23505") {
          toast.error("Email hoặc MSSV đã tồn tại trong hệ thống");
        } else {
          toast.error("Có lỗi xảy ra. Vui lòng thử lại sau.");
        }
        return;
      }

      toast.success("Đã gửi yêu cầu đăng ký thành công! Vui lòng chờ admin phê duyệt.");
      navigate("/");
    } catch (error) {
      console.error("Registration error:", error);
      toast.error("Có lỗi xảy ra. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 rounded-full object-cover mx-auto shadow-[var(--shadow-large)] mb-4" />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Đăng ký tài khoản
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Điền thông tin để đăng ký làm thành viên CLB
          </p>
        </div>

        <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-primary" />
              Thông tin đăng ký
            </CardTitle>
            <CardDescription>
              Yêu cầu sẽ được admin xem xét và phê duyệt
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Họ và tên *</Label>
                <Input
                  id="fullName"
                  placeholder="Nguyễn Văn A"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mssv">MSSV *</Label>
                <Input
                  id="mssv"
                  placeholder="SE123456"
                  value={formData.mssv}
                  onChange={(e) => setFormData({ ...formData, mssv: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Số điện thoại</Label>
                <Input
                  id="phone"
                  placeholder="0123456789"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department">Ban *</Label>
                <Select
                  value={formData.department}
                  onValueChange={(value) => setFormData({ ...formData, department: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn ban" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.value} value={dept.value}>
                        {dept.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Mật khẩu *</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Ít nhất 6 ký tự"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Xác nhận mật khẩu *</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Nhập lại mật khẩu"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Đang gửi..." : "Gửi yêu cầu đăng ký"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Button
          variant="ghost"
          className="w-full mt-4"
          onClick={() => navigate("/")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Quay lại trang chủ
        </Button>
      </div>
    </div>
  );
};

export default Register;
