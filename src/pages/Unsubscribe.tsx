import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, XCircle, MailX } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
const Unsubscribe = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "valid" | "already" | "invalid" | "success" | "error">("loading");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      return;
    }

    const validateToken = async () => {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const response = await fetch(
          `${supabaseUrl}/functions/v1/handle-email-unsubscribe?token=${token}`,
          { headers: { apikey: anonKey } }
        );
        const data = await response.json();
        if (data.valid === false && data.reason === "already_unsubscribed") {
          setStatus("already");
        } else if (data.valid) {
          setStatus("valid");
        } else {
          setStatus("invalid");
        }
      } catch {
        setStatus("invalid");
      }
    };

    validateToken();
  }, [token]);

  const handleUnsubscribe = async () => {
    if (!token) return;
    setProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("handle-email-unsubscribe", {
        body: { token },
      });
      if (error) throw error;
      if (data?.success) {
        setStatus("success");
      } else if (data?.reason === "already_unsubscribed") {
        setStatus("already");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
    setProcessing(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <MailX className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
          <CardTitle>Hủy đăng ký nhận email</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          {status === "loading" && (
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <FancySpinner className="h-5 w-5" />
              <span>Đang xác thực...</span>
            </div>
          )}

          {status === "valid" && (
            <>
              <p className="text-muted-foreground">
                Bạn có chắc chắn muốn hủy nhận email từ MiraiJC?
              </p>
              <Button onClick={handleUnsubscribe} disabled={processing} variant="destructive">
                {processing ? <FancySpinner className="h-4 w-4 mr-2" /> : null}
                Xác nhận hủy đăng ký
              </Button>
            </>
          )}

          {status === "success" && (
            <div className="space-y-2">
              <CheckCircle2 className="h-10 w-10 mx-auto text-green-500" />
              <p className="font-medium">Đã hủy đăng ký thành công</p>
              <p className="text-sm text-muted-foreground">
                Bạn sẽ không nhận email từ chúng tôi nữa.
              </p>
            </div>
          )}

          {status === "already" && (
            <div className="space-y-2">
              <CheckCircle2 className="h-10 w-10 mx-auto text-muted-foreground" />
              <p className="font-medium">Bạn đã hủy đăng ký trước đó</p>
              <p className="text-sm text-muted-foreground">
                Email này đã được gỡ khỏi danh sách nhận email.
              </p>
            </div>
          )}

          {status === "invalid" && (
            <div className="space-y-2">
              <XCircle className="h-10 w-10 mx-auto text-destructive" />
              <p className="font-medium">Link không hợp lệ</p>
              <p className="text-sm text-muted-foreground">
                Link hủy đăng ký không hợp lệ hoặc đã hết hạn.
              </p>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-2">
              <XCircle className="h-10 w-10 mx-auto text-destructive" />
              <p className="font-medium">Đã xảy ra lỗi</p>
              <p className="text-sm text-muted-foreground">
                Không thể xử lý yêu cầu. Vui lòng thử lại sau.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Unsubscribe;
