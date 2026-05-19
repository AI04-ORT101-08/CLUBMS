import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Upload, CheckCircle2, GraduationCap, Mail } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useIsMobile } from "@/hooks/use-mobile";
import bgDesktop from "@/assets/bg-desktop.jpg";
import bgMobile from "@/assets/bg-mobile.jpg";

import { FancySpinner } from "@/components/FancySpinner";
const NAME_REGEX = /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂẾưăạảấầẩẫậắằẳẵặẹẻẽềềểếỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵýỷỹ\s]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MSSV_REGEX = /^[A-Za-z]{2}\d{6}$/;

const FptStudentRegisterForm = () => {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const ticketType = searchParams.get("type") === "paid" ? "paid" : "free";
  const { toast } = useToast();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const bgImage = isMobile ? bgMobile : bgDesktop;

  const [name, setName] = useState("");
  const [mssv, setMssv] = useState("");
  const [className, setClassName] = useState("");
  const [khoa, setKhoa] = useState("");
  const [email, setEmail] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docPreview, setDocPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const { data: event } = useQuery({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("title, event_date, fpt_ticket_quota, fpt_paid_ticket_price, fpt_paid_ticket_quota")
        .eq("id", eventId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!eventId,
  });

  const { data: fptApprovedCount } = useQuery({
    queryKey: ["fpt-approved-count", eventId, ticketType],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fpt_student_registrations")
        .select("id")
        .eq("event_id", eventId!)
        .eq("status", "approved")
        .eq("ticket_type", ticketType);
      if (error) throw error;
      return data.length;
    },
    enabled: !!eventId,
  });

  const fptQuota = ticketType === "paid"
    ? ((event as any)?.fpt_paid_ticket_quota as number | null)
    : ((event as any)?.fpt_ticket_quota as number | null);
  const paidPrice = (event as any)?.fpt_paid_ticket_price as number | null;
  const fptRemaining = fptQuota != null ? Math.max(0, fptQuota - (fptApprovedCount || 0)) : null;

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Vui lòng nhập họ và tên";
    else if (!NAME_REGEX.test(name.trim())) e.name = "Tên không hợp lệ";
    if (!mssv.trim()) e.mssv = "Vui lòng nhập MSSV";
    else if (!MSSV_REGEX.test(mssv.trim())) e.mssv = "MSSV không hợp lệ (VD: SE180123)";
    if (!className.trim()) e.className = "Vui lòng nhập lớp";
    if (!khoa.trim()) e.khoa = "Vui lòng nhập khoá";
    if (!email.trim()) e.email = "Vui lòng nhập email";
    else if (!EMAIL_REGEX.test(email.trim())) e.email = "Email không hợp lệ";
    if (ticketType !== "paid" && !docFile) e.doc = "Vui lòng tải lên ảnh xác minh";
    return e;
  }, [name, mssv, className, khoa, email, docFile, ticketType]);

  const isValid = Object.keys(errors).length === 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "Lỗi", description: "File quá lớn (tối đa 5MB)", variant: "destructive" });
        return;
      }
      setDocFile(file);
      const url = URL.createObjectURL(file);
      setDocPreview(url);
    }
  };

  const markTouched = (f: string) => setTouched(p => ({ ...p, [f]: true }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || !eventId || (ticketType !== "paid" && !docFile)) return;
    setSubmitting(true);

    try {
      // Check duplicate MSSV
      const { data: existing } = await supabase
        .from("fpt_student_registrations")
        .select("id, status, ticket_type")
        .eq("event_id", eventId)
        .eq("mssv", mssv.trim().toUpperCase())
        .maybeSingle();

      if (existing) {
        const statusMsg = existing.status === "approved" ? "đã được duyệt" : existing.status === "rejected" ? "đã bị từ chối" : "đang chờ duyệt";
        toast({ title: "MSSV đã được đăng ký", description: `Mã sinh viên ${mssv.trim().toUpperCase()} đã đăng ký cho sự kiện này (${statusMsg}). Mỗi MSSV chỉ được đăng ký 1 vé.`, variant: "destructive" });
        setSubmitting(false);
        return;
      }

      let filePath: string | null = null;
      if (ticketType !== "paid" && docFile) {
        const ext = docFile.name.split('.').pop();
        filePath = `${eventId}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("fpt-student-docs")
          .upload(filePath, docFile);
        if (uploadErr) throw uploadErr;
      }

      // Insert registration
      const { error: insertErr } = await supabase
        .from("fpt_student_registrations" as any)
        .insert({
          event_id: eventId,
          student_name: name.trim(),
          mssv: mssv.trim().toUpperCase(),
          class_name: className.trim(),
          khoa: khoa.trim(),
          email: email.trim().toLowerCase(),
          student_doc_url: filePath,
          ticket_type: ticketType,
        });
      if (insertErr) throw insertErr;

      setSubmitted(true);
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message || "Không thể gửi đăng ký", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16" style={{ backgroundImage: `url(${bgImage})` }}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
        <div className="relative z-10 flex-1 flex items-center justify-center p-4">
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-8 max-w-md w-full text-center space-y-4">
            <div className="h-16 w-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8 text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Đăng ký thành công!</h2>
            <p className="text-white/70 text-sm">
              Thông tin của bạn đã được gửi đi. Vui lòng chờ ban tổ chức xác nhận.
              {ticketType === "paid" ? (
                <> Sau khi được duyệt, bạn sẽ nhận email kèm <strong className="text-amber-300">link thanh toán</strong> cho vé này.</>
              ) : (
                <> Bạn sẽ nhận được email khi vé được duyệt.</>
              )}
            </p>
            <p className="text-white/50 text-xs flex items-center justify-center gap-1">
              <Mail className="h-3 w-3" /> Kiểm tra cả hộp thư Spam/Promotions
            </p>
            <Button onClick={() => navigate("/payment")} className="w-full bg-white/15 hover:bg-white/25 text-white border border-white/20">
              <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative bg-cover bg-center bg-no-repeat bg-fixed -mb-16" style={{ backgroundImage: `url(${bgImage})` }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <div className="relative z-10 flex-1 flex flex-col">
        <div className="container mx-auto px-4 pt-4 sm:pt-6">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => navigate(`/payment/${eventId}/register`)} className="h-9 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center text-white hover:bg-white/25 px-3 gap-2 shrink-0">
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium hidden sm:inline">Quay lại</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white drop-shadow-lg flex items-center gap-2">
                <GraduationCap className={`h-5 w-5 ${ticketType === "paid" ? "text-amber-400" : "text-orange-400"}`} />
                {ticketType === "paid" ? "Đăng ký vé SV FPT (trả phí)" : "Đăng ký vé SV FPT"}
              </h1>
              {event && <p className="text-xs text-white/60 truncate">{event.title}</p>}
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 pb-20 flex-1">
          <div className="max-w-lg mx-auto">
            <form onSubmit={handleSubmit} className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-6 space-y-4">
              <div className={`rounded-lg ${ticketType === "paid" ? "bg-amber-500/10 border-amber-500/30 text-amber-200" : "bg-orange-500/10 border-orange-500/30 text-orange-200"} border p-3 text-xs space-y-1`}>
                <p><strong>Lưu ý:</strong> Vé dành riêng cho sinh viên FPT. Vui lòng cung cấp chính xác thông tin và ảnh xác minh (thẻ sinh viên hoặc giao diện FAP có chứa MSSV trùng khớp).</p>
                {ticketType === "paid" && paidPrice != null && (
                  <p className="font-semibold text-amber-300">
                    💰 Giá vé: {paidPrice.toLocaleString("vi-VN")} VNĐ — link thanh toán sẽ được gửi qua email sau khi duyệt.
                  </p>
                )}
                {fptRemaining !== null && (
                  <p className={`font-semibold ${ticketType === "paid" ? "text-amber-300" : "text-orange-300"}`}>
                    🎫 Số vé còn lại: {fptRemaining}{fptQuota ? `/${fptQuota}` : ""}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-white/80 text-sm">Họ và tên *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} onBlur={() => markTouched("name")} placeholder="Nguyễn Văn A" className="bg-white/10 border-white/20 text-white placeholder:text-white/30" />
                {touched.name && errors.name && <p className="text-xs text-red-400 mt-1">{errors.name}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-white/80 text-sm">MSSV *</Label>
                  <Input value={mssv} onChange={e => setMssv(e.target.value)} onBlur={() => markTouched("mssv")} placeholder="SE180123" className="bg-white/10 border-white/20 text-white placeholder:text-white/30" />
                  {touched.mssv && errors.mssv && <p className="text-xs text-red-400 mt-1">{errors.mssv}</p>}
                </div>
                <div>
                  <Label className="text-white/80 text-sm">Lớp *</Label>
                  <Input value={className} onChange={e => setClassName(e.target.value)} onBlur={() => markTouched("className")} placeholder="SE1801" className="bg-white/10 border-white/20 text-white placeholder:text-white/30" />
                  {touched.className && errors.className && <p className="text-xs text-red-400 mt-1">{errors.className}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-white/80 text-sm">Khoá *</Label>
                  <Input value={khoa} onChange={e => setKhoa(e.target.value)} onBlur={() => markTouched("khoa")} placeholder="K18" className="bg-white/10 border-white/20 text-white placeholder:text-white/30" />
                  {touched.khoa && errors.khoa && <p className="text-xs text-red-400 mt-1">{errors.khoa}</p>}
                </div>
                <div>
                  <Label className="text-white/80 text-sm">Email *</Label>
                  <Input type="email" value={email} onChange={e => setEmail(e.target.value)} onBlur={() => markTouched("email")} placeholder="email@fpt.edu.vn" className="bg-white/10 border-white/20 text-white placeholder:text-white/30" />
                  {touched.email && errors.email && <p className="text-xs text-red-400 mt-1">{errors.email}</p>}
                </div>
              </div>

              {ticketType === "paid" ? (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                  Vé SV FPT trả phí <strong className="text-amber-300">không yêu cầu ảnh xác minh</strong>. Sau khi admin duyệt, link thanh toán sẽ được gửi tới email bạn đã nhập.
                </div>
              ) : (
                <div>
                  <Label className="text-white/80 text-sm">Ảnh xác minh sinh viên *</Label>
                  <p className="text-[10px] text-white/50 mb-1">Chụp ảnh thẻ sinh viên hoặc màn hình FAP có chứa MSSV trùng khớp</p>
                  <Input type="file" accept="image/*" onChange={handleFileChange} className="bg-white/10 border-white/20 text-white cursor-pointer" />
                  {touched.doc && errors.doc && <p className="text-xs text-red-400 mt-1">{errors.doc}</p>}
                  {docPreview && (
                    <img src={docPreview} alt="Preview" className="mt-2 rounded-lg border border-white/20 max-h-48 w-full object-contain bg-black/30" />
                  )}
                </div>
              )}

              <Button
                type="submit"
                disabled={!isValid || submitting}
                onClick={() => setTouched({ name: true, mssv: true, className: true, khoa: true, email: true, doc: true })}
                className={`w-full font-semibold transition-all duration-300 ${
                  isValid
                    ? (ticketType === "paid"
                        ? "!bg-amber-500 hover:!bg-amber-600 text-white shadow-lg shadow-amber-500/30"
                        : "!bg-orange-500 hover:!bg-orange-600 text-white shadow-lg shadow-orange-500/30")
                    : "bg-white/10 text-white/50"
                }`}
              >
                {submitting ? <><FancySpinner className="h-4 w-4 mr-2" /> Đang gửi...</> : "Xác nhận đăng ký"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FptStudentRegisterForm;
