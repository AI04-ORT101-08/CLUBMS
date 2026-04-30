import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Send, Upload, Download, CheckCircle2, XCircle, FileSpreadsheet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import * as XLSX from "xlsx";
import TicketTiersManager from "./TicketTiersManager";

import { FancySpinner } from "@/components/FancySpinner";
interface ManualTicketSenderProps {
  eventId: string;
  eventTitle: string;
}

interface BulkEntry {
  name: string;
  email: string;
  quantity: number;
  tierName?: string;
  status: "pending" | "sending" | "success" | "error";
  message?: string;
}

const NO_TIER = "__none__";

const ManualTicketSender = ({ eventId, eventTitle }: ManualTicketSenderProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Single ticket form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [tierId, setTierId] = useState<string>(NO_TIER);
  const [sending, setSending] = useState(false);

  // Bulk upload
  const [bulkEntries, setBulkEntries] = useState<BulkEntry[]>([]);
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);

  const { data: tiers = [] } = useQuery({
    queryKey: ["ticket-tiers", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_ticket_tiers")
        .select("id, name")
        .eq("event_id", eventId)
        .order("sort_order");
      if (error) throw error;
      return data as { id: string; name: string }[];
    },
  });

  const resolveTierId = (tierName?: string): string | null => {
    if (!tierName) return null;
    const found = tiers.find((t) => t.name.toLowerCase() === tierName.toLowerCase().trim());
    return found?.id || null;
  };

  const sendSingleTicket = async () => {
    if (!name.trim() || !email.trim()) {
      toast({ title: "Thiếu thông tin", description: "Vui lòng nhập đầy đủ họ tên và email", variant: "destructive" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast({ title: "Email không hợp lệ", variant: "destructive" });
      return;
    }

    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("manual-send-ticket", {
        body: {
          eventId,
          userName: name.trim(),
          userEmail: email.trim(),
          quantity,
          tierId: tierId === NO_TIER ? null : tierId,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Gửi vé thành công!", description: `Đã gửi ${quantity} vé tới ${email}` });
      setName("");
      setEmail("");
      setQuantity(1);
      setTierId(NO_TIER);
    } catch (err: any) {
      toast({ title: "Lỗi gửi vé", description: err.message, variant: "destructive" });
    }
    setSending(false);
  };

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const wsData = [
      ["Họ tên", "Email", "Số lượng vé", "Hạng vé (tuỳ chọn)"],
      ["Nguyễn Văn A", "a@example.com", 1, tiers[0]?.name || "VIP"],
      ["Trần Thị B", "b@example.com", 2, ""],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws["!cols"] = [{ wch: 25 }, { wch: 30 }, { wch: 15 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, "Danh sách");
    XLSX.writeFile(wb, `mau-gui-ve-${eventTitle.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

        const entries: BulkEntry[] = [];
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || !row[0] || !row[1]) continue;
          entries.push({
            name: String(row[0]).trim(),
            email: String(row[1]).trim(),
            quantity: parseInt(String(row[2] || 1)) || 1,
            tierName: row[3] ? String(row[3]).trim() : undefined,
            status: "pending",
          });
        }

        if (entries.length === 0) {
          toast({ title: "File trống", description: "Không tìm thấy dữ liệu hợp lệ", variant: "destructive" });
          return;
        }

        setBulkEntries(entries);
        toast({ title: `Đã đọc ${entries.length} dòng`, description: "Kiểm tra lại và bấm gửi tất cả" });
      } catch {
        toast({ title: "Lỗi đọc file", description: "File Excel không hợp lệ", variant: "destructive" });
      }
    };
    reader.readAsBinaryString(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const sendBulkTickets = async () => {
    if (bulkEntries.length === 0) return;
    setBulkSending(true);
    setBulkProgress(0);

    const updated = [...bulkEntries];
    let successCount = 0;

    for (let i = 0; i < updated.length; i++) {
      updated[i].status = "sending";
      setBulkEntries([...updated]);

      try {
        const resolvedTier = resolveTierId(updated[i].tierName);
        if (updated[i].tierName && !resolvedTier) {
          throw new Error(`Không tìm thấy hạng vé "${updated[i].tierName}"`);
        }
        const { data, error } = await supabase.functions.invoke("manual-send-ticket", {
          body: {
            eventId,
            userName: updated[i].name,
            userEmail: updated[i].email,
            quantity: updated[i].quantity,
            tierId: resolvedTier,
          },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        updated[i].status = "success";
        updated[i].message = `${updated[i].quantity} vé đã gửi`;
        successCount++;
      } catch (err: any) {
        updated[i].status = "error";
        updated[i].message = err.message || "Lỗi không xác định";
      }

      setBulkEntries([...updated]);
      setBulkProgress(Math.round(((i + 1) / updated.length) * 100));
    }

    setBulkSending(false);
    toast({
      title: "Hoàn tất gửi vé hàng loạt",
      description: `Thành công: ${successCount}/${updated.length}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Tier management */}
      <TicketTiersManager eventId={eventId} />

      {/* Single ticket form */}
      <div className="rounded-lg border p-4 space-y-4">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Send className="h-4 w-4" /> Gửi vé thủ công
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <Label htmlFor="manual-name" className="text-xs">Họ tên</Label>
            <Input
              id="manual-name"
              placeholder="Nguyễn Văn A"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={sending}
            />
          </div>
          <div>
            <Label htmlFor="manual-email" className="text-xs">Email</Label>
            <Input
              id="manual-email"
              type="email"
              placeholder="email@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={sending}
            />
          </div>
          <div>
            <Label htmlFor="manual-qty" className="text-xs">Số lượng vé</Label>
            <Input
              id="manual-qty"
              type="number"
              min={1}
              max={10}
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              disabled={sending}
            />
          </div>
          <div>
            <Label className="text-xs">Hạng vé</Label>
            <Select value={tierId} onValueChange={setTierId} disabled={sending}>
              <SelectTrigger>
                <SelectValue placeholder="Mặc định" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_TIER}>Mặc định (template event)</SelectItem>
                {tiers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={sendSingleTicket} disabled={sending} className="w-full md:w-auto">
          {sending ? <FancySpinner className="h-4 w-4 mr-2" /> : <Send className="h-4 w-4 mr-2" />}
          Gửi vé
        </Button>
      </div>

      {/* Bulk upload */}
      <div className="rounded-lg border p-4 space-y-4">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4" /> Gửi vé hàng loạt (Excel)
        </h3>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-1.5" /> Tải form mẫu
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={bulkSending}
          >
            <Upload className="h-4 w-4 mr-1.5" /> Tải file lên
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        {tiers.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Cột "Hạng vé" trong file Excel phải khớp tên với một trong các hạng đã tạo: {tiers.map(t => t.name).join(", ")}
          </p>
        )}

        {bulkEntries.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {bulkEntries.length} người nhận
              </span>
              {!bulkSending && (
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setBulkEntries([])}>
                    Xoá danh sách
                  </Button>
                  <Button size="sm" onClick={sendBulkTickets}>
                    <Send className="h-3.5 w-3.5 mr-1.5" /> Gửi tất cả
                  </Button>
                </div>
              )}
            </div>

            {bulkSending && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Đang gửi...</span>
                  <span>{bulkProgress}%</span>
                </div>
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${bulkProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="max-h-[300px] overflow-y-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">#</th>
                    <th className="text-left p-2 font-medium">Họ tên</th>
                    <th className="text-left p-2 font-medium">Email</th>
                    <th className="text-center p-2 font-medium">SL</th>
                    <th className="text-center p-2 font-medium">Hạng</th>
                    <th className="text-center p-2 font-medium">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkEntries.map((entry, idx) => (
                    <tr key={idx} className="border-t">
                      <td className="p-2 text-muted-foreground">{idx + 1}</td>
                      <td className="p-2">{entry.name}</td>
                      <td className="p-2 text-muted-foreground">{entry.email}</td>
                      <td className="p-2 text-center">{entry.quantity}</td>
                      <td className="p-2 text-center">
                        {entry.tierName ? (
                          <Badge variant="secondary" className="text-[10px]">{entry.tierName}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {entry.status === "pending" && (
                          <Badge variant="outline" className="text-[10px]">Chờ gửi</Badge>
                        )}
                        {entry.status === "sending" && (
                          <FancySpinner className="h-4 w-4 mx-auto text-primary" />
                        )}
                        {entry.status === "success" && (
                          <span className="flex items-center justify-center gap-1 text-green-600 text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {entry.message}
                          </span>
                        )}
                        {entry.status === "error" && (
                          <span className="flex items-center justify-center gap-1 text-destructive text-xs" title={entry.message}>
                            <XCircle className="h-3.5 w-3.5" /> Lỗi
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManualTicketSender;
