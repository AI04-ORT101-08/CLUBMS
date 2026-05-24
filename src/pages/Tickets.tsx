import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Ticket, Download, Calendar, MapPin, QrCode } from "lucide-react";
import { format } from "date-fns";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { useToast } from "@/hooks/use-toast";

interface TicketData {
  id: string;
  ticket_code: string;
  event_id: string;
  user_name: string;
  user_email: string;
  qr_data: {
    ticketCode: string;
    eventTitle: string;
    userName: string;
    userEmail: string;
    ticketNumber: number;
    totalTickets: number;
  };
  is_checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
  events: {
    title: string;
    event_date: string;
    location: string | null;
    ticket_template_url: string | null;
    ticket_qr_marker_color: string;
    ticket_code_marker_color: string;
  };
}

const TicketCard = ({ ticket }: { ticket: TicketData }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        JSON.stringify(ticket.qr_data),
        {
          width: 150,
          margin: 1,
          color: {
            dark: "#000000",
            light: "#ffffff",
          },
        }
      );
    }
  }, [ticket.qr_data]);

  const handleDownload = async () => {
    try {
      if (!canvasRef.current) return;
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Set canvas size for ticket
      canvas.width = 800;
      canvas.height = 400;

      // Draw white background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw ticket border
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

      // Draw title
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 32px Arial';
      ctx.fillText(ticket.events.title, 40, 60);

      // Draw ticket code
      ctx.font = 'bold 48px monospace';
      ctx.fillStyle = '#6366f1';
      ctx.fillText(ticket.ticket_code, 40, 140);

      // Draw user info
      ctx.font = '20px Arial';
      ctx.fillStyle = '#4b5563';
      ctx.fillText(`Tên: ${ticket.user_name}`, 40, 190);
      ctx.fillText(`Email: ${ticket.user_email}`, 40, 220);
      ctx.fillText(
        `Ngày: ${format(new Date(ticket.events.event_date), 'dd/MM/yyyy HH:mm')}`,
        40,
        250
      );
      if (ticket.events.location) {
        ctx.fillText(`Địa điểm: ${ticket.events.location}`, 40, 280);
      }

      // Draw QR code
      const qrCanvas = canvasRef.current;
      ctx.drawImage(qrCanvas, canvas.width - 200, canvas.height - 200, 150, 150);

      // Draw QR label
      ctx.font = '14px Arial';
      ctx.fillStyle = '#6b7280';
      ctx.fillText('Scan để check-in', canvas.width - 200, canvas.height - 210);

      // Download
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ticket-${ticket.ticket_code}.png`;
        a.click();
        URL.revokeObjectURL(url);
      });

      toast({
        title: "Tải vé thành công",
        description: "Vé của bạn đã được tải xuống",
      });
    } catch (error) {
      console.error('Error downloading ticket:', error);
      toast({
        title: "Lỗi",
        description: "Không thể tải vé. Vui lòng thử lại.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-2xl mb-2">{ticket.events.title}</CardTitle>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {format(new Date(ticket.events.event_date), 'dd/MM/yyyy HH:mm')}
              </div>
              {ticket.events.location && (
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {ticket.events.location}
                </div>
              )}
            </div>
          </div>
          {ticket.is_checked_in && (
            <Badge variant="default" className="bg-green-500">
              Đã check-in
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label className="text-sm text-muted-foreground">Mã vé</Label>
              <div className="text-3xl font-bold font-mono text-primary mt-1">
                {ticket.ticket_code}
              </div>
            </div>
            <div>
              <Label className="text-sm text-muted-foreground">Thông tin người mua</Label>
              <div className="mt-1 space-y-1">
                <p className="font-medium">{ticket.user_name}</p>
                <p className="text-sm text-muted-foreground">{ticket.user_email}</p>
              </div>
            </div>
            <div>
              <Label className="text-sm text-muted-foreground">Số vé</Label>
              <p className="text-lg font-semibold">
                {ticket.qr_data.ticketNumber} / {ticket.qr_data.totalTickets}
              </p>
            </div>
            <Button onClick={handleDownload} className="w-full">
              <Download className="w-4 h-4 mr-2" />
              Tải vé xuống
            </Button>
          </div>
          <div className="flex flex-col items-center justify-center">
            <div className="p-4 bg-white rounded-lg border-2 border-border">
              <canvas ref={canvasRef} />
            </div>
            <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1">
              <QrCode className="w-4 h-4" />
              Quét mã để check-in
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const Tickets = () => {
  const { user } = useAuth();
  const [searchEmail, setSearchEmail] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const prevDark = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!prevDark) root.classList.remove("dark");
    };
  }, []);

  const { data: tickets, isLoading, refetch } = useQuery({
    queryKey: ["tickets", user?.id, searchEmail],
    queryFn: async () => {
      let query = supabase
        .from("tickets")
        .select(`
          *,
          events (
            title,
            event_date,
            location,
            ticket_template_url,
            ticket_qr_marker_color,
            ticket_code_marker_color
          )
        `)
        .order("created_at", { ascending: false });

      if (user) {
        query = query.eq("user_id", user.id);
      } else if (searchEmail) {
        query = query.eq("user_email", searchEmail);
      } else {
        return [];
      }

      const { data, error } = await query;

      if (error) throw error;
      return data?.map(ticket => ({
        ...ticket,
        qr_data: ticket.qr_data as any
      })) as TicketData[];
    },
    enabled: !!user || !!searchEmail,
  });

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-2">
            <Ticket className="w-8 h-8" />
            {user ? "Vé của tôi" : "Tra cứu vé"}
          </h1>
          <p className="text-muted-foreground">
            {user 
              ? "Quản lý và xem tất cả các vé sự kiện của bạn"
              : "Nhập email để tra cứu vé đã mua"
            }
          </p>
        </div>

        {!user && (
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="searchEmail">Email đã dùng để mua vé</Label>
                  <div className="flex gap-2">
                    <Input
                      id="searchEmail"
                      type="email"
                      placeholder="Nhập email của bạn"
                      value={searchEmail}
                      onChange={(e) => setSearchEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchEmail) {
                          setShowSearch(true);
                          refetch();
                        }
                      }}
                    />
                    <Button 
                      onClick={() => {
                        if (searchEmail) {
                          setShowSearch(true);
                          refetch();
                        }
                      }}
                      disabled={!searchEmail}
                    >
                      Tra cứu
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Nhập email bạn đã sử dụng khi mua vé để xem danh sách vé
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Đang tải vé...</p>
          </div>
        ) : tickets && tickets.length > 0 ? (
          <div className="space-y-6">
            {tickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        ) : (
          <Card className="text-center py-12">
            <CardContent>
              <Ticket className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-xl font-semibold mb-2">
                {user ? "Chưa có vé nào" : showSearch ? "Không tìm thấy vé" : "Nhập email để tra cứu"}
              </h3>
              <p className="text-muted-foreground">
                {user 
                  ? "Bạn chưa mua vé nào. Hãy đăng ký tham gia sự kiện để nhận vé."
                  : showSearch 
                    ? "Không tìm thấy vé nào với email này. Vui lòng kiểm tra lại email."
                    : "Vui lòng nhập email đã sử dụng khi mua vé."
                }
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Tickets;
