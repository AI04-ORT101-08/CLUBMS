import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Eye, EyeOff, Mail, KeyRound, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

import { FancySpinner } from "@/components/FancySpinner";
type AuthMode = "login" | "signup" | "signup-otp" | "signup-confirm" | "forgot" | "forgot-otp" | "forgot-confirm" | "reset-password";

const SpaceAuth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");

  // Auto-detect recovery mode from URL (when user clicks reset link in email)
  useEffect(() => {
    if (searchParams.get("mode") === "reset") {
      // Check if we have a recovery session
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setMode("reset-password");
        }
      });
    }
  }, [searchParams]);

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
      
      // Check if user has a role, if not assign external role
      const { data: { user: loggedUser } } = await supabase.auth.getUser();
      if (loggedUser) {
        const { data: existingRole } = await supabase.from("user_roles").select("role").eq("user_id", loggedUser.id).maybeSingle();
        if (!existingRole) {
          await supabase.from("user_roles").insert({ user_id: loggedUser.id, role: "external" as any });
          
          // Check if early registration event is active and grant voucher
          try {
            const { data: eventSettings } = await supabase.from("system_settings").select("value").eq("key", "space_events").single();
            if (eventSettings) {
              const events = (eventSettings.value as any)?.events || [];
              const earlyEvent = events.find((e: any) => e.id === "dang-ky-nhanh-tay" && e.is_active);
              if (earlyEvent) {
                const { data: existingVoucher } = await supabase.from("space_vouchers" as any)
                  .select("id").eq("user_id", loggedUser.id).eq("event_id", "dang-ky-nhanh-tay").maybeSingle();
                if (!existingVoucher) {
                  const voucherCode = `EARLY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
                  await supabase.from("space_vouchers" as any).insert({
                    user_id: loggedUser.id,
                    code: voucherCode,
                    discount_amount: 10000,
                    event_id: "dang-ky-nhanh-tay",
                    expires_at: "2026-03-18T00:00:00+07:00",
                  });
                  toast({ title: "🎉 Bạn nhận được voucher giảm 10k!", description: "Voucher sẽ được áp dụng khi mua vé trong MiraiSpace" });
                }
              }
            }
          } catch { /* silently fail voucher grant */ }
        }
      }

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
          emailRedirectTo: window.location.origin + "/space",
        },
      });
      if (error) throw error;
      setMode("signup-confirm");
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
        
        // Check if early registration event is active and grant voucher
        try {
          const { data: eventSettings } = await supabase.from("system_settings").select("value").eq("key", "space_events").single();
          if (eventSettings) {
            const events = (eventSettings.value as any)?.events || [];
            const earlyEvent = events.find((e: any) => e.id === "dang-ky-nhanh-tay" && e.is_active);
            if (earlyEvent) {
              const { data: existingVoucher } = await supabase.from("space_vouchers" as any)
                .select("id").eq("user_id", user.id).eq("event_id", "dang-ky-nhanh-tay").maybeSingle();
              if (!existingVoucher) {
                const voucherCode = `EARLY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
                await supabase.from("space_vouchers" as any).insert({
                  user_id: user.id,
                  code: voucherCode,
                  discount_amount: 10000,
                  event_id: "dang-ky-nhanh-tay",
                  expires_at: "2026-03-18T00:00:00+07:00",
                });
                toast({ title: "🎉 Bạn nhận được voucher giảm 10k!", description: "Voucher sẽ được áp dụng khi mua vé trong MiraiSpace" });
              }
            }
          }
        } catch { /* silently fail voucher grant */ }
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
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/space/auth?mode=reset",
      });
      if (error) throw error;
      setMode("forgot-confirm" as AuthMode);
    } catch (err: any) {
      toast({ title: "Gửi email thất bại", description: err.message, variant: "destructive" });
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
    ? "bg-gray-800 border-gray-700 text-white placeholder:text-gray-500"
    : "bg-white border-pink-200 focus:border-pink-400 text-gray-900 placeholder:text-gray-400";
  const labelClass = isDark ? "text-gray-300" : "text-gray-900 font-medium";
  const linkClass = isDark ? "text-pink-400 hover:text-pink-300" : "text-pink-600 hover:text-pink-700";
  const btnClass = `w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`;
  const subtextClass = isDark ? "text-gray-400" : "text-gray-600";
  const headingClass = isDark ? "text-gray-100" : "text-gray-900";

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
        {loading ? <FancySpinner className="h-4 w-4" /> : "Xác nhận"}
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
              {loading ? <FancySpinner className="h-4 w-4" /> : "Đăng nhập"}
            </Button>
            <div className={`flex items-center gap-3 ${subtextClass}`}>
              <div className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-pink-200"}`} />
              <span className="text-xs">hoặc</span>
              <div className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-pink-200"}`} />
            </div>
            <Button type="button" variant="outline" disabled={loading} onClick={handleGoogleSignIn} className={`w-full ${isDark ? "bg-gray-800 border-gray-700 text-white hover:bg-gray-700" : "bg-white border-pink-200 text-gray-700 hover:bg-pink-50"}`}>
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Tiếp tục với Google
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
              {loading ? <FancySpinner className="h-4 w-4" /> : "Đăng ký"}
            </Button>
            <div className={`flex items-center gap-3 ${subtextClass}`}>
              <div className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-pink-200"}`} />
              <span className="text-xs">hoặc</span>
              <div className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-pink-200"}`} />
            </div>
            <Button type="button" variant="outline" disabled={loading} onClick={handleGoogleSignIn} className={`w-full ${isDark ? "bg-gray-800 border-gray-700 text-white hover:bg-gray-700" : "bg-white border-pink-200 text-gray-700 hover:bg-pink-50"}`}>
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Đăng ký với Google
            </Button>
            <button type="button" onClick={() => { setMode("login"); resetForm(); }} className={`text-sm ${linkClass} w-full text-center`}>
              Đã có tài khoản? Đăng nhập
            </button>
          </form>
        );

      case "signup-otp":
        return renderOtpInput(handleVerifySignupOtp);

      case "signup-confirm":
        return (
          <div className="space-y-6">
            <div className="text-center space-y-3">
              <Mail className={`h-12 w-12 mx-auto ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <h3 className={`text-lg font-semibold ${headingClass}`}>Xác nhận email</h3>
              <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                Chúng tôi đã gửi một email xác nhận đến <span className="font-medium">{email}</span>
              </p>
              <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                Vui lòng nhấp vào liên kết trong email để hoàn tất đăng ký, sau đó quay lại đăng nhập.
              </p>
            </div>
            <Button onClick={() => { setMode("login"); resetForm(); }} className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
              Quay lại đăng nhập
            </Button>
          </div>
        );

      case "forgot":
        return (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="text-center mb-2">
              <KeyRound className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <p className={`text-sm ${subtextClass}`}>Nhập email để nhận liên kết đặt lại mật khẩu</p>
            </div>
            <div className="space-y-2">
              <Label className={labelClass}>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="email@example.com" className={inputClass} />
            </div>
            <Button type="submit" disabled={loading} className={btnClass}>
              {loading ? <FancySpinner className="h-4 w-4" /> : "Gửi liên kết"}
            </Button>
            <button type="button" onClick={() => { setMode("login"); resetForm(); }} className={`text-sm ${linkClass} w-full text-center`}>
              Quay lại đăng nhập
            </button>
          </form>
        );

      case "forgot-otp":
        return renderOtpInput(handleVerifyForgotOtp);

      case "forgot-confirm":
        return (
          <div className="space-y-6">
            <div className="text-center space-y-3">
              <Mail className={`h-12 w-12 mx-auto ${isDark ? "text-pink-400" : "text-pink-500"}`} />
              <h3 className={`text-lg font-semibold ${headingClass}`}>Kiểm tra email</h3>
              <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                Chúng tôi đã gửi một liên kết đặt lại mật khẩu đến <span className="font-medium">{email}</span>
              </p>
              <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                Vui lòng nhấp vào liên kết trong email để đặt lại mật khẩu.
              </p>
            </div>
            <Button onClick={() => { setMode("login"); resetForm(); }} className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
              Quay lại đăng nhập
            </Button>
          </div>
        );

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
              {loading ? <FancySpinner className="h-4 w-4" /> : "Đặt lại mật khẩu"}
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
