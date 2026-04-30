import { useState, useEffect, useRef, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Keyboard, QrCode, CheckCircle, XCircle, Camera, RotateCcw, ImageIcon, GraduationCap } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { Badge } from "@/components/ui/badge";

import { FancySpinner } from "@/components/FancySpinner";
interface CheckInDialogProps {
  eventId: string;
  eventTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface CheckInResult {
  success: boolean;
  message: string;
  ticketInfo?: {
    ticket_code: string;
    user_name: string;
    user_email: string;
  };
  checkinPhotoUrl?: string;
}

interface TicketInfo {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  is_checked_in: boolean;
  checked_in_at: string | null;
  checkin_photo_url: string | null;
  is_fpt_student?: boolean;
  tier_name?: string | null;
  tier_background_color?: string | null;
}

type Phase = "scan" | "ticket-info" | "camera" | "preview" | "result";

export default function CheckInDialog({
  eventId,
  eventTitle,
  open,
  onOpenChange,
}: CheckInDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("code");
  const [ticketCode, setTicketCode] = useState("");
  const [phase, setPhase] = useState<Phase>("scan");
  const [scannedTicket, setScannedTicket] = useState<TicketInfo | null>(null);
  const [checkInResult, setCheckInResult] = useState<CheckInResult | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [uploading, setUploading] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Cleanup photo preview URL
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  // Fetch ticket info mutation
  const fetchTicketMutation = useMutation({
    mutationFn: async (code: string) => {
      const normalizedCode = code.toUpperCase().trim();
      const { data: ticket, error: findError } = await supabase
        .from("tickets")
        .select("id, ticket_code, user_name, user_email, is_checked_in, checked_in_at, checkin_photo_url, is_fpt_student, tier_id, event_ticket_tiers(name, background_color)")
        .eq("event_id", eventId)
        .eq("ticket_code", normalizedCode);

      if (findError) throw new Error("Lỗi truy vấn cơ sở dữ liệu");
      if (!ticket || ticket.length === 0) throw new Error("Mã vé không hợp lệ hoặc không thuộc sự kiện này");

      const t: any = ticket[0];
      return {
        ...t,
        tier_name: t.event_ticket_tiers?.name || null,
        tier_background_color: t.event_ticket_tiers?.background_color || null,
      } as TicketInfo;
    },
    onSuccess: (data) => {
      setScannedTicket(data);
      setPhase("ticket-info");
    },
    onError: (error: Error) => {
      setCheckInResult({ success: false, message: error.message });
      setPhase("result");
    },
  });

  // Check-in mutation (upload photo + update ticket)
  const checkInMutation = useMutation({
    mutationFn: async ({ ticketId, photo }: { ticketId: string; photo: Blob }) => {
      setUploading(true);

      // Upload photo
      const fileName = `${ticketId}_${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("checkin-photos")
        .upload(fileName, photo, { contentType: "image/jpeg", upsert: true });

      if (uploadError) throw new Error("Upload ảnh thất bại: " + uploadError.message);

      const { data: urlData } = supabase.storage.from("checkin-photos").getPublicUrl(fileName);
      const photoUrl = urlData.publicUrl;

      // Update ticket
      const { error: updateError } = await supabase
        .from("tickets")
        .update({
          is_checked_in: true,
          checked_in_at: new Date().toISOString(),
          checkin_photo_url: photoUrl,
        })
        .eq("id", ticketId);

      if (updateError) throw new Error("Cập nhật vé thất bại: " + updateError.message);

      // Get ticket info for result
      const { data: ticket } = await supabase
        .from("tickets")
        .select("ticket_code, user_name, user_email")
        .eq("id", ticketId)
        .single();

      return { ticketInfo: ticket, photoUrl };
    },
    onSuccess: (data) => {
      setCheckInResult({
        success: true,
        message: "Check-in thành công!",
        ticketInfo: data.ticketInfo || undefined,
        checkinPhotoUrl: data.photoUrl,
      });
      setPhase("result");
      queryClient.invalidateQueries({ queryKey: ["event-registrations", eventId] });
    },
    onError: (error: Error) => {
      setCheckInResult({ success: false, message: error.message });
      setPhase("result");
    },
    onSettled: () => setUploading(false),
  });

  // --- Camera functions ---
  const startCamera = useCallback(async () => {
    try {
      setIsCameraReady(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => setIsCameraReady(true);
      }
    } catch {
      toast({
        title: "Lỗi camera",
        description: "Không thể truy cập camera. Vui lòng cấp quyền và thử lại.",
        variant: "destructive",
      });
      setPhase("ticket-info");
    }
  }, [toast]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraReady(false);
  }, []);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedPhoto(blob);
        if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
        setPhotoPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
        setPhase("preview");
      },
      "image/jpeg",
      0.85
    );
  }, [stopCamera, photoPreviewUrl]);

  // Start camera when entering camera phase
  useEffect(() => {
    if (phase === "camera") startCamera();
    else stopCamera();
  }, [phase, startCamera, stopCamera]);

  // --- QR Scanner ---
  const startScanner = async () => {
    if (!scannerContainerRef.current) return;
    try {
      setIsScanning(true);
      const scanner = new Html5Qrcode("qr-reader-checkin");
      scannerRef.current = scanner;
      const containerWidth = scannerContainerRef.current.offsetWidth;
      const qrboxSize = Math.floor(containerWidth * 0.6);

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: qrboxSize, height: qrboxSize }, aspectRatio: 1 },
        (decodedText) => {
          let code = decodedText;
          try {
            const qrData = JSON.parse(decodedText);
            code = qrData.ticketCode || qrData.ticket_code || qrData.code || decodedText;
          } catch {}
          stopScanner();
          fetchTicketMutation.mutate(code);
        },
        () => {}
      );
    } catch {
      setIsScanning(false);
      toast({ title: "Lỗi", description: "Không thể khởi động camera quét QR.", variant: "destructive" });
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch {}
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    if (!open || activeTab !== "qr" || phase !== "scan") stopScanner();
  }, [open, activeTab, phase]);

  useEffect(() => {
    if (open && activeTab === "qr" && phase === "scan" && !isScanning) {
      const timer = setTimeout(startScanner, 100);
      return () => clearTimeout(timer);
    }
  }, [open, activeTab, phase]);

  // --- Handlers ---
  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketCode.trim()) return;
    fetchTicketMutation.mutate(ticketCode);
  };

  const handleStartCheckin = () => {
    // Go to camera phase
    setCapturedPhoto(null);
    setPhotoPreviewUrl(null);
    setPhase("camera");
  };

  const handleRetakePhoto = () => {
    setCapturedPhoto(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setPhase("camera");
  };

  const handleConfirmCheckin = () => {
    if (!scannedTicket || !capturedPhoto) return;
    checkInMutation.mutate({ ticketId: scannedTicket.id, photo: capturedPhoto });
  };

  const resetAll = () => {
    stopScanner();
    stopCamera();
    setPhase("scan");
    setScannedTicket(null);
    setCheckInResult(null);
    setCapturedPhoto(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setTicketCode("");
    setUploading(false);
  };

  const handleClose = (openState: boolean) => {
    if (!openState) resetAll();
    onOpenChange(openState);
  };

  const getCheckinPhotoFullUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith("http")) return url;
    return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/checkin-photos/${url}`;
  };

  // --- RENDER ---
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary" />
            Check-in sự kiện
          </DialogTitle>
          <DialogDescription>{eventTitle}</DialogDescription>
        </DialogHeader>

        {/* PHASE: ticket-info - Show ticket info, option to check-in */}
        {phase === "ticket-info" && scannedTicket && (
          <div className="py-4">
            <div className="space-y-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
              <h3 className="text-lg font-semibold text-center">Thông tin vé</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center p-3 bg-background rounded-md">
                  <span className="text-sm text-muted-foreground">Mã vé:</span>
                  <span className="font-mono font-semibold">{scannedTicket.ticket_code}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-background rounded-md">
                  <span className="text-sm text-muted-foreground">Họ tên:</span>
                  <span className="font-semibold">{scannedTicket.user_name}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-background rounded-md">
                  <span className="text-sm text-muted-foreground">Email:</span>
                  <span className="text-sm">{scannedTicket.user_email}</span>
                </div>
                {(scannedTicket.tier_name || scannedTicket.is_fpt_student) && (
                  <div className="flex justify-center flex-wrap gap-2">
                    {scannedTicket.tier_name && (() => {
                      const tColor = scannedTicket.tier_background_color;
                      return (
                        <Badge
                          className="border font-semibold"
                          style={tColor ? {
                            backgroundColor: `${tColor}33`,
                            borderColor: `${tColor}80`,
                            color: tColor,
                          } : undefined}
                        >
                          🎫 {scannedTicket.tier_name}
                        </Badge>
                      );
                    })()}
                    {scannedTicket.is_fpt_student && (
                      <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30">
                        <GraduationCap className="w-3 h-3 mr-1" /> Sinh viên FPT
                      </Badge>
                    )}
                  </div>
                )}

                {scannedTicket.is_checked_in && (
                  <>
                    <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-md text-center space-y-1">
                      <p className="text-sm font-semibold text-green-600 dark:text-green-400">✅ Đã check-in</p>
                      {scannedTicket.checked_in_at && (
                        <p className="text-xs text-muted-foreground">
                          Lúc: {new Date(scannedTicket.checked_in_at).toLocaleString("vi-VN")}
                        </p>
                      )}
                    </div>
                    {scannedTicket.checkin_photo_url && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium flex items-center gap-1">
                          <ImageIcon className="w-4 h-4" /> Ảnh check-in
                        </p>
                        <img
                          src={getCheckinPhotoFullUrl(scannedTicket.checkin_photo_url)}
                          alt="Check-in photo"
                          className="w-full rounded-lg border"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex gap-2 mt-4">
                <Button onClick={resetAll} variant="outline" className="flex-1">
                  Quay lại
                </Button>
                {!scannedTicket.is_checked_in && (
                  <Button onClick={handleStartCheckin} className="flex-1">
                    <Camera className="mr-2 h-4 w-4" />
                    Check-in
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PHASE: camera - Capture photo */}
        {phase === "camera" && (
          <div className="py-4 space-y-4">
            <div className="text-center">
              <p className="text-sm font-medium mb-2">📸 Chụp ảnh để xác nhận check-in</p>
              <p className="text-xs text-muted-foreground">
                Vé: <span className="font-mono font-semibold">{scannedTicket?.ticket_code}</span> — {scannedTicket?.user_name}
              </p>
            </div>
            <div className="relative aspect-[4/3] bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!isCameraReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                  <FancySpinner className="h-8 w-8 text-white" />
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button onClick={() => { stopCamera(); setPhase("ticket-info"); }} variant="outline" className="flex-1">
                Hủy
              </Button>
              <Button onClick={capturePhoto} disabled={!isCameraReady} className="flex-1">
                <Camera className="mr-2 h-4 w-4" />
                Chụp ảnh
              </Button>
            </div>
          </div>
        )}

        {/* PHASE: preview - Review captured photo */}
        {phase === "preview" && photoPreviewUrl && (
          <div className="py-4 space-y-4">
            <div className="text-center">
              <p className="text-sm font-medium mb-1">Xác nhận ảnh check-in</p>
              <p className="text-xs text-muted-foreground">
                Vé: <span className="font-mono font-semibold">{scannedTicket?.ticket_code}</span> — {scannedTicket?.user_name}
              </p>
            </div>
            <div className="aspect-[4/3] rounded-lg overflow-hidden border">
              <img src={photoPreviewUrl} alt="Preview" className="w-full h-full object-cover" />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleRetakePhoto} variant="outline" className="flex-1">
                <RotateCcw className="mr-2 h-4 w-4" />
                Chụp lại
              </Button>
              <Button
                onClick={handleConfirmCheckin}
                disabled={checkInMutation.isPending || uploading}
                className="flex-1"
              >
                {checkInMutation.isPending || uploading ? (
                  <>
                    <FancySpinner className="mr-2 h-4 w-4" />
                    Đang xử lý...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Xác nhận Check-in
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* PHASE: result - Success or error */}
        {phase === "result" && checkInResult && (
          <div className="py-4">
            <div className={`text-center space-y-4 p-4 rounded-lg ${
              checkInResult.success
                ? "bg-green-500/10 border border-green-500/20"
                : "bg-destructive/10 border border-destructive/20"
            }`}>
              {checkInResult.success ? (
                <CheckCircle className="h-16 w-16 mx-auto text-green-500" />
              ) : (
                <XCircle className="h-16 w-16 mx-auto text-destructive" />
              )}
              <p className={`text-lg font-semibold ${
                checkInResult.success ? "text-green-600 dark:text-green-400" : "text-destructive"
              }`}>
                {checkInResult.message}
              </p>
              {checkInResult.ticketInfo && (
                <div className="text-sm text-muted-foreground space-y-1">
                  <p><strong>Mã vé:</strong> {checkInResult.ticketInfo.ticket_code}</p>
                  <p><strong>Người tham dự:</strong> {checkInResult.ticketInfo.user_name}</p>
                  <p><strong>Email:</strong> {checkInResult.ticketInfo.user_email}</p>
                </div>
              )}
              {checkInResult.checkinPhotoUrl && (
                <div className="mt-3">
                  <img
                    src={checkInResult.checkinPhotoUrl}
                    alt="Check-in photo"
                    className="w-full max-w-[200px] mx-auto rounded-lg border"
                  />
                </div>
              )}
            </div>
            <Button onClick={resetAll} className="w-full mt-4" variant="outline">
              Check-in tiếp
            </Button>
          </div>
        )}

        {/* PHASE: scan - QR/Code input */}
        {phase === "scan" && (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="code" className="flex items-center gap-2">
                <Keyboard className="h-4 w-4" />
                Nhập mã
              </TabsTrigger>
              <TabsTrigger value="qr" className="flex items-center gap-2">
                <QrCode className="h-4 w-4" />
                Quét QR
              </TabsTrigger>
            </TabsList>

            <TabsContent value="code" className="mt-4">
              <form onSubmit={handleManualSearch} className="space-y-4">
                <Input
                  placeholder="Nhập mã vé (VD: ABC123)"
                  value={ticketCode}
                  onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                  className="text-center font-mono text-lg tracking-wider"
                  autoFocus
                />
                <Button type="submit" className="w-full" disabled={fetchTicketMutation.isPending}>
                  {fetchTicketMutation.isPending ? (
                    <><FancySpinner className="mr-2 h-4 w-4" />Đang tìm...</>
                  ) : (
                    <><CheckCircle className="mr-2 h-4 w-4" />Tìm kiếm vé</>
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="qr" className="mt-4">
              <div className="space-y-4">
                <div
                  id="qr-reader-checkin"
                  ref={scannerContainerRef}
                  className="w-full aspect-square bg-muted rounded-lg overflow-hidden relative [&>div]:!border-none [&_video]:!object-cover [&_#qr-shaded-region]:!border-[40px] [&_#qr-shaded-region]:!border-solid [&_#qr-shaded-region]:sm:!border-[60px] [&_#html5-qrcode-anchor-scan-type-change]:!hidden [&_#html5-qrcode-button-camera-permission]:!hidden [&_#html5-qrcode-button-camera-start]:!hidden [&_#html5-qrcode-button-camera-stop]:!hidden [&_img]:!hidden"
                />
                {isScanning ? (
                  <p className="text-center text-sm text-muted-foreground">
                    Đưa mã QR vào khung hình để quét
                  </p>
                ) : (
                  <Button onClick={startScanner} className="w-full" variant="outline">
                    <QrCode className="mr-2 h-4 w-4" />
                    Bắt đầu quét
                  </Button>
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
