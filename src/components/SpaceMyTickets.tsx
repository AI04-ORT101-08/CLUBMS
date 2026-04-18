import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Ticket, Calendar, MapPin, Loader2, ArrowLeft, ChevronRight, QrCode, User, Mail, Hash } from "lucide-react";
import { format } from "date-fns";
import QRCode from "qrcode";

interface SpaceMyTicketsProps {
  isDark: boolean;
}

interface TicketData {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  is_checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
  view_token: string | null;
  ticket_image_url: string | null;
  qr_data: {
    ticketCode: string;
    eventTitle: string;
    userName: string;
    userEmail: string;
    ticketNumber: number;
    totalTickets: number;
  };
  events: {
    title: string;
    event_date: string;
    location: string | null;
    ticket_template_url: string | null;
  };
  templateSignedUrl?: string | null;
}

const TicketQR = ({ qrData }: { qrData: any }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, JSON.stringify(qrData), { width: 160, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
    }
  }, [qrData]);
  return <canvas ref={canvasRef} />;
};

const SpaceMyTickets = ({ isDark }: SpaceMyTicketsProps) => {
  const { user } = useAuth();
  const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["space-my-tickets", user?.id, user?.email],
    queryFn: async () => {
      // Lấy vé khớp user_id HOẶC email (vé thủ công có thể chưa được gán user_id)
      const userEmail = user!.email ?? "";
      const { data, error } = await supabase
        .from("tickets")
        .select("id, user_id, ticket_code, user_name, user_email, is_checked_in, checked_in_at, created_at, view_token, ticket_image_url, qr_data, events(title, event_date, location, ticket_template_url)")
        .or(`user_id.eq.${user!.id}${userEmail ? `,user_email.eq.${userEmail}` : ""}`)
        .order("created_at", { ascending: false });
      if (error) throw error;

      // Tự động gán user_id cho vé thủ công khớp email để các lần sau truy vấn nhanh hơn
      const orphanIds = (data ?? []).filter((t: any) => !t.user_id && t.user_email === userEmail).map((t: any) => t.id);
      if (orphanIds.length > 0) {
        await supabase.from("tickets").update({ user_id: user!.id }).in("id", orphanIds);
      }

      // Generate signed URLs for templates
      const tickets = data?.map(t => ({ ...t, qr_data: t.qr_data as any })) as unknown as TicketData[];
      if (tickets) {
        for (const t of tickets) {
          if (t.events?.ticket_template_url) {
            const { data: signedData } = await supabase.storage
              .from("ticket-templates")
              .createSignedUrl(t.events.ticket_template_url, 3600);
            t.templateSignedUrl = signedData?.signedUrl || null;
          }
        }
      }
      return tickets;
    },
    enabled: !!user,
  });

  // ─── Ticket detail view ───
  if (selectedTicket) {
    return (
      <div className="px-4 py-3 space-y-4 animate-[slideUp_0.3s_ease-out]">
        <button onClick={() => setSelectedTicket(null)} className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-pink-400" : "text-pink-500"}`}>
          <ArrowLeft className="h-4 w-4" /> Quay lại danh sách
        </button>

        {/* Ticket template image */}
        {(selectedTicket.ticket_image_url || selectedTicket.templateSignedUrl) && (
          <div className={`rounded-xl overflow-hidden border ${isDark ? "border-gray-800" : "border-pink-100"} shadow-lg`}>
            <img
              src={selectedTicket.ticket_image_url || selectedTicket.templateSignedUrl!}
              alt="Vé sự kiện"
              className="w-full h-auto"
              draggable={false}
            />
          </div>
        )}

        {/* Event info + status */}
        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          <div className={`px-4 py-3 ${isDark ? "bg-gradient-to-r from-pink-500/10 to-purple-500/5 border-b border-gray-800" : "bg-gradient-to-r from-pink-50 to-purple-50/50 border-b border-pink-100"}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 className={`font-bold text-base ${isDark ? "text-gray-100" : "text-gray-900"}`}>{selectedTicket.events.title}</h3>
              {selectedTicket.is_checked_in ? (
                <Badge className="bg-green-500/20 text-green-500 border border-green-500/30 text-[10px] shrink-0">Đã check-in</Badge>
              ) : (
                <Badge className={`text-[10px] shrink-0 ${isDark ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "bg-pink-500 text-white"}`}>Chưa check-in</Badge>
              )}
            </div>
            <div className={`flex flex-wrap gap-3 text-xs mt-1.5 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{format(new Date(selectedTicket.events.event_date), "dd/MM/yyyy HH:mm")}</span>
              {selectedTicket.events.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{selectedTicket.events.location}</span>}
            </div>
          </div>

          {/* Ticket code */}
          <div className="px-4 py-3 border-b border-dashed" style={{ borderColor: isDark ? '#374151' : '#fce7f3' }}>
            <p className={`text-[10px] uppercase tracking-wider mb-0.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}>Mã vé</p>
            <p className={`text-2xl font-bold font-mono tracking-wider ${isDark ? "text-pink-400" : "text-pink-600"}`}>{selectedTicket.ticket_code}</p>
          </div>

          {/* Buyer info */}
          <div className="px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className={`flex items-center gap-1.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}><User className="h-3 w-3" />Họ tên</span>
              <span className={`font-medium ${isDark ? "text-gray-200" : "text-gray-700"}`}>{selectedTicket.user_name}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className={`flex items-center gap-1.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}><Mail className="h-3 w-3" />Email</span>
              <span className={`font-medium ${isDark ? "text-gray-200" : "text-gray-700"}`}>{selectedTicket.user_email}</span>
            </div>
            {selectedTicket.qr_data?.ticketNumber && (
              <div className="flex items-center justify-between text-xs">
                <span className={`flex items-center gap-1.5 ${isDark ? "text-gray-500" : "text-gray-400"}`}><Hash className="h-3 w-3" />Số vé</span>
                <span className={`font-medium ${isDark ? "text-gray-200" : "text-gray-700"}`}>{selectedTicket.qr_data.ticketNumber} / {selectedTicket.qr_data.totalTickets}</span>
              </div>
            )}
            {selectedTicket.is_checked_in && selectedTicket.checked_in_at && (
              <div className="flex items-center justify-between text-xs">
                <span className={isDark ? "text-gray-500" : "text-gray-400"}>Check-in lúc</span>
                <span className="font-medium text-green-500">{format(new Date(selectedTicket.checked_in_at), "dd/MM/yyyy HH:mm")}</span>
              </div>
            )}
          </div>
        </div>

        {/* QR Code */}
        <div className={`rounded-xl p-4 text-center space-y-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          <div className="inline-block bg-white rounded-xl p-3 border-2 border-gray-200">
            <TicketQR qrData={selectedTicket.qr_data} />
          </div>
          <p className={`text-xs flex items-center justify-center gap-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
            <QrCode className="h-3.5 w-3.5" /> Quét mã để check-in
          </p>
        </div>
      </div>
    );
  }

  // ─── Ticket list view ───
  return (
    <div className="px-4 py-3 space-y-3 animate-[slideUp_0.3s_ease-out]">
      <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>
        <Ticket className="h-5 w-5 inline mr-2" />Vé của bạn
      </h2>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className={`h-6 w-6 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
        </div>
      ) : !tickets || tickets.length === 0 ? (
        <div className={`text-center py-12 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
          <Ticket className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Chưa có vé nào</p>
          <p className="text-xs mt-1">Mua vé sự kiện để xem tại đây</p>
        </div>
      ) : (
        tickets.map((ticket, idx) => (
          <div
            key={ticket.id}
            onClick={() => setSelectedTicket(ticket)}
            className={`rounded-xl overflow-hidden cursor-pointer transition-all duration-200 active:scale-[0.98] ${isDark ? "bg-gray-900 border border-gray-800 hover:border-gray-700" : "bg-white border border-pink-100 shadow-sm hover:shadow-md"}`}
            style={{ animation: `slideUp 0.3s ease-out ${idx * 0.05}s both` }}
          >
            {/* Thumbnail preview */}
            {(ticket.ticket_image_url || ticket.templateSignedUrl) && (
              <div className="w-full h-24 overflow-hidden">
                <img src={ticket.ticket_image_url || ticket.templateSignedUrl!} alt="" className="w-full h-full object-cover object-center" draggable={false} />
              </div>
            )}
            <div className={`px-3 py-2.5 flex items-center justify-between ${isDark ? "bg-gray-800/50" : "bg-pink-50/50"}`}>
              <h3 className={`font-bold text-sm truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>{ticket.events.title}</h3>
              {ticket.is_checked_in ? (
                <Badge className="bg-green-500/20 text-green-500 border border-green-500/30 text-[10px] shrink-0">Đã check-in</Badge>
              ) : (
                <Badge className={`text-[10px] shrink-0 ${isDark ? "bg-pink-500/20 text-pink-400 border border-pink-500/30" : "bg-pink-500 text-white"}`}>Chưa check-in</Badge>
              )}
            </div>
            <div className="p-3 flex items-center justify-between">
              <div className="space-y-1 min-w-0">
                <div className={`font-mono text-lg font-bold ${isDark ? "text-pink-400" : "text-pink-600"}`}>
                  {ticket.ticket_code}
                </div>
                <div className={`flex flex-wrap gap-x-3 gap-y-1 text-[11px] ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(ticket.events.event_date), "dd/MM/yyyy HH:mm")}
                  </span>
                  {ticket.events.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {ticket.events.location}
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight className={`h-5 w-5 shrink-0 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default SpaceMyTickets;
