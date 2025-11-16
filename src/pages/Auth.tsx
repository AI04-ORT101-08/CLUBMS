import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import miraiLogo from '@/assets/mirai-logo.jpg';
import { Loader2 } from 'lucide-react';

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [registrationCode, setRegistrationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) throw error;
        
        toast({
          title: 'Đăng nhập thành công',
          description: 'Chào mừng bạn trở lại!',
        });
        navigate('/admin');
      } else {
        if (!fullName || !registrationCode) {
          toast({
            title: 'Lỗi',
            description: 'Vui lòng điền đầy đủ thông tin',
            variant: 'destructive',
          });
          return;
        }

        const { error } = await signUp(email, password, fullName, registrationCode);
        if (error) throw error;

        toast({
          title: 'Đăng ký thành công',
          description: 'Vui lòng kiểm tra email để xác nhận tài khoản',
        });
        setIsLogin(true);
      }
    } catch (error: any) {
      toast({
        title: 'Lỗi',
        description: error.message || 'Có lỗi xảy ra, vui lòng thử lại',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-primary/20 shadow-[var(--shadow-soft)]">
        <CardHeader className="space-y-4">
          <div className="flex justify-center">
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 rounded-full object-cover" />
          </div>
          <div className="text-center">
            <CardTitle className="text-2xl bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
              {isLogin ? 'Đăng nhập' : 'Đăng ký'}
            </CardTitle>
            <CardDescription>
              {isLogin ? 'Đăng nhập vào hệ thống MiraiPay' : 'Tạo tài khoản mới'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Họ và tên</Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Nguyễn Văn A"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="example@miraijc.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="registrationCode">Mã xác thực</Label>
                <Input
                  id="registrationCode"
                  type="text"
                  placeholder="Nhập mã xác thực từ admin"
                  value={registrationCode}
                  onChange={(e) => setRegistrationCode(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Liên hệ admin để lấy mã xác thực
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                isLogin ? 'Đăng nhập' : 'Đăng ký'
              )}
            </Button>

            <div className="text-center">
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setRegistrationCode('');
                  setFullName('');
                }}
                className="text-sm"
              >
                {isLogin ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
