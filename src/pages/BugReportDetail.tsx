import Navigation from "@/components/Navigation";
import PageTransition from "@/components/PageTransition";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bug, ArrowLeft, User, Mail, Clock, FileText, MessageSquare, Image } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BugReportDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const { data: report, isLoading } = useQuery({
    queryKey: ['bug-report', id],
    queryFn: async () => {
      if (!id) throw new Error('No ID');
      const { data, error } = await supabase
        .from('bug_reports')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <main className="container mx-auto px-4 py-8 text-center text-muted-foreground">Đang tải...</main>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <main className="container mx-auto px-4 py-8 text-center text-muted-foreground">Không tìm thấy báo cáo</main>
      </div>
    );
  }

  const screenshotUrl = report.screenshot_url
    ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/bug-screenshots/${report.screenshot_url}`
    : null;

  return (
    <div className="min-h-screen">
      <Navigation />
      <PageTransition>
        <main className="container mx-auto px-4 py-4 sm:py-8 max-w-3xl">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/bug-reports')}
            className="mb-4 text-muted-foreground hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Quay lại danh sách
          </Button>

          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Bug className="h-5 w-5 text-destructive" />
                <span className="font-mono text-xl font-bold text-destructive">{report.report_code}</span>
                <Badge
                  variant={report.status === 'pending' ? 'destructive' : 'outline'}
                >
                  {report.status === 'pending' ? 'Chờ xử lý' : report.status === 'resolved' ? 'Đã xử lý' : report.status}
                </Badge>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Reporter info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Người báo cáo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{report.reporter_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm break-all">{report.reporter_email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {new Date(report.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Error content */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Nội dung lỗi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{report.error_content}</p>
              </CardContent>
            </Card>

            {/* Error explanation */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Giải thích lỗi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{report.error_explanation}</p>
              </CardContent>
            </Card>

            {/* Screenshot */}
            {screenshotUrl && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Ảnh chụp màn hình
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <a href={screenshotUrl} target="_blank" rel="noopener noreferrer">
                    <img
                      src={screenshotUrl}
                      alt="Bug screenshot"
                      className="w-full rounded-lg border border-white/20 hover:opacity-90 transition-opacity"
                    />
                  </a>
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </PageTransition>
    </div>
  );
};

export default BugReportDetail;
