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
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";

const Register = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);

  const departments = [
    { value: "design", label: "Design" },
    { value: "nhân sự", label: T("reg.deptHR") },
    { value: "media", label: "Media" },
    { value: "content", label: "Content" },
    { value: "tài chính", label: T("reg.deptFinance") },
  ];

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
      toast.error(T("reg.fillRequired"));
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error(T("reg.passwordMismatch"));
      return;
    }

    if (formData.password.length < 6) {
      toast.error(T("reg.passwordMinLength"));
      return;
    }

    setLoading(true);

    try {
      const { data: existingEmail } = await supabase
        .from("registration_requests")
        .select("id")
        .eq("email", formData.email.toLowerCase())
        .eq("status", "pending")
        .maybeSingle();

      if (existingEmail) {
        toast.error(T("reg.emailPending"));
        setLoading(false);
        return;
      }

      const { data: existingMssv } = await supabase
        .from("registration_requests")
        .select("id")
        .eq("mssv", formData.mssv)
        .eq("status", "pending")
        .maybeSingle();

      if (existingMssv) {
        toast.error(T("reg.mssvPending"));
        setLoading(false);
        return;
      }

      const { error } = await supabase.from("registration_requests").insert({
        full_name: formData.fullName,
        mssv: formData.mssv,
        email: formData.email.toLowerCase(),
        phone: formData.phone || null,
        department: formData.department as any,
        password_hash: formData.password,
      });

      if (error) {
        console.error("Registration error:", error);
        if (error.code === "23505") {
          toast.error(T("reg.duplicateError"));
        } else {
          toast.error(T("reg.genericError"));
        }
        return;
      }

      toast.success(T("reg.success"));
      navigate("/");
    } catch (error) {
      console.error("Registration error:", error);
      toast.error(T("reg.genericError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 rounded-full object-cover mx-auto shadow-[var(--shadow-large)] mb-4" />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            {T("reg.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {T("reg.subtitle")}
          </p>
        </div>

        <Card className="border-primary/20 shadow-[var(--shadow-medium)]">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-primary" />
              {T("reg.formTitle")}
            </CardTitle>
            <CardDescription>
              {T("reg.formDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">{T("reg.fullName")} *</Label>
                <Input
                  id="fullName"
                  placeholder="Nguyễn Văn A"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mssv">{T("reg.mssv")} *</Label>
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
                <Label htmlFor="phone">{T("reg.phone")}</Label>
                <Input
                  id="phone"
                  placeholder="0123456789"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department">{T("reg.department")} *</Label>
                <Select
                  value={formData.department}
                  onValueChange={(value) => setFormData({ ...formData, department: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={T("reg.selectDept")} />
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
                <Label htmlFor="password">{T("auth.password")} *</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder={T("reg.minChars")}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{T("reg.confirmPassword")} *</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder={T("reg.confirmPlaceholder")}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? T("reg.submitting") : T("reg.submit")}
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
          {T("reg.backHome")}
        </Button>
      </div>
    </div>
  );
};

export default Register;
