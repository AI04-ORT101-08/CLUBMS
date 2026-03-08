import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Ticket, Calendar, MapPin, QrCode, ExternalLink, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";

interface SpaceMyTicketsProps {
  isDark: boolean;
}

interface TicketData {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  is_checked_in: boolean;
  created_at: string;
  view_token: string | null;
  events: {
    title: string;
    event_date: string;
    location: string | null;
  };
}

const SpaceMyTickets = ({ isDark }: SpaceMyTicketsProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["space-my-tickets", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select("id, ticket_code, user_name, user_email, is_checked_in, created_at, view_token, events(title, event_date, location)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as TicketData[];
    },
    enabled: !!user,
  });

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
            className={`rounded-xl overflow-hidden transition-all duration-200 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}
            style={{ animation: `slideUp 0.3s ease-out ${idx * 0.05}s both` }}
          >
            <div className={`px-3 py-2.5 flex items-center justify-between ${isDark ? "bg-gray-800/50" : "bg-pink-50/50"}`}>
              <h3 className={`font-bold text-sm truncate ${isDark ? "text-gray-100" : "text-gray-900"}`}>{ticket.events.title}</h3>
              {ticket.is_checked_in ? (
                <Badge className="bg-green-500 text-white text-[10px] shrink-0">Đã check-in</Badge>
              ) : (
                <Badge className={`text-[10px] shrink-0 ${isDark ? "bg-pink-600 text-white" : "bg-pink-500 text-white"}`}>Chưa check-in</Badge>
              )}
            </div>
            <div className="p-3 space-y-2">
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
              <div className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                {ticket.user_name} • {ticket.user_email}
              </div>
              {ticket.view_token && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(`/ticket/${ticket.view_token}`, "_blank")}
                  className={`w-full text-xs h-8 mt-1 ${isDark ? "border-gray-700 text-gray-300 hover:bg-gray-800" : "border-pink-200 text-pink-600 hover:bg-pink-50"}`}
                >
                  <ExternalLink className="h-3 w-3 mr-1.5" /> Xem vé đầy đủ
                </Button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default SpaceMyTickets;
