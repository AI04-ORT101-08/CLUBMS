import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Wrench, Lock, AlertTriangle, Monitor } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import miraiLogo from "@/assets/mirai-logo.jpg";

interface MaintenancePageProps {
  onAccessGranted: () => void;
}

const MaintenancePage = ({ onAccessGranted }: MaintenancePageProps) => {
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check if on mobile/tablet - only desktop can login during maintenance
    if (isMobile) {
      toast({
        title: "Không thể đăng nhập",
        description: "Vui lòng chuyển sang máy tính và thử lại",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // Sign in
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) throw signInError;

      if (!authData.user) {
        throw new Error("Không thể đăng nhập");
      }

      // Check if user is admin or superadmin
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authData.user.id);

      if (rolesError) throw rolesError;

      const isAdmin = roles?.some(r => r.role === "admin" || r.role === "superadmin");

      if (!isAdmin) {
        // Sign out if not admin
        await supabase.auth.signOut();
        toast({
          title: "Truy cập bị từ chối",
          description: "Chỉ admin mới có thể truy cập trong thời gian bảo trì",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Đăng nhập thành công",
        description: "Chào mừng bạn quay lại hệ thống",
      });

      onAccessGranted();
    } catch (error: any) {
      console.error("Login error:", error);
      toast({
        title: "Lỗi đăng nhập",
        description: (error?.message && error.message !== '{}' ? error.message : 'Hệ thống đang quá tải, vui lòng thử lại sau ít phút.'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex flex-col items-center">
          <img 
            src={miraiLogo} 
            alt="Mirai JC Logo" 
            className="h-24 w-24 rounded-full object-cover shadow-lg mb-4" 
          />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            MyMirai
          </h1>
        </div>

        {!showLogin ? (
          <Card className="border-2 border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-950/20">
            <CardHeader className="text-center pb-4">
              <div className="flex justify-center mb-4">
                <div className="p-4 bg-orange-100 dark:bg-orange-900/50 rounded-full">
                  <Wrench className="h-12 w-12 text-orange-600 dark:text-orange-400" />
                </div>
              </div>
              <CardTitle className="text-2xl text-orange-700 dark:text-orange-300">
                Hệ thống đang bảo trì
              </CardTitle>
              <CardDescription className="text-orange-600/80 dark:text-orange-400/80">
                Chúng tôi đang nâng cấp hệ thống để mang đến trải nghiệm tốt hơn. 
                Vui lòng quay lại sau.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-orange-100/50 dark:bg-orange-900/30 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400 flex-shrink-0" />
                <p className="text-sm text-orange-700 dark:text-orange-300">
                  Thời gian bảo trì dự kiến: Sẽ được thông báo sau
                </p>
              </div>

              {/* Only show access button on desktop */}
              {!isMobile && (
                <div className="pt-4 border-t border-orange-200 dark:border-orange-800">
                  <Button
                    variant="outline"
                    className="w-full border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-900/50"
                    onClick={() => setShowLogin(true)}
                  >
                    <Lock className="mr-2 h-4 w-4" />
                    Tôi có quyền truy cập
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="text-center pb-4">
              <div className="flex justify-center mb-4">
                <div className="p-4 bg-primary/10 rounded-full">
                  <Lock className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle>Đăng nhập Admin</CardTitle>
              <CardDescription>
                Chỉ tài khoản Admin mới có thể truy cập trong thời gian bảo trì
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isMobile ? (
                <div className="text-center space-y-4">
                  <div className="p-4 bg-destructive/10 rounded-lg">
                    <Monitor className="h-12 w-12 text-destructive mx-auto mb-3" />
                    <p className="text-destructive font-medium">
                      Vui lòng chuyển sang máy tính và thử lại
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Chế độ bảo trì chỉ cho phép đăng nhập từ giao diện máy tính
                    </p>
                  </div>
                  <Button variant="outline" onClick={() => setShowLogin(false)}>
                    Quay lại
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@example.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mật khẩu</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowLogin(false)}
                      className="flex-1"
                    >
                      Quay lại
                    </Button>
                    <Button type="submit" disabled={loading} className="flex-1">
                      {loading ? "Đang đăng nhập..." : "Đăng nhập"}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default MaintenancePage;
