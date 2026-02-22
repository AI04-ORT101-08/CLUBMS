import Navigation from "@/components/Navigation";
import PageTransition from "@/components/PageTransition";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bug, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BugReports = () => {
  const navigate = useNavigate();

  const { data: bugReports, isLoading } = useQuery({
    queryKey: ['bug-reports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bug_reports')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const pendingCount = bugReports?.filter(r => r.status === 'pending').length || 0;

  return (
    <div className="min-h-screen">
      <Navigation />
      <PageTransition>
        <main className="container mx-auto px-4 py-4 sm:py-8">
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin')}
              className="mb-4 text-muted-foreground hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Quay lại
            </Button>
            <div className="flex items-center gap-3 mb-2">
              <Bug className="h-6 w-6 text-destructive" />
              <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-destructive to-red-400 bg-clip-text text-transparent">
                Báo cáo lỗi
              </h1>
              {pendingCount > 0 && (
                <Badge variant="destructive" className="text-sm">
                  {pendingCount} chờ xử lý
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-sm">
              Tổng cộng {bugReports?.length || 0} báo cáo
            </p>
          </div>

          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Đang tải...</div>
          ) : !bugReports || bugReports.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">Chưa có báo cáo lỗi nào</div>
          ) : (
            <div className="space-y-2">
              {bugReports.map((report) => (
                <Card
                  key={report.id}
                  className="cursor-pointer hover:bg-white/15 transition-colors border-white/20"
                  onClick={() => navigate(`/bug-reports/${report.id}`)}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-sm font-bold text-destructive">{report.report_code}</span>
                        <Badge
                          variant={report.status === 'pending' ? 'destructive' : report.status === 'in_progress' ? 'default' : 'outline'}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {report.status === 'pending' ? 'Chờ xử lý' : report.status === 'in_progress' ? 'Đang xử lý' : report.status === 'resolved' ? 'Đã xử lý' : report.status}
                        </Badge>
                      </div>
                      <p className="text-sm truncate text-white/80">{report.error_content}</p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <span>{report.reporter_name}</span>
                        <span>•</span>
                        <span>{new Date(report.created_at).toLocaleString('vi-VN')}</span>
                      </div>
                    </div>
                    <div className="text-muted-foreground shrink-0">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </main>
      </PageTransition>
    </div>
  );
};

export default BugReports;
