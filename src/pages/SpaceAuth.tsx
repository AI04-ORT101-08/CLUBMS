import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, Eye, EyeOff, Mail, KeyRound, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

type AuthMode = "login" | "signup" | "signup-otp" | "forgot" | "forgot-otp" | "reset-password";

const SpaceAuth = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");

  // Form fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const isDark = (localStorage.getItem("space-theme") || "light") === "dark";

  const resetForm = () => {
    setPassword("");
    setConfirmPassword("");
    setFullName("");
    setOtpCode("");
    setNewPassword("");
    setShowPassword(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const { error } = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/space",
      });
      if (error) throw error;
    } catch (err: any) {
      toast({ title: "Đăng nhập Google thất bại", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast({ title: "Đăng nhập thành công!" });
      navigate("/space");
    } catch (err: any) {
      toast({ title: "Đăng nhập thất bại", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({ title: "Mật khẩu không khớp", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Mật khẩu phải có ít nhất 6 ký tự", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (error) throw error;
      toast({ title: "Đã gửi mã OTP đến email của bạn", description: "Vui lòng kiểm tra hộp thư" });
      setMode("signup-otp");
    } catch (err: any) {
      toast({ title: "Đăng ký thất bại", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    if (otpCode.length !== 6) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "signup",
      });
      if (error) throw error;

      // Assign external role
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("user_roles").insert({ user_id: user.id, role: "external" as any });
      }

      toast({ title: "Xác minh thành công!", description: "Chào mừng bạn đến MiraiSpace" });
      navigate("/space");
    } catch (err: any) {
      toast({ title: "Mã OTP không hợp lệ", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw error;
      toast({ title: "Đã gửi mã OTP đến email", description: "Vui lòng kiểm tra hộp thư" });
      setMode("forgot-otp");
    } catch (err: any) {
      toast({ title: "Gửi mã thất bại", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotOtp = async () => {
    if (otpCode.length !== 6) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "recovery",
      });
      if (error) throw error;
      toast({ title: "Xác minh thành công!", description: "Hãy đặt mật khẩu mới" });
      setMode("reset-password");
    } catch (err: any) {
      toast({ title: "Mã OTP không hợp lệ", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast({ title: "Mật khẩu phải có ít nhất 6 ký tự", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast({ title: "Đặt lại mật khẩu thành công!" });
      await supabase.auth.signOut();
      setMode("login");
      resetForm();
    } catch (err: any) {
      toast({ title: "Đặt lại mật khẩu thất bại", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = isDark
    ? "bg-gray-800 border-gray-700 text-white"
    : "bg-white border-pink-200 focus:border-pink-400 text-gray-900";
  const labelClass = isDark ? "text-gray-300" : "text-gray-700";
  const linkClass = isDark ? "text-pink-400 hover:text-pink-300" : "text-pink-500 hover:text-pink-600";
  const btnClass = `w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`;
  const subtextClass = isDark ? "text-gray-400" : "text-gray-500";

  const renderOtpInput = (onComplete: () => void) => (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <Mail className={`h-12 w-12 mx-auto ${isDark ? "text-pink-400" : "text-pink-500"}`} />
        <p className={`text-sm ${subtextClass}`}>
          Mã OTP đã được gửi đến <span className="font-medium">{email}</span>
        </p>
      </div>
      <div className="flex justify-center">
        <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode}>
          <InputOTPGroup>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} className={isDark ? "border-gray-700 text-white" : "border-pink-200"} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <Button onClick={onComplete} disabled={loading || otpCode.length !== 6} className={btnClass}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Xác nhận"}
      </Button>
      <button type="button" onClick={() => { setMode("login"); resetForm(); }} className={`text-sm ${linkClass} w-full text-center`}>
        Quay lại đăng nhập
      </button>
    </div>
  );

  const renderContent = () => {
    switch (mode) {
      case "login":
        return (
          <form onSubmit={handleLogin} className="space-y-4">
            <p className={`text-sm text-center mb-4 ${subtextClass}`}>
              Đăng nhập vào MiraiSpace
            </p>
            <div className="space-y-2">
              <Label className={labelClass}>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="email@example.com" className={inputClass} />
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Mật khẩu</Label>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••" className={`pr-10 ${inputClass}`} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className={btnClass}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Đăng nhập"}
            </Button>
            <div className="flex justify-between text-sm">
              <button type="button" onClick={() => { setMode("forgot"); resetForm(); }} className={linkClass}>
                Quên mật khẩu?
              </button>
              <button type="button" onClick={() => { setMode("signup"); resetForm(); }} className={linkClass}>
                Tạo tài khoản
              </button>
            </div>
          </form>
        );

      case "signup":
        return (
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="text-center mb-2">
              <UserPlus className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <p className={`text-sm ${subtextClass}`}>Tạo tài khoản MiraiSpace</p>
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Họ và tên</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Nguyễn Văn A" className={inputClass} />
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="email@example.com" className={inputClass} />
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Mật khẩu</Label>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Ít nhất 6 ký tự" className={`pr-10 ${inputClass}`} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Xác nhận mật khẩu</Label>
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="Nhập lại mật khẩu" className={inputClass} />
            </div>
            <Button type="submit" disabled={loading} className={btnClass}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Gửi mã xác nhận"}
            </Button>
            <button type="button" onClick={() => { setMode("login"); resetForm(); }} className={`text-sm ${linkClass} w-full text-center`}>
              Đã có tài khoản? Đăng nhập
            </button>
          </form>
        );

      case "signup-otp":
        return renderOtpInput(handleVerifySignupOtp);

      case "forgot":
        return (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="text-center mb-2">
              <KeyRound className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <p className={`text-sm ${subtextClass}`}>Nhập email để nhận mã đặt lại mật khẩu</p>
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="email@example.com" className={inputClass} />
            </div>
            <Button type="submit" disabled={loading} className={btnClass}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Gửi mã OTP"}
            </Button>
            <button type="button" onClick={() => { setMode("login"); resetForm(); }} className={`text-sm ${linkClass} w-full text-center`}>
              Quay lại đăng nhập
            </button>
          </form>
        );

      case "forgot-otp":
        return renderOtpInput(handleVerifyForgotOtp);

      case "reset-password":
        return (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="text-center mb-2">
              <KeyRound className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <p className={`text-sm ${subtextClass}`}>Đặt mật khẩu mới cho tài khoản</p>
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Mật khẩu mới</Label>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required placeholder="Ít nhất 6 ký tự" className={`pr-10 ${inputClass}`} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className={btnClass}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Đặt lại mật khẩu"}
            </Button>
          </form>
        );
    }
  };

  return (
    <div className={`fixed inset-0 flex flex-col overflow-hidden transition-colors duration-300 ${isDark ? "bg-gray-950 text-gray-100" : "bg-gradient-to-b from-pink-50 via-white to-pink-50/30 text-gray-900"}`}>
      <div className={`sticky top-0 z-50 backdrop-blur-md border-b shrink-0 transition-colors duration-300 ${isDark ? "bg-gray-950/80 border-gray-800" : "bg-white/70 border-pink-100"}`}>
        <div className="max-w-md mx-auto flex items-center gap-3 px-4 py-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className={isDark ? "text-gray-300 hover:bg-gray-800" : "text-gray-600 hover:bg-pink-50"}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className={`text-xl font-bold bg-gradient-to-r bg-clip-text text-transparent ${isDark ? "from-pink-400 to-rose-400" : "from-pink-500 to-rose-500"}`}>
            MiraiSpace
          </h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto flex items-start justify-center px-4 py-8 pb-20">
        <div className={`w-full max-w-md rounded-2xl p-6 transition-colors duration-300 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-lg"}`}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default SpaceAuth;
