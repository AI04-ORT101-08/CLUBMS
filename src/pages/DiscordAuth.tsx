import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Bot, CheckCircle, AlertCircle, Eye, EyeOff, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

import { FancySpinner } from "@/components/FancySpinner";
const DiscordAuth = () => {
  const [searchParams] = useSearchParams();
  const state = searchParams.get("state");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [expired, setExpired] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const { toast } = useToast();

  const isDark = (localStorage.getItem("space-theme") || "light") === "dark";

  // Check if the state is still valid on mount
  useEffect(() => {
    if (!state) {
      setChecking(false);
      return;
    }

    const checkState = async () => {
      try {
        const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
        const res = await fetch(
          `https://${projectId}.supabase.co/functions/v1/discord-bot-api`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            },
            body: JSON.stringify({
              action: "check-login-status",
              state,
            }),
          }
        );
        const data = await res.json();
        if (data.status === "expired") {
          setExpired(true);
        } else if (data.status === "completed") {
          setResult({ success: true, message: `Tài khoản đã được liên kết: ${data.username}` });
        }
      } catch {
        // If check fails, let the user try anyway
      } finally {
        setChecking(false);
      }
    };

    checkState();
  }, [state]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state) return;

    setLoading(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/discord-bot-api`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            action: "discord-login",
            state,
            email,
            password,
          }),
        }
      );
      const data = await res.json();

      if (data.success) {
        setResult({ success: true, message: data.message });
      } else {
        if (data.error === "Login link has expired" || data.error === "Invalid or expired state") {
          setExpired(true);
        } else {
          setResult({ success: false, message: data.error || "Đăng nhập thất bại" });
        }
      }
    } catch {
      toast({
        title: "Lỗi",
        description: "Không thể kết nối server",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cardBg = isDark
    ? "bg-gray-900/80 border-gray-800"
    : "bg-white/90 border-pink-100";
  const inputClass = isDark
    ? "bg-gray-800 border-gray-700 text-white placeholder:text-gray-500"
    : "bg-white border-pink-200 focus:border-pink-400 text-gray-900 placeholder:text-gray-400";
  const labelClass = isDark ? "text-gray-300" : "text-gray-900 font-medium";
  const subtextClass = isDark ? "text-gray-400" : "text-gray-600";
  const headingClass = isDark ? "text-gray-100" : "text-gray-900";
  const pageBg = isDark
    ? "bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950"
    : "bg-gradient-to-br from-pink-50 via-white to-pink-50";

  // Loading state while checking
  if (checking) {
    return (
      <div className={`fixed inset-0 flex items-center justify-center p-4 ${pageBg}`}>
        <div className={`w-full max-w-sm rounded-2xl border p-8 backdrop-blur-sm shadow-lg ${cardBg}`}>
          <div className="flex flex-col items-center gap-4">
            <FancySpinner className={`w-8 h-8 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
            <p className={`text-sm ${subtextClass}`}>Đang kiểm tra liên kết...</p>
          </div>
        </div>
      </div>
    );
  }

  // No state provided
  if (!state) {
    return (
      <div className={`fixed inset-0 flex items-center justify-center p-4 ${pageBg}`}>
        <div className={`w-full max-w-sm rounded-2xl border p-8 backdrop-blur-sm shadow-lg ${cardBg}`}>
          <div className="flex flex-col items-center gap-4">
            <div className={`p-3 rounded-2xl ${isDark ? "bg-red-500/20" : "bg-red-50"}`}>
              <AlertCircle className={`w-8 h-8 ${isDark ? "text-red-400" : "text-red-500"}`} />
            </div>
            <p className={`font-medium text-center ${headingClass}`}>
              Liên kết không hợp lệ
            </p>
            <p className={`text-sm text-center ${subtextClass}`}>
              Vui lòng dùng lệnh <code className={`px-1.5 py-0.5 rounded text-xs ${isDark ? "bg-gray-800 text-gray-300" : "bg-pink-100 text-pink-700"}`}>/login</code> trên Discord để lấy link mới.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Expired state
  if (expired) {
    return (
      <div className={`fixed inset-0 flex items-center justify-center p-4 ${pageBg}`}>
        <div className={`w-full max-w-sm rounded-2xl border p-8 backdrop-blur-sm shadow-lg ${cardBg}`}>
          <div className="flex flex-col items-center gap-4">
            <div className={`p-3 rounded-2xl ${isDark ? "bg-amber-500/20" : "bg-amber-50"}`}>
              <Clock className={`w-8 h-8 ${isDark ? "text-amber-400" : "text-amber-500"}`} />
            </div>
            <p className={`text-lg font-bold text-center ${headingClass}`}>
              Link đăng nhập đã hết hạn
            </p>
            <p className={`text-sm text-center ${subtextClass}`}>
              Link đăng nhập chỉ có hiệu lực trong 10 phút. Vui lòng dùng lệnh{" "}
              <code className={`px-1.5 py-0.5 rounded text-xs ${isDark ? "bg-gray-800 text-gray-300" : "bg-pink-100 text-pink-700"}`}>/login</code>{" "}
              trên Discord để lấy link mới.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Success state
  if (result?.success) {
    return (
      <div className={`fixed inset-0 flex items-center justify-center p-4 ${pageBg}`}>
        <div className={`w-full max-w-sm rounded-2xl border p-8 backdrop-blur-sm shadow-lg ${cardBg}`}>
          <div className="flex flex-col items-center gap-4">
            <div className={`p-3 rounded-full ${isDark ? "bg-green-500/20" : "bg-green-50"}`}>
              <CheckCircle className={`w-10 h-10 ${isDark ? "text-green-400" : "text-green-500"}`} />
            </div>
            <p className={`text-lg font-bold ${headingClass}`}>{result.message}</p>
            <p className={`text-sm text-center ${subtextClass}`}>
              Bot MyMirai sẽ gửi thông báo xác nhận trên Discord. Bạn có thể đóng trang này.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Login form
  return (
    <div className={`fixed inset-0 flex items-center justify-center p-4 ${pageBg}`}>
      <div className={`w-full max-w-sm rounded-2xl border p-6 backdrop-blur-sm shadow-lg ${cardBg}`}>
        <div className="text-center mb-6">
          <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl mx-auto mb-3 ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
            <Bot className="w-7 h-7 text-[#5865F2]" />
          </div>
          <h1 className={`text-xl font-bold ${headingClass}`}>
            Liên kết tài khoản MyMirai
          </h1>
          <p className={`text-sm mt-1 ${subtextClass}`}>
            Đăng nhập để liên kết với tài khoản Discord của bạn
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label className={labelClass}>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              required
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <Label className={labelClass}>Mật khẩu</Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className={`pr-10 ${inputClass}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-500" : "text-gray-400"}`}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {result && !result.success && (
            <div className={`flex items-center gap-2 text-sm rounded-lg p-3 ${isDark ? "bg-red-500/10 text-red-400" : "bg-red-50 text-red-600"}`}>
              <AlertCircle className="w-4 h-4 shrink-0" />
              {result.message}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className={`w-full bg-[#5865F2] hover:bg-[#4752C4] text-white`}
          >
            {loading ? <FancySpinner className="h-4 w-4" /> : "Đăng nhập & Liên kết"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default DiscordAuth;
