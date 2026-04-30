import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Bug, X, Send, CheckCircle2, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

import { FancySpinner } from "@/components/FancySpinner";
const NAME_REGEX = /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂẾưăạảấầẩẫậắằẳẵặẹẻẽềềểếỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵýỷỹ\s]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BugReportBubble = () => {
  const location = useLocation();
  const { user, userProfile } = useAuth();

  const isSpacePage = location.pathname === "/space";
  const isAdminPage = location.pathname === "/admin";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errorContent, setErrorContent] = useState("");
  const [errorExplanation, setErrorExplanation] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reportCode, setReportCode] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const isLoggedIn = !!user;

  const markTouched = (field: string) => setTouched((prev) => ({ ...prev, [field]: true }));

  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!isLoggedIn) {
      if (!name.trim()) {
        errors.name = "Vui lòng nhập họ và tên";
      } else if (!NAME_REGEX.test(name.trim())) {
        errors.name = "Tên không được chứa số hoặc ký tự đặc biệt";
      }
      if (!email.trim()) {
        errors.email = "Vui lòng nhập email";
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errors.email = "Email không hợp lệ";
      }
    }
    return errors;
  }, [isLoggedIn, name, email]);

  const isFormValid = useMemo(() => {
    return Object.keys(validationErrors).length === 0 && name.trim() !== "" && email.trim() !== "" && errorContent.trim() !== "" && errorExplanation.trim() !== "";
  }, [validationErrors, name, email, errorContent, errorExplanation]);

  useEffect(() => {
    if (user) {
      setEmail(user.email || "");
      setName(userProfile?.full_name || user.user_metadata?.full_name || "");
    }
  }, [user, userProfile]);

  if (isSpacePage || isAdminPage) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setScreenshot(file);
      const reader = new FileReader();
      reader.onloadend = () => setScreenshotPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!isFormValid) return;
    setLoading(true);

    try {
      let screenshotUrl: string | null = null;

      if (screenshot) {
        const ext = screenshot.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("bug-screenshots")
          .upload(fileName, screenshot);
        if (!uploadErr) {
          screenshotUrl = fileName;
        }
      }

      const { data, error } = await supabase.functions.invoke("submit-bug-report", {
        body: {
          reporterName: name.trim(),
          reporterEmail: email.trim(),
          errorContent: errorContent.trim(),
          errorExplanation: errorExplanation.trim(),
          screenshotUrl,
        },
      });

      if (error) throw error;
      setReportCode(data.reportCode);
    } catch (err) {
      console.error("Bug report error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setTimeout(() => {
      if (!isLoggedIn) {
        setName("");
        setEmail("");
      }
      setTouched({});
      setErrorContent("");
      setErrorExplanation("");
      setScreenshot(null);
      setScreenshotPreview(null);
      setReportCode(null);
    }, 300);
  };

  return (
    <>
      {/* Floating bubble button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-4 z-50 w-12 h-12 rounded-full bg-destructive text-destructive-foreground shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
          aria-label="Báo cáo lỗi"
        >
          <Bug className="w-5 h-5" />
        </button>
      )}

      {/* Report panel - solid theme like MiraiSpace */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[340px] max-h-[80vh] rounded-xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <Bug className="w-4 h-4 text-destructive" />
              <h3 className="font-semibold text-sm text-gray-900 dark:text-white">Báo cáo lỗi</h3>
            </div>
            <button onClick={handleClose} className="text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 dark:bg-gray-900">
            {reportCode ? (
              <div className="text-center py-6 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-green-500 dark:text-green-400 mx-auto" />
                <div>
                  <p className="font-medium text-sm text-gray-900 dark:text-white">Đã gửi yêu cầu!</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">Mã yêu cầu của bạn là:</p>
                  <p className="text-xl font-bold font-mono text-destructive mt-2">{reportCode}</p>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Email xác nhận đã được gửi về địa chỉ email của bạn.
                </p>
                <Button variant="outline" size="sm" onClick={handleClose} className="border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800">
                  Đóng
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Họ và tên <span className="text-destructive">*</span></label>
                  {touched.name && validationErrors.name && (
                    <p className="text-xs text-red-500 dark:text-red-400">{validationErrors.name}</p>
                  )}
                  <Input
                    placeholder="Nguyễn Văn A"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => markTouched("name")}
                    className="h-9 text-sm bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
                    readOnly={isLoggedIn}
                    disabled={isLoggedIn}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Email <span className="text-destructive">*</span></label>
                  {touched.email && validationErrors.email && (
                    <p className="text-xs text-red-500 dark:text-red-400">{validationErrors.email}</p>
                  )}
                  <Input
                    type="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => markTouched("email")}
                    className="h-9 text-sm bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
                    readOnly={isLoggedIn}
                    disabled={isLoggedIn}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Nội dung lỗi <span className="text-destructive">*</span></label>
                  <Textarea
                    placeholder="Mô tả lỗi bạn gặp phải..."
                    value={errorContent}
                    onChange={(e) => setErrorContent(e.target.value)}
                    className="text-sm min-h-[60px] resize-none bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Giải thích lỗi <span className="text-destructive">*</span></label>
                  <Textarea
                    placeholder="Bạn đang làm gì khi gặp lỗi này..."
                    value={errorExplanation}
                    onChange={(e) => setErrorExplanation(e.target.value)}
                    className="text-sm min-h-[60px] resize-none bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Ảnh chụp màn hình <span className="text-gray-500 dark:text-gray-400">(tuỳ chọn)</span></label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {screenshotPreview ? (
                    <div className="relative">
                      <img src={screenshotPreview} alt="Screenshot" className="w-full rounded-lg border border-gray-300 dark:border-gray-600" />
                      <button
                        onClick={() => { setScreenshot(null); setScreenshotPreview(null); }}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="w-full border border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-3 flex items-center justify-center gap-2 text-xs text-gray-500 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors bg-white dark:bg-gray-800"
                    >
                      <ImagePlus className="w-4 h-4" />
                      Tải ảnh lên
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          {!reportCode && (
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
              <Button
                onClick={handleSubmit}
                disabled={loading || !isFormValid}
                className="w-full"
                size="sm"
              >
                {loading ? (
                  <FancySpinner className="w-4 h-4 mr-2" />
                ) : (
                  <Send className="w-4 h-4 mr-2" />
                )}
                Gửi báo cáo
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default BugReportBubble;
