import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Copy, RefreshCw, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface RegistrationCode {
  id: string;
  code: string;
  expires_at: string;
  created_at: string;
  is_active: boolean;
}

const RegistrationCodes = () => {
  const [currentCode, setCurrentCode] = useState<RegistrationCode | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const fetchCurrentCode = async () => {
    try {
      const { data, error } = await supabase
        .from('registration_codes')
        .select('*')
        .eq('is_active', true)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      setCurrentCode(data);
    } catch (error: any) {
      console.error('Error fetching code:', error);
    }
  };

  const generateNewCode = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-registration-code');

      if (error) throw error;

      toast({
        title: 'Thành công',
        description: 'Đã tạo mã xác thực mới',
      });

      await fetchCurrentCode();
    } catch (error: any) {
      toast({
        title: 'Lỗi',
        description: error.message || 'Không thể tạo mã mới',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (currentCode) {
      navigator.clipboard.writeText(currentCode.code);
      toast({
        title: 'Đã sao chép',
        description: 'Mã xác thực đã được sao chép vào clipboard',
      });
    }
  };

  useEffect(() => {
    fetchCurrentCode();
    const interval = setInterval(fetchCurrentCode, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!currentCode) return;

    const calculateTimeRemaining = () => {
      const now = new Date().getTime();
      const expiresAt = new Date(currentCode.expires_at).getTime();
      const remaining = Math.max(0, Math.floor((expiresAt - now) / 1000));
      setTimeRemaining(remaining);
    };

    calculateTimeRemaining();
    const interval = setInterval(calculateTimeRemaining, 1000);
    return () => clearInterval(interval);
  }, [currentCode]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Quản lý mã đăng ký
          </h1>
          <p className="text-muted-foreground">Chỉ dành cho Superadmin</p>
        </div>

        <div className="max-w-2xl">
          <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
            <CardHeader>
              <CardTitle>Mã xác thực hiện tại</CardTitle>
              <CardDescription>
                Mã tự động được tạo mới mỗi 2 phút
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {currentCode ? (
                <>
                  <div className="bg-secondary/20 p-6 rounded-lg border border-border">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-sm text-muted-foreground">Mã xác thực</span>
                      <Badge variant="outline" className="gap-2">
                        <Clock className="h-3 w-3" />
                        {formatTime(timeRemaining)}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <code className="text-2xl font-mono font-bold text-primary">
                        {currentCode.code}
                      </code>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={copyToClipboard}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">Trạng thái</p>
                      <p className="text-xs text-muted-foreground">
                        Hết hạn lúc: {new Date(currentCode.expires_at).toLocaleTimeString('vi-VN')}
                      </p>
                    </div>
                    <Badge variant={timeRemaining > 0 ? 'default' : 'destructive'}>
                      {timeRemaining > 0 ? 'Còn hiệu lực' : 'Đã hết hạn'}
                    </Badge>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">
                    Chưa có mã xác thực nào
                  </p>
                </div>
              )}

              <Button
                onClick={generateNewCode}
                disabled={loading}
                className="w-full"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Đang tạo mã mới...' : 'Tạo mã mới ngay'}
              </Button>

              <div className="bg-muted/30 p-4 rounded-lg border border-border">
                <h3 className="font-semibold mb-2 text-sm">Hướng dẫn sử dụng</h3>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• Mã xác thực được tạo tự động mỗi 2 phút</li>
                  <li>• Mỗi mã chỉ có hiệu lực trong 2 phút</li>
                  <li>• Chia sẻ mã cho người dùng cần đăng ký</li>
                  <li>• Có thể tạo mã mới thủ công bất kỳ lúc nào</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default RegistrationCodes;
