import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const SpaceAuth = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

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

  const isDark = (localStorage.getItem("space-theme") || "light") === "dark";

  return (
    <div className={`fixed inset-0 flex flex-col overflow-hidden transition-colors duration-300 ${isDark ? "bg-gray-950 text-gray-100" : "bg-gradient-to-b from-pink-50 via-white to-pink-50/30 text-gray-900"}`}>
      {/* Header */}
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
          <form onSubmit={handleLogin} className="space-y-4">
            <p className={`text-sm text-center mb-4 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              Đăng nhập bằng tài khoản thành viên CLB
            </p>
            <div className="space-y-2">
              <Label className={isDark ? "text-gray-300" : "text-gray-700"}>Email</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="email@example.com"
                className={isDark ? "bg-gray-800 border-gray-700 text-white" : "bg-white border-pink-200 focus:border-pink-400 text-gray-900"}
              />
            </div>
            <div className="space-y-2">
              <Label className={isDark ? "text-gray-300" : "text-gray-700"}>Mật khẩu</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••"
                  className={`pr-10 ${isDark ? "bg-gray-800 border-gray-700 text-white" : "bg-white border-pink-200 focus:border-pink-400 text-gray-900"}`}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Đăng nhập"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default SpaceAuth;
