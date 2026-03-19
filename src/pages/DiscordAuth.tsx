import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bot, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const DiscordAuth = () => {
  const [searchParams] = useSearchParams();
  const state = searchParams.get("state");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const { toast } = useToast();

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
        setResult({ success: false, message: data.error || "Đăng nhập thất bại" });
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

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card/80 backdrop-blur border-border/50">
          <CardContent className="flex flex-col items-center gap-4 p-8">
            <AlertCircle className="w-12 h-12 text-destructive" />
            <p className="text-foreground font-medium text-center">
              Liên kết không hợp lệ. Vui lòng dùng lệnh <code className="bg-muted px-1.5 py-0.5 rounded">/login</code> trên Discord để lấy link mới.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (result?.success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card/80 backdrop-blur border-border/50">
          <CardContent className="flex flex-col items-center gap-4 p-8">
            <CheckCircle className="w-16 h-16 text-green-500" />
            <p className="text-xl font-bold text-foreground">{result.message}</p>
            <p className="text-sm text-muted-foreground text-center">
              Bot MyMirai sẽ gửi thông báo xác nhận trên Discord. Bạn có thể đóng trang này.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-card/80 backdrop-blur border-border/50">
        <CardHeader className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#5865F2]/20 mx-auto mb-2">
            <Bot className="w-7 h-7 text-[#5865F2]" />
          </div>
          <CardTitle className="text-xl">Liên kết tài khoản MyMirai</CardTitle>
          <CardDescription>
            Đăng nhập để liên kết với tài khoản Discord của bạn
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1.5 block">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                required
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1.5 block">Mật khẩu</label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {result && !result.success && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {result.message}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#5865F2] hover:bg-[#4752C4] text-white"
            >
              {loading ? "Đang xác thực..." : "Đăng nhập & Liên kết"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default DiscordAuth;
