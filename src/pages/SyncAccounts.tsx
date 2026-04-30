import { useState } from 'react';
import Navigation from '@/components/Navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { UserPlus } from 'lucide-react';

import { FancySpinner } from "@/components/FancySpinner";
export default function SyncAccounts() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const { toast } = useToast();

  const handleSync = async () => {
    setLoading(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('sync-member-accounts', {
        body: {}
      });

      if (error) throw error;

      setResult(data.results);
      
      toast({
        title: 'Đồng bộ thành công',
        description: `Đã tạo ${data.results.created} tài khoản mới`,
      });
    } catch (error: any) {
      toast({
        title: 'Lỗi',
        description: error.message || 'Không thể đồng bộ tài khoản',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <Card className="max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-6 w-6" />
              Đồng bộ tài khoản thành viên
            </CardTitle>
            <CardDescription>
              Tạo tài khoản đăng nhập cho tất cả thành viên hiện có trong hệ thống
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <p className="text-sm text-muted-foreground">
                Chức năng này sẽ:
              </p>
              <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                <li>Tìm tất cả thành viên có email trong database</li>
                <li>Tạo tài khoản đăng nhập với email và MSSV làm mật khẩu</li>
                <li>Bỏ qua các tài khoản đã tồn tại</li>
              </ul>
            </div>

            <Button 
              onClick={handleSync}
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading && <FancySpinner className="mr-2 h-4 w-4" />}
              Bắt đầu đồng bộ
            </Button>

            {result && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-primary">{result.total}</p>
                        <p className="text-sm text-muted-foreground">Tổng số thành viên</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-green-600">{result.created}</p>
                        <p className="text-sm text-muted-foreground">Đã tạo mới</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-blue-600">{result.existing}</p>
                        <p className="text-sm text-muted-foreground">Đã tồn tại</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-red-600">{result.failed}</p>
                        <p className="text-sm text-muted-foreground">Thất bại</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {result.errors && result.errors.length > 0 && (
                  <Card className="border-destructive">
                    <CardHeader>
                      <CardTitle className="text-sm">Lỗi chi tiết</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        {result.errors.map((error: string, idx: number) => (
                          <li key={idx} className="text-destructive">{error}</li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
