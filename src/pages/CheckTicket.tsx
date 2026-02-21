import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ticket, Calendar, MapPin, QrCode, ShieldAlert, Loader2, Lock, Search, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";

const HEARTBEAT_INTERVAL = 8_000;

const CheckTicket = () => {
  const navigate = useNavigate();
  const [ticketCode, setTicketCode] = useState("");
  const [ticket, setTicket] = useState<any>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const [phase, setPhase] = useState<"input" | "viewing">("input");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval>>();
  const sessionTokenRef = useRef<string | null>(null);

  useEffect(() => {
    sessionTokenRef.current = sessionToken;
  }, [sessionToken]);

  const handleLookup = async () => {
    const code = ticketCode.trim().toUpperCase();
    if (!code) return;

    setLoading(true);
    setError(null);

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ticket-session", {
        body: { action: "create_by_code", ticketCode: code },
      });

      if (fnErr) {
        const body = typeof fnErr === "object" && "message" in fnErr ? fnErr.message : String(fnErr);
        if (body.includes("DEVICE_LOCKED") || body.includes("423")) {
          setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
        } else if (body.includes("NOT_FOUND") || body.includes("404")) {
          setError("Không tìm thấy vé với mã này.");
        } else {
          setError("Đã xảy ra lỗi. Vui lòng thử lại.");
        }
        setLoading(false);
        return;
      }

      if (data?.error === "DEVICE_LOCKED") {
        setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
        setLoading(false);
        return;
      }

      if (data?.error === "NOT_FOUND") {
        setError("Không tìm thấy vé với mã này.");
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
      setPhase("viewing");
      setLoading(false);
    } catch (e: any) {
      if (e?.context?.status === 423) {
        setError("Vé đang được xem trên thiết bị khác.");
      } else {
        setError("Đã xảy ra lỗi. Vui lòng thử lại.");
      }
      setLoading(false);
    }
  };

  // Heartbeat
  useEffect(() => {
    if (!sessionToken) return;
    heartbeatRef.current = setInterval(async () => {
      const token = sessionTokenRef.current;
      if (!token) {
        clearInterval(heartbeatRef.current);
        return;
      }
      const { data } = await supabase.functions.invoke("ticket-session", {
        body: { action: "heartbeat", sessionToken: token },
      });
      if (data?.error === "SESSION_EXPIRED") {
        clearInterval(heartbeatRef.current);
        setError("Phiên xem vé đã hết hạn. Vui lòng tra cứu lại.");
        setSessionToken(null);
        setPhase("input");
        setTicket(null);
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
    if (phase !== "viewing") return;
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
  }, [phase]);

  // Anti-copy + NoPrint.js
  useEffect(() => {
    if (phase !== "viewing") return;

    // Load NoPrint.js
    (window as any).noPrint = true;
    (window as any).noCopy = true;
    (window as any).noScreenshot = true;
    (window as any).autoBlur = false; // we handle blur ourselves

    const script = document.createElement("script");
    script.src = "/noprint.js";
    script.type = "text/javascript";
    document.body.appendChild(script);

    const preventCopy = (e: ClipboardEvent) => e.preventDefault();
    const preventContext = (e: MouseEvent) => e.preventDefault();
    const preventKeyboard = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey && ["c", "s", "p", "a"].includes(e.key.toLowerCase())) ||
        e.key === "PrintScreen" ||
        (e.ctrlKey && e.shiftKey && ["i", "s"].includes(e.key.toLowerCase()))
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
      document.body.removeChild(script);
      delete (window as any).noPrint;
      delete (window as any).noCopy;
      delete (window as any).noScreenshot;
      delete (window as any).autoBlur;
    };
  }, [phase]);

  // Release session on unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (sessionTokenRef.current) {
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

  // Release on unmount
  useEffect(() => {
    return () => {
      if (sessionTokenRef.current) {
        supabase.functions.invoke("ticket-session", {
          body: { action: "release", sessionToken: sessionTokenRef.current },
        });
      }
    };
  }, []);

  const handleBack = () => {
    if (phase === "viewing" && sessionTokenRef.current) {
      supabase.functions.invoke("ticket-session", {
        body: { action: "release", sessionToken: sessionTokenRef.current },
      });
      setSessionToken(null);
    }
    setTicket(null);
    setError(null);
    setPhase("input");
  };

  // INPUT PHASE
  if (phase === "input") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <div className="max-w-md w-full space-y-6">
          <div className="text-center space-y-2">
            <Ticket className="w-12 h-12 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-white">Kiểm tra vé</h1>
            <p className="text-sm text-white/60">Nhập mã vé để xem thông tin và xác nhận vé</p>
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Mã vé</label>
                <div className="flex gap-2">
                  <Input
                    placeholder="VD: FLK4902"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === "Enter" && handleLookup()}
                    className="font-mono text-lg tracking-wider uppercase"
                    autoFocus
                  />
                  <Button onClick={handleLookup} disabled={loading || !ticketCode.trim()}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="text-center">
            <Button variant="ghost" onClick={() => navigate("/")} className="text-white/60 hover:text-white">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // VIEWING PHASE
  if (!ticket) return null;

  const eventDate = ticket.events?.event_date
    ? format(new Date(ticket.events.event_date), "dd/MM/yyyy HH:mm")
    : "";
  const qrData = typeof ticket.qr_data === "object" ? ticket.qr_data : {};

  return (
    <div className="min-h-screen py-8 px-4 relative" style={{ userSelect: "none", WebkitUserSelect: "none" }}>
      {/* Watermark overlay */}
      <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden" aria-hidden="true">
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="absolute text-white/[0.06] text-xs font-mono whitespace-nowrap select-none"
            style={{
              top: `${Math.floor(i / 6) * 12}%`,
              left: `${(i % 6) * 20 - 5}%`,
              transform: 'rotate(-30deg)',
            }}
          >
            {ticket.user_name} • {ticket.user_email}
          </div>
        ))}
      </div>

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
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={handleBack} className="text-white/60 hover:text-white">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Tra cứu lại
          </Button>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Lock className="w-3 h-3" />
            Bảo mật
          </p>
        </div>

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
            {ticket.is_checked_in && <Badge className="mt-3 bg-green-500">Đã check-in</Badge>}
          </div>

          <CardContent className="pt-6 space-y-6">
            <div>
              <p className="text-sm text-muted-foreground">Mã vé</p>
              <p className="text-4xl font-bold font-mono text-primary tracking-wider mt-1">
                {ticket.ticket_code}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Người mua</p>
                <p className="font-medium">{ticket.user_name}</p>
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="text-sm break-all">{ticket.user_email}</p>
              </div>
            </div>

            {qrData.ticketNumber && (
              <div>
                <p className="text-sm text-muted-foreground">Số vé</p>
                <p className="font-semibold">
                  {qrData.ticketNumber} / {qrData.totalTickets}
                </p>
              </div>
            )}

            {/* Ticket image */}
            {ticket.ticket_image_url && (
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-3">Ảnh vé</p>
                <img
                  src={`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/ticket-templates/${ticket.ticket_image_url}`}
                  alt="Ticket"
                  className="w-full rounded-lg"
                  onContextMenu={(e) => e.preventDefault()}
                  draggable={false}
                  style={{ pointerEvents: "none" }}
                />
              </div>
            )}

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
          Đóng trang này trước khi mở trên thiết bị khác.
        </p>
      </div>
    </div>
  );
};

export default CheckTicket;
