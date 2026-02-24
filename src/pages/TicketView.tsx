import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Ticket, Calendar, MapPin, QrCode, ShieldAlert, Loader2, Lock, Globe, Monitor, Smartphone, Search } from "lucide-react";
import { format } from "date-fns";
import QRCode from "qrcode";
import { useDeviceInfo } from "@/hooks/useDeviceInfo";

const HEARTBEAT_INTERVAL = 8_000; // 8 seconds

const TicketView = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [searchParams] = useSearchParams();
  const viewToken = searchParams.get("token") || "";
  const deviceInfo = useDeviceInfo();

  const [ticket, setTicket] = useState<any>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [blurred, setBlurred] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval>>();
  const sessionTokenRef = useRef<string | null>(null);

  // Keep ref in sync
  useEffect(() => {
    sessionTokenRef.current = sessionToken;
  }, [sessionToken]);

  // Create session
  useEffect(() => {
    if (!ticketId || !viewToken) {
      setError("Link vé không hợp lệ");
      setLoading(false);
      return;
    }

    const createSession = async () => {
      try {
        const { data, error: fnErr } = await supabase.functions.invoke("ticket-session", {
          body: { action: "create", ticketId, viewToken },
        });

        if (fnErr) {
          // Try parsing the error body
          const body = typeof fnErr === 'object' && 'message' in fnErr ? fnErr.message : String(fnErr);
          if (body.includes("DEVICE_LOCKED") || body.includes("423")) {
            setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
          } else {
            setError("Không thể mở vé. Link có thể không hợp lệ.");
          }
          setLoading(false);
          return;
        }

        if (data?.error === "DEVICE_LOCKED") {
          setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
          setLoading(false);
          return;
        }

        if (data?.error) {
          setError(data.error);
          setLoading(false);
          return;
        }

        setTicket(data.ticket);
        setSessionToken(data.sessionToken);
        setLoading(false);
      } catch (e: any) {
        // Check if the response status indicates device locked
        if (e?.context?.status === 423 || e?.message?.includes("DEVICE_LOCKED")) {
          setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
        } else {
          setError("Đã xảy ra lỗi khi mở vé.");
        }
        setLoading(false);
      }
    };

    createSession();

    return () => {
      // Release session on unmount
      if (sessionTokenRef.current) {
        supabase.functions.invoke("ticket-session", {
          body: { action: "release", sessionToken: sessionTokenRef.current },
        });
      }
    };
  }, [ticketId, viewToken]);

  // Heartbeat
  useEffect(() => {
    if (!sessionToken) return;

    heartbeatRef.current = setInterval(async () => {
      const { data } = await supabase.functions.invoke("ticket-session", {
        body: { action: "heartbeat", sessionToken },
      });
      if (data?.error === "SESSION_EXPIRED") {
        setError("Phiên xem vé đã hết hạn. Vui lòng mở lại link.");
        setSessionToken(null);
      }
    }, HEARTBEAT_INTERVAL);

    return () => clearInterval(heartbeatRef.current);
  }, [sessionToken]);

  // Render QR
  useEffect(() => {
    if (canvasRef.current && ticket?.qr_data) {
      QRCode.toCanvas(canvasRef.current, JSON.stringify(ticket.qr_data), {
        width: 200,
        margin: 1,
        color: { dark: "#000000", light: "#ffffff" },
      });
    }
  }, [ticket]);

  // Blur on focus loss
  useEffect(() => {
    const handleBlur = () => setBlurred(true);
    const handleFocus = () => setBlurred(false);
    const handleVisibility = () => setBlurred(document.hidden);

    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Anti-copy, anti-right-click, anti-drag
  useEffect(() => {
    const preventCopy = (e: ClipboardEvent) => e.preventDefault();
    const preventContext = (e: MouseEvent) => e.preventDefault();
    const preventKeyboard = (e: KeyboardEvent) => {
      // Block Ctrl+C, Ctrl+S, Ctrl+P, PrintScreen
      if (
        (e.ctrlKey && ['c', 's', 'p', 'a'].includes(e.key.toLowerCase())) ||
        e.key === 'PrintScreen' ||
        (e.ctrlKey && e.shiftKey && ['i', 's'].includes(e.key.toLowerCase()))
      ) {
        e.preventDefault();
      }
    };
    const preventDrag = (e: DragEvent) => e.preventDefault();

    document.addEventListener("copy", preventCopy);
    document.addEventListener("contextmenu", preventContext);
    document.addEventListener("keydown", preventKeyboard);
    document.addEventListener("dragstart", preventDrag);

    return () => {
      document.removeEventListener("copy", preventCopy);
      document.removeEventListener("contextmenu", preventContext);
      document.removeEventListener("keydown", preventKeyboard);
      document.removeEventListener("dragstart", preventDrag);
    };
  }, []);

  // Release session on page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (sessionTokenRef.current) {
        // Use sendBeacon for reliable delivery on page close
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ticket-session`;
        navigator.sendBeacon(
          url,
          JSON.stringify({ action: "release", sessionToken: sessionTokenRef.current })
        );
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Đang tải vé...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 text-center space-y-4">
            {error.includes("thiết bị khác") ? (
              <Lock className="w-16 h-16 mx-auto text-destructive" />
            ) : (
              <ShieldAlert className="w-16 h-16 mx-auto text-destructive" />
            )}
            <h2 className="text-xl font-bold">Không thể xem vé</h2>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!ticket) return null;

  const eventDate = ticket.events?.event_date
    ? format(new Date(ticket.events.event_date), "dd/MM/yyyy HH:mm")
    : "";

  const qrData = typeof ticket.qr_data === 'object' ? ticket.qr_data : {};

  return (
    <div
      className="min-h-screen bg-background py-8 px-4"
      style={{ userSelect: "none", WebkitUserSelect: "none" }}
    >
      {/* Watermark overlay */}
      <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden" aria-hidden="true">
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="absolute text-foreground/[0.06] text-xs font-mono whitespace-nowrap select-none"
            style={{
              top: `${Math.floor(i / 6) * 12}%`,
              left: `${(i % 6) * 20 - 5}%`,
              transform: 'rotate(-30deg)',
            }}
          >
            {ticket.user_name} • {ticket.user_email} • IP: {deviceInfo.ip}
          </div>
        ))}
      </div>

      {/* Blur overlay when tab is not focused */}
      {blurred && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xl flex items-center justify-center">
          <div className="text-center space-y-4">
            <ShieldAlert className="w-16 h-16 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-bold">Nội dung bị ẩn</h2>
            <p className="text-muted-foreground">Quay lại tab này để xem vé</p>
          </div>
        </div>
      )}

      <div className="max-w-lg mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Ticket className="w-8 h-8 text-primary" />
            <h1 className="text-2xl font-bold">Vé sự kiện</h1>
          </div>
          <p className="text-sm text-muted-foreground flex items-center justify-center gap-1">
            <Lock className="w-3 h-3" />
            Trang bảo mật - Chỉ xem được trên 1 thiết bị
          </p>
        </div>

        {/* Ticket Card */}
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-primary/20 to-primary/5 p-6">
            <h2 className="text-2xl font-bold">{ticket.events?.title}</h2>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
              {eventDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {eventDate}
                </span>
              )}
              {ticket.events?.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {ticket.events.location}
                </span>
              )}
            </div>
            {ticket.is_checked_in && (
              <Badge className="mt-3 bg-green-500">Đã check-in</Badge>
            )}
          </div>

          <CardContent className="pt-6 space-y-6">
            {/* Ticket code */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Mã vé</p>
                <p className="text-4xl font-bold font-mono text-primary tracking-wider mt-1">
                  {ticket.ticket_code}
                </p>
              </div>
              <div className="text-xs space-y-1.5 text-muted-foreground bg-muted/50 rounded-lg p-3 sm:max-w-[200px]">
                <div className="flex items-center gap-1.5">
                  <Globe className="w-3 h-3 flex-shrink-0" />
                  <span className="break-all">IP: {deviceInfo.ip}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 flex-shrink-0" />
                  <span>{deviceInfo.location}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Search className="w-3 h-3 flex-shrink-0" />
                  <span>{deviceInfo.browser}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {deviceInfo.deviceType === "Điện thoại" ? (
                    <Smartphone className="w-3 h-3 flex-shrink-0" />
                  ) : (
                    <Monitor className="w-3 h-3 flex-shrink-0" />
                  )}
                  <span>{deviceInfo.deviceType}</span>
                </div>
              </div>
            </div>

            {/* User info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Người mua</p>
                <p className="font-medium">{ticket.user_name}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="text-sm">{ticket.user_email}</p>
              </div>
            </div>

            {/* Ticket number */}
            {qrData.ticketNumber && (
              <div>
                <p className="text-sm text-muted-foreground">Số vé</p>
                <p className="font-semibold">
                  {qrData.ticketNumber} / {qrData.totalTickets}
                </p>
              </div>
            )}

            {/* QR Code */}
            <div className="flex flex-col items-center pt-4 border-t">
              <div className="p-4 bg-white rounded-lg border-2 border-border">
                <canvas
                  ref={canvasRef}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ pointerEvents: "none" }}
                />
              </div>
              <p className="text-sm text-muted-foreground mt-3 flex items-center gap-1">
                <QrCode className="w-4 h-4" />
                Quét mã để check-in
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Vé này chỉ có thể xem trên 1 thiết bị tại cùng 1 thời điểm.
          <br />
          Đóng tab này trước khi mở trên thiết bị khác.
        </p>
      </div>
    </div>
  );
};

export default TicketView;
