import { useState, useEffect, useRef } from "react";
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
import { Keyboard, QrCode, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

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
}

interface TicketInfo {
  id: string;
  ticket_code: string;
  user_name: string;
  user_email: string;
  is_checked_in: boolean;
}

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
  const [checkInResult, setCheckInResult] = useState<CheckInResult | null>(null);
  const [scannedTicket, setScannedTicket] = useState<TicketInfo | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerRef = useRef<HTMLDivElement>(null);

  // Mutation to fetch ticket info (without checking in)
  const fetchTicketMutation = useMutation({
    mutationFn: async (code: string) => {
      console.log("Searching for ticket with code:", code);
      console.log("Event ID:", eventId);
      
      const normalizedCode = code.toUpperCase().trim();
      
      const { data: ticket, error: findError } = await supabase
        .from("tickets")
        .select("*")
        .eq("event_id", eventId)
        .eq("ticket_code", normalizedCode);

      console.log("Query result:", { ticket, error: findError });

      if (findError) {
        console.error("Database error:", findError);
        throw new Error("Lỗi truy vấn cơ sở dữ liệu");
      }

      if (!ticket || ticket.length === 0) {
        throw new Error("Mã vé không hợp lệ hoặc không thuộc sự kiện này");
      }

      const foundTicket = ticket[0];
      console.log("Found ticket:", foundTicket);

      return {
        id: foundTicket.id,
        ticket_code: foundTicket.ticket_code,
        user_name: foundTicket.user_name,
        user_email: foundTicket.user_email,
        is_checked_in: foundTicket.is_checked_in,
      };
    },
    onSuccess: (data) => {
      setScannedTicket(data);
    },
    onError: (error: Error) => {
      setCheckInResult({
        success: false,
        message: error.message,
      });
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      // Get current ticket data
      const { data: ticket, error: getError } = await supabase
        .from("tickets")
        .select("*")
        .eq("id", ticketId)
        .single();

      if (getError || !ticket) {
        throw new Error("Không tìm thấy vé");
      }

      if (ticket.is_checked_in) {
        throw new Error(`Vé đã được check-in trước đó`);
      }

      // Update ticket check-in status
      const { error: updateError } = await supabase
        .from("tickets")
        .update({
          is_checked_in: true,
          checked_in_at: new Date().toISOString(),
        })
        .eq("id", ticketId);

      if (updateError) throw updateError;

      return {
        ticket_code: ticket.ticket_code,
        user_name: ticket.user_name,
        user_email: ticket.user_email,
      };
    },
    onSuccess: (data) => {
      setCheckInResult({
        success: true,
        message: "Check-in thành công!",
        ticketInfo: data,
      });
      setScannedTicket(null);
      queryClient.invalidateQueries({ queryKey: ["event-registrations", eventId] });
      setTicketCode("");
    },
    onError: (error: Error) => {
      setCheckInResult({
        success: false,
        message: error.message,
      });
    },
  });

  const handleManualCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketCode.trim()) {
      toast({
        title: "Lỗi",
        description: "Vui lòng nhập mã vé",
        variant: "destructive",
      });
      return;
    }
    setCheckInResult(null);
    setScannedTicket(null);
    fetchTicketMutation.mutate(ticketCode);
  };

  const handleConfirmCheckIn = () => {
    if (!scannedTicket) return;
    checkInMutation.mutate(scannedTicket.id);
  };

  const startScanner = async () => {
    if (!scannerContainerRef.current) return;
    
    try {
      setIsScanning(true);
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;

      // Calculate qrbox size based on container
      const containerWidth = scannerContainerRef.current.offsetWidth;
      const qrboxSize = Math.floor(containerWidth * 0.6);

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: qrboxSize, height: qrboxSize },
          aspectRatio: 1,
        },
        (decodedText) => {
          console.log("QR decoded:", decodedText);
          
          // Try to parse QR data
          let ticketCode = decodedText;
          try {
            const qrData = JSON.parse(decodedText);
            console.log("Parsed QR data:", qrData);
            
            // Prioritize camelCase (real ticket format from edge function)
            if (qrData.ticketCode) {
              ticketCode = qrData.ticketCode;
            } else if (qrData.ticket_code) {
              ticketCode = qrData.ticket_code;
            } else if (qrData.code) {
              ticketCode = qrData.code;
            }
          } catch (e) {
            console.log("Not JSON, using raw text:", decodedText);
          }
          
          console.log("Final ticket code to search:", ticketCode);
          
          stopScanner();
          setCheckInResult(null);
          setScannedTicket(null);
          fetchTicketMutation.mutate(ticketCode);
        },
        () => {
          // QR code scan error - ignore
        }
      );
    } catch (error) {
      console.error("Scanner error:", error);
      setIsScanning(false);
      toast({
        title: "Lỗi",
        description: "Không thể khởi động camera. Vui lòng kiểm tra quyền truy cập.",
        variant: "destructive",
      });
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
      } catch {
        // Ignore errors when stopping
      }
    }
    setIsScanning(false);
  };

  // Cleanup scanner when dialog closes or tab changes
  useEffect(() => {
    if (!open || activeTab !== "qr") {
      stopScanner();
    }
  }, [open, activeTab]);

  // Start scanner when QR tab is active
  useEffect(() => {
    if (open && activeTab === "qr" && !isScanning) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        startScanner();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [open, activeTab]);

  const handleClose = (openState: boolean) => {
    if (!openState) {
      stopScanner();
      setCheckInResult(null);
      setScannedTicket(null);
      setTicketCode("");
    }
    onOpenChange(openState);
  };

  const resetResult = () => {
    setCheckInResult(null);
    setScannedTicket(null);
    if (activeTab === "qr" && !isScanning) {
      startScanner();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary" />
            Check-in sự kiện
          </DialogTitle>
          <DialogDescription>
            {eventTitle}
          </DialogDescription>
        </DialogHeader>

        {scannedTicket ? (
          <div className="py-6">
            <div className="space-y-4 p-6 rounded-lg bg-primary/5 border border-primary/20">
              <div className="text-center">
                <h3 className="text-lg font-semibold mb-4">Thông tin người mua vé</h3>
                <div className="space-y-3 text-left">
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
                  {scannedTicket.is_checked_in && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-center">
                      <p className="text-sm font-semibold text-destructive">⚠️ Vé đã được check-in trước đó</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex gap-2 mt-6">
                <Button 
                  onClick={resetResult} 
                  variant="outline"
                  className="flex-1"
                >
                  Hủy
                </Button>
                <Button 
                  onClick={handleConfirmCheckIn}
                  disabled={scannedTicket.is_checked_in || checkInMutation.isPending}
                  className="flex-1"
                >
                  {checkInMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
          </div>
        ) : checkInResult ? (
          <div className="py-6">
            <div className={`text-center space-y-4 p-6 rounded-lg ${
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
            </div>
            <Button 
              onClick={resetResult} 
              className="w-full mt-4"
              variant="outline"
            >
              Check-in tiếp
            </Button>
          </div>
        ) : (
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
              <form onSubmit={handleManualCheckIn} className="space-y-4">
                <div>
                  <Input
                    placeholder="Nhập mã vé (VD: ABC123)"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                    className="text-center font-mono text-lg tracking-wider"
                    autoFocus
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={fetchTicketMutation.isPending}
                >
                  {fetchTicketMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Đang tìm kiếm...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Tìm kiếm vé
                    </>
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="qr" className="mt-4">
              <div className="space-y-4">
                <div 
                  id="qr-reader" 
                  ref={scannerContainerRef}
                  className="w-full aspect-square bg-muted rounded-lg overflow-hidden relative [&>div]:!border-none [&_video]:!object-cover [&_#qr-shaded-region]:!border-[40px] [&_#qr-shaded-region]:!border-solid [&_#qr-shaded-region]:sm:!border-[60px] [&_#html5-qrcode-anchor-scan-type-change]:!hidden [&_#html5-qrcode-button-camera-permission]:!hidden [&_#html5-qrcode-button-camera-start]:!hidden [&_#html5-qrcode-button-camera-stop]:!hidden [&_img]:!hidden"
                />
                {isScanning && (
                  <p className="text-center text-sm text-muted-foreground">
                    Đưa mã QR vào khung hình để quét
                  </p>
                )}
                {!isScanning && (
                  <Button 
                    onClick={startScanner} 
                    className="w-full"
                    variant="outline"
                  >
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
