import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Ticket, Calendar, MapPin, QrCode, ShieldAlert, Lock, Globe, Monitor, Smartphone, Search, User, Mail, Hash, Eye } from "lucide-react";
import { format } from "date-fns";
import QRCode from "qrcode";
import { useDeviceInfo } from "@/hooks/useDeviceInfo";

import { FancySpinner } from "@/components/FancySpinner";
const HEARTBEAT_INTERVAL = 8_000;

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
  const [showDetails, setShowDetails] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval>>();
  const sessionTokenRef = useRef<string | null>(null);

  useEffect(() => { sessionTokenRef.current = sessionToken; }, [sessionToken]);

  // Create session
  useEffect(() => {
    if (!ticketId || !viewToken) { setError("Link vé không hợp lệ"); setLoading(false); return; }

    const createSession = async () => {
      try {
        const res = await supabase.functions.invoke("ticket-session", {
          body: { action: "create", ticketId, viewToken },
        });
        
        // Handle FunctionsHttpError - try to extract actual error body
        if (res.error) {
          let errorBody = '';
          try {
            // FunctionsHttpError has context (Response) with actual body
            if (res.error.context && typeof res.error.context.json === 'function') {
              const errJson = await res.error.context.json();
              errorBody = errJson?.error || errJson?.message || '';
            } else {
              errorBody = typeof res.error === 'object' && 'message' in res.error ? res.error.message : String(res.error);
            }
          } catch {
            errorBody = String(res.error);
          }
          
          if (errorBody.includes("DEVICE_LOCKED") || String(res.error).includes("423")) {
            setError("Vé đang được xem trên thiết bị khác. Vui lòng đóng trên thiết bị đó trước.");
          } else {
            setError("Không thể mở vé. Link có thể không hợp lệ.");
          }
          setLoading(false);
          return;
        }
        
        const data = res.data;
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
        console.error('ticket-session create error:', e);
        setError("Đã xảy ra lỗi khi mở vé. Vui lòng thử lại.");
        setLoading(false);
      }
    };
    createSession();
    return () => {
      if (sessionTokenRef.current) {
        supabase.functions.invoke("ticket-session", { body: { action: "release", sessionToken: sessionTokenRef.current } });
      }
    };
  }, [ticketId, viewToken]);

  // Heartbeat
  useEffect(() => {
    if (!sessionToken) return;
    heartbeatRef.current = setInterval(async () => {
      const { data } = await supabase.functions.invoke("ticket-session", { body: { action: "heartbeat", sessionToken } });
      if (data?.error === "SESSION_EXPIRED") { setError("Phiên xem vé đã hết hạn."); setSessionToken(null); }
    }, HEARTBEAT_INTERVAL);
    return () => clearInterval(heartbeatRef.current);
  }, [sessionToken]);

  // QR
  useEffect(() => {
    if (canvasRef.current && ticket?.qr_data && showDetails) {
      QRCode.toCanvas(canvasRef.current, JSON.stringify(ticket.qr_data), { width: 180, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
    }
  }, [ticket, showDetails]);

  // Blur on focus loss
  useEffect(() => {
    const handleBlur = () => setBlurred(true);
    const handleFocus = () => setBlurred(false);
    const handleVisibility = () => setBlurred(document.hidden);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => { window.removeEventListener("blur", handleBlur); window.removeEventListener("focus", handleFocus); document.removeEventListener("visibilitychange", handleVisibility); };
  }, []);

  // Anti-copy
  useEffect(() => {
    const preventCopy = (e: ClipboardEvent) => e.preventDefault();
    const preventContext = (e: MouseEvent) => e.preventDefault();
    const preventKeyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey && ['c', 's', 'p', 'a'].includes(e.key.toLowerCase())) || e.key === 'PrintScreen' || (e.ctrlKey && e.shiftKey && ['i', 's'].includes(e.key.toLowerCase()))) e.preventDefault();
    };
    const preventDrag = (e: DragEvent) => e.preventDefault();
    document.addEventListener("copy", preventCopy); document.addEventListener("contextmenu", preventContext);
    document.addEventListener("keydown", preventKeyboard); document.addEventListener("dragstart", preventDrag);
    return () => { document.removeEventListener("copy", preventCopy); document.removeEventListener("contextmenu", preventContext); document.removeEventListener("keydown", preventKeyboard); document.removeEventListener("dragstart", preventDrag); };
  }, []);

  // Release on unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (sessionTokenRef.current) {
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ticket-session`;
        const body = JSON.stringify({ action: "release", sessionToken: sessionTokenRef.current });
        // Use fetch with keepalive instead of sendBeacon to include required headers
        fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body,
          keepalive: true,
        }).catch(() => {});
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
        <div className="text-center space-y-4">
          <FancySpinner className="w-10 h-10 mx-auto text-pink-400" />
          <p className="text-gray-400 text-sm">Đang tải vé...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 px-4">
        <div className="max-w-sm w-full bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 text-center space-y-4">
          {error.includes("thiết bị khác") ? <Lock className="w-14 h-14 mx-auto text-red-400" /> : <ShieldAlert className="w-14 h-14 mx-auto text-red-400" />}
          <h2 className="text-lg font-bold text-gray-100">Không thể xem vé</h2>
          <p className="text-sm text-gray-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!ticket) return null;

  const eventDate = ticket.events?.event_date ? format(new Date(ticket.events.event_date), "dd/MM/yyyy HH:mm") : "";
  const qrData = typeof ticket.qr_data === 'object' ? ticket.qr_data : {};

  // Ticket code color: custom tier color > FPT orange > default pink
  const tierColor: string | undefined = ticket.tier_background_color;
  const codeColor = tierColor || (ticket.is_fpt_student ? "#fb923c" : undefined);


  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 overflow-y-auto scrollbar-none" style={{ userSelect: "none", WebkitUserSelect: "none" }}>
      <div className="min-h-full py-6 px-4">
      {/* Watermark */}
      <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden" aria-hidden="true">
        {Array.from({ length: 60 }).map((_, i) => (
          <div key={i} className="absolute text-white/[0.04] text-xs font-mono whitespace-nowrap select-none"
            style={{ top: `${Math.floor(i / 6) * 12}%`, left: `${(i % 6) * 20 - 5}%`, transform: 'rotate(-30deg)' }}>
            {ticket.user_name} • {ticket.user_email} • IP: {deviceInfo.ip}
          </div>
        ))}
      </div>

      {/* Blur overlay */}
      {blurred && (
        <div className="fixed inset-0 z-50 bg-gray-950/90 backdrop-blur-xl flex items-center justify-center">
          <div className="text-center space-y-4">
            <ShieldAlert className="w-14 h-14 mx-auto text-gray-500" />
            <h2 className="text-lg font-bold text-gray-200">Nội dung bị ẩn</h2>
            <p className="text-sm text-gray-500">Quay lại tab này để xem vé</p>
          </div>
        </div>
      )}

      <div className="max-w-md mx-auto space-y-5">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-2">
            <Ticket className="w-6 h-6 text-pink-400" />
            <h1 className="text-xl font-bold text-gray-100">Vé sự kiện</h1>
            {ticket.is_kiosk && (
              <Badge className="bg-amber-500/90 text-amber-950 border-0 font-bold tracking-wider">
                KIOSK
              </Badge>
            )}
          </div>
          <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
            <Lock className="w-3 h-3" /> Bảo mật - Chỉ xem được trên 1 thiết bị
          </p>
        </div>

        {/* Ticket template image */}
        {(ticket.ticket_image_url || ticket.events?.ticket_template_signed_url) && (
          <div className="rounded-2xl overflow-hidden border border-gray-800 shadow-2xl shadow-pink-500/5 relative">
            <img
              src={ticket.ticket_image_url || ticket.events.ticket_template_signed_url}
              alt="Vé sự kiện"
              className="w-full h-auto"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
              style={{ pointerEvents: "none" }}
            />
            {!showDetails && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-gray-950/90 to-transparent pt-16 pb-4 px-4 flex justify-center">
                <button
                  onClick={() => setShowDetails(true)}
                  className="flex items-center gap-2 px-6 py-3 bg-pink-500/90 hover:bg-pink-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-pink-500/20 backdrop-blur-sm"
                >
                  <Eye className="w-4 h-4" />
                  Xem thông tin vé
                </button>
              </div>
            )}
          </div>
        )}

        {/* Show details button if no template image */}
        {!(ticket.ticket_image_url || ticket.events?.ticket_template_signed_url) && !showDetails && (
          <div className="flex justify-center">
            <button
              onClick={() => setShowDetails(true)}
              className="flex items-center gap-2 px-6 py-3 bg-pink-500/90 hover:bg-pink-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-pink-500/20"
            >
              <Eye className="w-4 h-4" />
              Xem thông tin vé
            </button>
          </div>
        )}

        {/* Main ticket card - only show when details revealed */}
        {showDetails && (
        <div className="bg-gray-900/70 backdrop-blur-xl border border-gray-800 rounded-2xl overflow-hidden">
          {/* Event header */}
          <div className="bg-gradient-to-r from-pink-500/15 to-purple-500/10 border-b border-gray-800 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-gray-100">{ticket.events?.title}</h2>
              {ticket.is_checked_in && <Badge className="bg-green-500/20 text-green-400 border border-green-500/30 text-[10px] shrink-0">Đã check-in</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-400">
              {eventDate && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{eventDate}</span>}
              {ticket.events?.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{ticket.events.location}</span>}
            </div>
            {ticket.events?.tier_name && (
              <div className="mt-3">
                <Badge
                  className="text-[10px] border font-semibold"
                  style={tierColor ? {
                    backgroundColor: `${tierColor}33`,
                    borderColor: `${tierColor}80`,
                    color: tierColor,
                  } : undefined}
                >
                  🎫 {ticket.events.tier_name}
                </Badge>
              </div>
            )}
          </div>

          {/* Ticket code */}
          <div className="p-5 border-b border-gray-800">
            <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Mã vé</p>
            <p className={`text-3xl font-bold font-mono tracking-widest ${codeColor ? "" : "text-pink-400"}`} style={codeColor ? { color: codeColor } : undefined}>{ticket.ticket_code}</p>
          </div>

          {/* Info grid */}
          <div className="p-5 grid grid-cols-2 gap-4 border-b border-gray-800">
            <div className="space-y-0.5">
              <p className="text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1"><User className="w-3 h-3" />Người mua</p>
              <p className="text-sm font-medium text-gray-200">{ticket.user_name}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1"><Mail className="w-3 h-3" />Email</p>
              <p className="text-sm text-gray-300 break-all">{ticket.user_email}</p>
            </div>
            {qrData.ticketNumber && (
              <div className="space-y-0.5">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1"><Hash className="w-3 h-3" />Số vé</p>
                <p className="text-sm font-semibold text-gray-200">{qrData.ticketNumber} / {qrData.totalTickets}</p>
              </div>
            )}
          </div>

          {/* QR Code */}
          <div className="p-5 flex flex-col items-center space-y-3">
            <div className="p-3 bg-white rounded-xl shadow-lg">
              <canvas ref={canvasRef} onContextMenu={(e) => e.preventDefault()} style={{ pointerEvents: "none" }} />
            </div>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" /> Quét mã để check-in
            </p>
          </div>
        </div>
        )}

        {/* Device info & footer - only when details shown */}
        {showDetails && (
        <>
        <div className="bg-gray-900/50 border border-gray-800/60 rounded-xl p-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-gray-500 justify-center">
          <span className="flex items-center gap-1"><Globe className="w-3 h-3" />IP: {deviceInfo.ip}</span>
          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{deviceInfo.location}</span>
          <span className="flex items-center gap-1"><Search className="w-3 h-3" />{deviceInfo.browser}</span>
          <span className="flex items-center gap-1">
            {deviceInfo.deviceType === "Điện thoại" ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
            {deviceInfo.deviceType}
          </span>
        </div>

        <p className="text-center text-[11px] text-gray-600">
          Vé này chỉ có thể xem trên 1 thiết bị tại cùng 1 thời điểm.<br />Đóng tab này trước khi mở trên thiết bị khác.
        </p>
        </>
        )}
      </div>
      </div>
    </div>
  );
};

export default TicketView;
