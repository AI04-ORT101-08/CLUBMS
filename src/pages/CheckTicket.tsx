import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ticket, Calendar, MapPin, QrCode, ShieldAlert, Lock, Search, ArrowLeft, Mail, Phone, Hash, Globe, Monitor, Smartphone, GraduationCap, Eye } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import { useDeviceInfo } from "@/hooks/useDeviceInfo";

import { FancySpinner } from "@/components/FancySpinner";
const HEARTBEAT_INTERVAL = 8_000;

type SearchMode = "code" | "email" | "phone";

interface TicketResult {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  is_checked_in: boolean;
  checked_in_at: string | null;
  event_id: string;
  events: { title: string; event_date: string; location: string | null } | null;
}

const CheckTicket = () => {
  const navigate = useNavigate();
  const deviceInfo = useDeviceInfo();
  const [searchMode, setSearchMode] = useState<SearchMode>("code");
  const [searchInput, setSearchInput] = useState("");
  const [ticket, setTicket] = useState<any>(null);
  const [ticketList, setTicketList] = useState<TicketResult[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const [phase, setPhase] = useState<"input" | "list" | "viewing">("input");
  const [showDetails, setShowDetails] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval>>();
  const sessionTokenRef = useRef<string | null>(null);

  useEffect(() => {
    sessionTokenRef.current = sessionToken;
  }, [sessionToken]);

  // Search by code
  const handleCodeLookup = async () => {
    const code = searchInput.trim().toUpperCase();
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
    } catch {
      setError("Đã xảy ra lỗi. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  // Search by email or phone
  const handleContactSearch = async () => {
    const query = searchInput.trim();
    if (!query || query.length < 3) {
      setError("Vui lòng nhập ít nhất 3 ký tự.");
      return;
    }
    setLoading(true);
    setError(null);
    setTicketList([]);

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ticket-session", {
        body: { action: "search", query },
      });

      if (fnErr) {
        setError("Đã xảy ra lỗi. Vui lòng thử lại.");
        setLoading(false);
        return;
      }

      if (!data?.tickets || data.tickets.length === 0) {
        setError(searchMode === "email" 
          ? "Không tìm thấy vé nào với email này." 
          : "Không tìm thấy vé nào với số điện thoại này.");
        setLoading(false);
        return;
      }

      if (data.tickets.length === 1) {
        // Single ticket - go directly to view
        await openTicketById(data.tickets[0].id);
      } else {
        setTicketList(data.tickets);
        setPhase("list");
      }
    } catch {
      setError("Đã xảy ra lỗi. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  // Open a specific ticket by ID
  const openTicketById = async (ticketId: string) => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ticket-session", {
        body: { action: "create_by_id", selectedTicketId: ticketId },
      });

      if (fnErr) {
        const body = typeof fnErr === "object" && "message" in fnErr ? fnErr.message : String(fnErr);
        if (body.includes("DEVICE_LOCKED") || body.includes("423")) {
          setError("Vé đang được xem trên thiết bị khác.");
        } else {
          setError("Đã xảy ra lỗi. Vui lòng thử lại.");
        }
        setLoading(false);
        return;
      }

      if (data?.error === "DEVICE_LOCKED") {
        setError("Vé đang được xem trên thiết bị khác.");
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
    } catch {
      setError("Đã xảy ra lỗi. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (searchMode === "code") {
      handleCodeLookup();
    } else {
      handleContactSearch();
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
    if (canvasRef.current && ticket?.qr_data && showDetails) {
      QRCode.toCanvas(canvasRef.current, JSON.stringify(ticket.qr_data), {
        width: 200,
        margin: 1,
        color: { dark: "#000000", light: "#ffffff" },
      });
    }
  }, [ticket, showDetails]);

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
    (window as any).noPrint = true;
    (window as any).noCopy = true;
    (window as any).noScreenshot = true;
    (window as any).autoBlur = false;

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
    setShowDetails(false);
    if (phase === "viewing" && ticketList.length > 0) {
      setPhase("list");
    } else {
      setPhase("input");
      setTicketList([]);
    }
  };

  const handleBackToInput = () => {
    setTicketList([]);
    setError(null);
    setPhase("input");
  };

  const searchModes: { mode: SearchMode; label: string; icon: React.ReactNode; placeholder: string }[] = [
    { mode: "code", label: "Mã vé", icon: <Hash className="w-4 h-4" />, placeholder: "VD: FLK4902" },
    { mode: "email", label: "Email", icon: <Mail className="w-4 h-4" />, placeholder: "VD: email@example.com" },
    { mode: "phone", label: "SĐT", icon: <Phone className="w-4 h-4" />, placeholder: "VD: 0901234567" },
  ];

  // INPUT PHASE
  if (phase === "input") {
    return (
      <div className="fixed inset-0 flex items-center justify-center px-4 py-8 overflow-hidden">
        <div className="max-w-md w-full space-y-6 max-h-full overflow-y-auto scrollbar-none">
          <div className="text-center space-y-2">
            <Ticket className="w-12 h-12 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">Kiểm tra vé</h1>
            <p className="text-sm text-muted-foreground">Nhập mã vé, email hoặc số điện thoại để tra cứu</p>
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              {/* Search mode tabs */}
              <div className="flex gap-1 p-1 rounded-lg bg-muted">
                {searchModes.map(({ mode, label, icon }) => (
                  <button
                    key={mode}
                    onClick={() => { setSearchMode(mode); setSearchInput(""); setError(null); }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                      searchMode === mode
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    }`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {searchModes.find(m => m.mode === searchMode)?.label}
                </label>
                <div className="flex gap-2">
                  <Input
                    placeholder={searchModes.find(m => m.mode === searchMode)?.placeholder}
                    value={searchInput}
                    onChange={(e) => setSearchInput(
                      searchMode === "code" ? e.target.value.toUpperCase() : e.target.value
                    )}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    className={`text-lg tracking-wider ${searchMode === "code" ? "font-mono uppercase" : ""}`}
                    autoFocus
                    type={searchMode === "email" ? "email" : searchMode === "phone" ? "tel" : "text"}
                  />
                  <Button onClick={handleSearch} disabled={loading || !searchInput.trim()}>
                    {loading ? <FancySpinner className="h-4 w-4" /> : <Search className="h-4 w-4" />}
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
            <Button variant="ghost" onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // LIST PHASE - show multiple tickets
  if (phase === "list") {
    return (
      <div className="fixed inset-0 flex items-center justify-center px-4 py-8 overflow-hidden">
        <div className="max-w-lg w-full space-y-6 max-h-full overflow-y-auto scrollbar-none">
          <div className="text-center space-y-2">
            <Ticket className="w-12 h-12 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">Kết quả tra cứu</h1>
            <p className="text-sm text-muted-foreground">
              Tìm thấy {ticketList.length} vé
            </p>
          </div>

          <div className="space-y-3">
            {ticketList.map((t) => {
              const eventDate = t.events?.event_date
                ? format(new Date(t.events.event_date), "dd/MM/yyyy HH:mm")
                : "";
              return (
                <Card
                  key={t.id}
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => openTicketById(t.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="font-bold text-lg font-mono text-primary tracking-wider">
                          {t.ticket_code}
                        </p>
                        <p className="font-medium text-sm truncate">{t.events?.title}</p>
                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                          {eventDate && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {eventDate}
                            </span>
                          )}
                          {t.events?.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {t.events.location}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{t.user_name} • {t.user_email}</p>
                      </div>
                      <div className="flex-shrink-0 space-y-1 flex flex-col items-end">
                        {(t as any).tier_name && (() => {
                          const tColor = (t as any).tier_background_color;
                          return (
                            <Badge
                              className="text-xs border font-semibold"
                              style={tColor ? {
                                backgroundColor: `${tColor}33`,
                                borderColor: `${tColor}80`,
                                color: tColor,
                              } : undefined}
                            >
                              🎫 {(t as any).tier_name}
                            </Badge>
                          );
                        })()}
                        {(t as any).is_fpt_student && (
                          <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-xs">
                            <GraduationCap className="w-3 h-3 mr-1" /> SV FPT
                          </Badge>
                        )}
                        {(t as any).is_kiosk && (
                          <Badge className="bg-amber-500/90 text-amber-950 border-0 text-xs font-bold tracking-wider">
                            KIOSK
                          </Badge>
                        )}
                        {t.is_checked_in ? (
                          <Badge className="bg-green-500 text-xs">Đã check-in</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">Chưa check-in</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive text-center">
              {error}
            </div>
          )}

          {loading && (
            <div className="flex justify-center">
              <FancySpinner className="h-6 w-6 text-primary" />
            </div>
          )}

          <div className="text-center">
            <Button variant="ghost" onClick={handleBackToInput} className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Tra cứu lại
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

  // Ticket code color: custom tier color > FPT orange > default pink
  const tierColor: string | undefined = (ticket as any).tier_background_color;
  const codeColor = tierColor || ((ticket as any).is_fpt_student ? "#fb923c" : undefined);

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 overflow-y-auto scrollbar-none" style={{ userSelect: "none", WebkitUserSelect: "none" }}>
      <div className="min-h-full py-6 px-4 relative">
      {/* Watermark overlay */}
      <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden" aria-hidden="true">
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="absolute text-white/[0.04] text-xs font-mono whitespace-nowrap select-none"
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
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={handleBack} className="text-gray-400 hover:text-white">
            <ArrowLeft className="h-4 w-4 mr-2" />
            {ticketList.length > 0 ? "Danh sách vé" : "Tra cứu lại"}
          </Button>
          <p className="text-xs text-gray-500 flex items-center gap-1">
            <Lock className="w-3 h-3" /> Bảo mật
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

        {/* Main ticket card - only when details revealed */}
        {showDetails && (
        <>
        <div className="bg-gray-900/70 backdrop-blur-xl border border-gray-800 rounded-2xl overflow-hidden">
          {/* Event header */}
          <div className="bg-gradient-to-r from-pink-500/15 to-purple-500/10 border-b border-gray-800 p-5">
            <h2 className="text-lg font-bold text-gray-100">{ticket.events?.title}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-400">
              {eventDate && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{eventDate}</span>}
              {ticket.events?.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{ticket.events.location}</span>}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {ticket.events?.tier_name && (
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
              )}
              {ticket.is_checked_in && (
                <>
                  <Badge className="bg-green-500/20 text-green-400 border border-green-500/30 text-[10px]">Đã check-in</Badge>
                  {ticket.checked_in_at && (
                    <span className="text-[10px] text-gray-500">Lúc: {format(new Date(ticket.checked_in_at), "dd/MM/yyyy HH:mm")}</span>
                  )}
                </>
              )}
              {ticket.is_fpt_student && (
                <Badge className="bg-orange-500/20 text-orange-400 border border-orange-500/30 text-[10px]">
                  <GraduationCap className="w-3 h-3 mr-1" /> SV FPT
                </Badge>
              )}
            </div>
          </div>

          {/* Ticket code */}
          <div className="p-5 border-b border-gray-800 flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex-1">
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Mã vé</p>
              <p className={`text-3xl font-bold font-mono tracking-widest ${codeColor ? "" : "text-pink-400"}`} style={codeColor ? { color: codeColor } : undefined}>{ticket.ticket_code}</p>
            </div>
            <div className="text-[11px] space-y-1.5 text-gray-500 bg-gray-800/50 rounded-lg p-3 sm:max-w-[200px]">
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
                {deviceInfo.deviceType === "Điện thoại" ? <Smartphone className="w-3 h-3 flex-shrink-0" /> : <Monitor className="w-3 h-3 flex-shrink-0" />}
                <span>{deviceInfo.deviceType}</span>
              </div>
            </div>
          </div>

          {/* Info grid */}
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-gray-800">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500">Người mua</p>
              <p className="text-sm font-medium text-gray-200">{ticket.user_name}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">Email</p>
              <p className="text-sm text-gray-300 break-all">{ticket.user_email}</p>
            </div>
          </div>

          {qrData.ticketNumber && (
            <div className="px-5 py-3 border-b border-gray-800">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">Số vé</p>
              <p className="text-sm font-semibold text-gray-200">{qrData.ticketNumber} / {qrData.totalTickets}</p>
            </div>
          )}

          {/* Check-in photo */}
          {ticket.is_checked_in && ticket.checkin_photo_url && (
            <div className="p-5 border-b border-gray-800">
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-3">📸 Ảnh check-in</p>
              <img
                src={ticket.checkin_photo_url}
                alt="Check-in photo"
                className="w-full rounded-xl border border-gray-700"
                onContextMenu={(e) => e.preventDefault()}
                draggable={false}
                style={{ pointerEvents: "none" }}
              />
            </div>
          )}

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

        <p className="text-center text-[11px] text-gray-600">
          Vé này chỉ có thể xem trên 1 thiết bị tại cùng 1 thời điểm.<br />Đóng trang này trước khi mở trên thiết bị khác.
        </p>
        </>
        )}
      </div>
      </div>
    </div>
  );
};

export default CheckTicket;
