import { useState } from "react";
import Navigation from "@/components/Navigation";
import PageTransition from "@/components/PageTransition";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bug, ArrowLeft, User, Mail, Clock, FileText, MessageSquare, Image, Settings2, Send, Loader2, Reply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Chờ xử lý', variant: 'destructive' as const },
  { value: 'in_progress', label: 'Đang xử lý', variant: 'default' as const },
  { value: 'resolved', label: 'Đã xử lý', variant: 'outline' as const },
];

const BugReportDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [replyContent, setReplyContent] = useState("");
  const [showReplyForm, setShowReplyForm] = useState(false);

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

  const statusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      if (!id) throw new Error('No ID');
      const updateData: any = { status: newStatus };
      if (newStatus === 'resolved') {
        updateData.resolved_at = new Date().toISOString();
      } else {
        updateData.resolved_at = null;
      }
      const { error } = await supabase
        .from('bug_reports')
        .update(updateData)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_, newStatus) => {
      queryClient.invalidateQueries({ queryKey: ['bug-report', id] });
      queryClient.invalidateQueries({ queryKey: ['bug-reports'] });
      const label = STATUS_OPTIONS.find(s => s.value === newStatus)?.label || newStatus;
      toast.success(`Đã chuyển trạng thái sang "${label}"`);
      if (newStatus === 'resolved') {
        toast.info('Báo cáo sẽ tự động bị xoá sau 12 tiếng');
      }
    },
    onError: () => {
      toast.error('Không thể cập nhật trạng thái');
    },
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      if (!id || !replyContent.trim()) throw new Error('Missing data');
      const { data, error } = await supabase.functions.invoke('reply-bug-report', {
        body: { reportId: id, replyContent: replyContent.trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Đã gửi email phản hồi thành công!');
      setReplyContent("");
      setShowReplyForm(false);
    },
    onError: (err: any) => {
      toast.error(`Gửi phản hồi thất bại: ${err.message || 'Lỗi không xác định'}`);
    },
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

  const currentStatus = report.status;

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
            <div className="flex items-center gap-3">
              <Bug className="h-5 w-5 text-destructive" />
              <span className="font-mono text-xl font-bold text-destructive">{report.report_code}</span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Status management */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Settings2 className="h-4 w-4" />
                  Trạng thái
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      size="sm"
                      variant={currentStatus === opt.value ? 'default' : 'outline'}
                      className={
                        currentStatus === opt.value
                          ? opt.value === 'pending'
                            ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'
                            : opt.value === 'in_progress'
                            ? 'bg-primary hover:bg-primary/90'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                          : 'border-white/20 text-white/70 hover:bg-white/10'
                      }
                      disabled={statusMutation.isPending || currentStatus === opt.value}
                      onClick={() => statusMutation.mutate(opt.value)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
                {currentStatus === 'resolved' && report.resolved_at && (
                  <p className="text-xs text-muted-foreground mt-3">
                    ⏱ Đã xử lý lúc {new Date(report.resolved_at).toLocaleString('vi-VN')} — Sẽ tự động xoá sau 12 tiếng
                  </p>
                )}
              </CardContent>
            </Card>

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
            {/* Reply section */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Reply className="h-4 w-4" />
                  Phản hồi
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!showReplyForm ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowReplyForm(true)}
                    className="border-white/20 text-white hover:bg-white/10 w-full justify-start overflow-hidden"
                  >
                    <Mail className="h-4 w-4 mr-2 shrink-0" />
                    <span className="truncate">Gửi phản hồi đến {report.reporter_email}</span>
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Email sẽ được gửi đến <span className="text-white">{report.reporter_email}</span> với tiêu đề <span className="text-destructive font-mono">Phản hồi lỗi {report.report_code}</span>
                    </p>
                    <Textarea
                      placeholder="Nhập nội dung phản hồi..."
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      className="min-h-[120px] resize-none"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => replyMutation.mutate()}
                        disabled={replyMutation.isPending || !replyContent.trim()}
                      >
                        {replyMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Gửi phản hồi
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { setShowReplyForm(false); setReplyContent(""); }}
                        disabled={replyMutation.isPending}
                        className="border-white/20 text-white/70 hover:bg-white/10"
                      >
                        Huỷ
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </PageTransition>
    </div>
  );
};

export default BugReportDetail;
