import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ShieldCheck } from 'lucide-react';
import miraiLogo from '@/assets/mirai-logo.jpg';

import { FancySpinner } from "@/components/FancySpinner";
const Setup = () => {
  const [setupKey, setSetupKey] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('setup-superadmin', {
        body: { setupKey }
      });

      if (error) throw error;

      toast({
        title: 'Thành công!',
        description: `Tài khoản superadmin đã được tạo: ${data.email}`,
      });

      setTimeout(() => {
        window.location.href = '/auth';
      }, 2000);
    } catch (error: any) {
      toast({
        title: 'Lỗi',
        description: error.message || 'Không thể tạo tài khoản superadmin',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-primary/20 shadow-[var(--shadow-soft)]">
        <CardHeader className="space-y-4">
          <div className="flex justify-center">
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 rounded-full object-cover" />
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <CardTitle className="text-2xl bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
                Thiết lập Superadmin
              </CardTitle>
            </div>
            <CardDescription>
              Chỉ chạy một lần để tạo tài khoản superadmin đầu tiên
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSetup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="setupKey">Setup Key</Label>
              <Input
                id="setupKey"
                type="password"
                placeholder="Nhập setup key"
                value={setupKey}
                onChange={(e) => setSetupKey(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Default key: miraijc-setup-2024
              </p>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FancySpinner className="mr-2 h-4 w-4" />
                  Đang tạo tài khoản...
                </>
              ) : (
                'Tạo Superadmin'
              )}
            </Button>

            <div className="bg-muted/50 p-4 rounded-lg border border-border space-y-2">
              <h3 className="font-semibold text-sm">Thông tin tài khoản sẽ được tạo:</h3>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Email: superadmin@miraijc.com</li>
                <li>• Password: vinhduongdeptrai</li>
                <li>• Role: superadmin</li>
              </ul>
              <p className="text-xs text-amber-600 dark:text-amber-500 font-medium">
                ⚠️ Chỉ chạy setup này MỘT LẦN duy nhất!
              </p>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Setup;
