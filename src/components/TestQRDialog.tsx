import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import QRCode from "qrcode";
import { Download, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TestQRDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Event {
  id: string;
  title: string;
}

interface Ticket {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  event_id: string;
  registration_id: string;
}

export default function TestQRDialog({ open, onOpenChange }: TestQRDialogProps) {
  const { toast } = useToast();
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [selectedTicketCode, setSelectedTicketCode] = useState<string>("");
  const [manualTicketCode, setManualTicketCode] = useState<string>("");
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [qrData, setQrData] = useState<any>(null);

  const { data: events } = useQuery({
    queryKey: ["events-for-test"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, title")
        .order("event_date", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data as Event[];
    },
    enabled: open,
  });

  const { data: tickets } = useQuery({
    queryKey: ["tickets-for-test", selectedEventId],
    queryFn: async () => {
      if (!selectedEventId) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select("id, ticket_code, user_name, user_email, event_id, registration_id")
        .eq("event_id", selectedEventId)
        .limit(20);

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!selectedEventId && open,
  });

  const selectedEvent = events?.find(e => e.id === selectedEventId);

  const generateQRCode = async () => {
    const codeToUse = manualTicketCode || selectedTicketCode;
    
    if (!codeToUse) {
      toast({
        title: "Lỗi",
        description: "Vui lòng chọn hoặc nhập mã vé",
        variant: "destructive",
      });
      return;
    }

    try {
      // Find selected ticket data
      const selectedTicket = tickets?.find(t => t.ticket_code === selectedTicketCode);
      
      // Create QR data object matching the format from generate-ticket edge function
      const qrDataObject = {
        ticketCode: codeToUse.toUpperCase(),
        eventId: selectedEventId,
        eventTitle: selectedEvent?.title || "Test Event",
        userName: selectedTicket?.user_name || "Test User",
        userEmail: selectedTicket?.user_email || "test@example.com",
        registrationId: selectedTicket?.registration_id || "test-registration-id",
        ticketNumber: 1,
        totalTickets: 1
      };

      setQrData(qrDataObject);

      // Generate QR code from JSON string
      const qrString = JSON.stringify(qrDataObject);
      const url = await QRCode.toDataURL(qrString, {
        width: 400,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#FFFFFF",
        },
      });

      setQrCodeUrl(url);
      
      toast({
        title: "Thành công",
        description: "Đã tạo mã QR test",
      });
    } catch (error) {
      console.error("Error generating QR code:", error);
      toast({
        title: "Lỗi",
        description: "Không thể tạo mã QR",
        variant: "destructive",
      });
    }
  };

  const downloadQR = () => {
    if (!qrCodeUrl) return;

    const link = document.createElement("a");
    link.download = `test-qr-${manualTicketCode || selectedTicketCode}.png`;
    link.href = qrCodeUrl;
    link.click();
  };

  const reset = () => {
    setSelectedEventId("");
    setSelectedTicketCode("");
    setManualTicketCode("");
    setQrCodeUrl("");
    setQrData(null);
  };

  useEffect(() => {
    if (!open) {
      reset();
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo mã QR test</DialogTitle>
          <DialogDescription>
            Tạo mã QR với format đúng để kiểm tra chức năng quét
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="event-select">Chọn sự kiện</Label>
            <Select value={selectedEventId} onValueChange={setSelectedEventId}>
              <SelectTrigger id="event-select">
                <SelectValue placeholder="Chọn sự kiện..." />
              </SelectTrigger>
              <SelectContent>
                {events?.map((event) => (
                  <SelectItem key={event.id} value={event.id}>
                    {event.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedEventId && (
            <>
              <div>
                <Label htmlFor="ticket-select">Chọn vé có sẵn</Label>
                <Select 
                  value={selectedTicketCode} 
                  onValueChange={(value) => {
                    setSelectedTicketCode(value);
                    setManualTicketCode("");
                  }}
                  disabled={!!manualTicketCode}
                >
                  <SelectTrigger id="ticket-select">
                    <SelectValue placeholder="Chọn vé..." />
                  </SelectTrigger>
                  <SelectContent>
                    {tickets?.map((ticket) => (
                      <SelectItem key={ticket.id} value={ticket.ticket_code}>
                        {ticket.ticket_code} - {ticket.user_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 border-t" />
                <span className="text-sm text-muted-foreground">hoặc</span>
                <div className="flex-1 border-t" />
              </div>

              <div>
                <Label htmlFor="manual-code">Nhập mã vé thủ công</Label>
                <Input
                  id="manual-code"
                  placeholder="VD: ABC123"
                  value={manualTicketCode}
                  onChange={(e) => {
                    setManualTicketCode(e.target.value.toUpperCase());
                    setSelectedTicketCode("");
                  }}
                  disabled={!!selectedTicketCode}
                />
              </div>

              <Button 
                onClick={generateQRCode} 
                className="w-full"
                disabled={!manualTicketCode && !selectedTicketCode}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Tạo mã QR
              </Button>
            </>
          )}

          {qrCodeUrl && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
              <div className="flex justify-center">
                <img src={qrCodeUrl} alt="Test QR Code" className="w-64 h-64" />
              </div>

              {qrData && (
                <div className="p-3 bg-background rounded-md">
                  <p className="text-sm font-semibold mb-2">Dữ liệu QR:</p>
                  <pre className="text-xs overflow-x-auto">
                    {JSON.stringify(qrData, null, 2)}
                  </pre>
                </div>
              )}

              <div className="flex gap-2">
                <Button onClick={downloadQR} variant="outline" className="flex-1">
                  <Download className="mr-2 h-4 w-4" />
                  Tải xuống
                </Button>
                <Button onClick={reset} variant="outline" className="flex-1">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Tạo mới
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}