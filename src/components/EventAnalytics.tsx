import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { Download, DollarSign, Users, Ticket, TrendingUp, Search, ArrowUpDown, Trash2 } from "lucide-react";
import { FileSpreadsheet } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import ExcelJS from "exceljs";

import { FancySpinner } from "@/components/FancySpinner";
const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

interface EventAnalyticsProps {
  eventId: string;
  eventTitle: string;
  ticketPrice: number;
}

type SortField = "user_name" | "user_email" | "quantity" | "total_amount" | "created_at" | "payment_status";
type SortDir = "asc" | "desc";

const EventAnalytics = ({ eventId, eventTitle, ticketPrice }: EventAnalyticsProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [ticketToDelete, setTicketToDelete] = useState<{ id: string; code: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const queryClient = useQueryClient();

  const handleDeleteTicket = async () => {
    if (!ticketToDelete) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.from("tickets").delete().eq("id", ticketToDelete.id);
      if (error) throw error;
      toast.success(`Đã xoá vé ${ticketToDelete.code}`);
      setTicketToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["event-analytics", eventId] });
    } catch (e: any) {
      toast.error(e?.message || "Không thể xoá vé");
    } finally {
      setIsDeleting(false);
    }
  };

  const { data: registrations, isLoading } = useQuery({
    queryKey: ["event-analytics", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_registrations")
        .select(`*, tickets(id, ticket_code, is_checked_in, checked_in_at, checkin_photo_url, tier:event_ticket_tiers(name))`)
        .eq("event_id", eventId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const metrics = useMemo(() => {
    if (!registrations) return { revenue: 0, ticketsSold: 0, fptTickets: 0, normalTickets: 0, manualTickets: 0, buyers: 0, checkedIn: 0 };
    const paid = registrations.filter((r: any) => r.payment_status === "completed");
    let fptTickets = 0, normalTickets = 0, manualTickets = 0;

    paid.forEach((r: any) => {
      const tickets = r.tickets || [];
      // Số vé thực tế của đơn này: ưu tiên count tickets đã sinh, fallback về quantity
      // Đảm bảo đúng cả khi 1 người mua nhiều vé trong 1 đơn HOẶC mua nhiều đơn
      const ticketCount = tickets.length > 0 ? tickets.length : (r.quantity || 0);

      if (r.payment_method === "manual") {
        manualTickets += ticketCount;
      } else if (["fpt_student", "fpt_student_paid"].includes(r.payment_method)) {
        fptTickets += ticketCount;
      } else {
        // SePay/kiosk/sepay-default: phân loại từng vé theo flag is_fpt_student (nếu có lẫn)
        if (tickets.length > 0) {
          tickets.forEach((t: any) => {
            if (t.is_fpt_student) fptTickets += 1;
            else normalTickets += 1;
          });
        } else {
          // Chưa sinh vé → fallback theo quantity, coi là vé thường
          normalTickets += ticketCount;
        }
      }
    });

    // Chỉ đếm người mua từ đơn đăng ký thường (loại trừ FPT student & manual),
    // unique theo user_id (fallback email) để tránh trùng khi 1 người mua nhiều đơn
    const normalPaid = paid.filter((r: any) => r.payment_method !== "manual" && !["fpt_student", "fpt_student_paid"].includes(r.payment_method));
    const uniqueBuyers = new Set(normalPaid.map((r: any) => r.user_id || r.user_email?.toLowerCase()).filter(Boolean));

    return {
      revenue: paid.reduce((sum: number, r: any) => sum + (r.total_amount || 0), 0),
      ticketsSold: fptTickets + normalTickets + manualTickets,
      fptTickets,
      normalTickets,
      manualTickets,
      buyers: uniqueBuyers.size,
      checkedIn: paid.reduce((sum: number, r: any) => {
        const tickets = r.tickets || [];
        return sum + tickets.filter((t: any) => t.is_checked_in).length;
      }, 0),
    };
  }, [registrations]);

  const chartData = useMemo(() => {
    if (!registrations) return [];
    const paid = registrations.filter((r: any) => r.payment_status === "completed");
    const grouped: Record<string, { date: string; revenue: number; orders: number }> = {};
    paid.forEach((r: any) => {
      const d = format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM");
      if (!grouped[d]) grouped[d] = { date: d, revenue: 0, orders: 0 };
      grouped[d].revenue += r.total_amount || 0;
      grouped[d].orders += 1;
    });
    return Object.values(grouped).reverse();
  }, [registrations]);

  const filteredRegistrations = useMemo(() => {
    if (!registrations) return [];
    let filtered = [...registrations];
    if (statusFilter !== "all") {
      filtered = filtered.filter((r: any) => r.payment_status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (r: any) =>
          r.user_name?.toLowerCase().includes(q) ||
          r.user_email?.toLowerCase().includes(q) ||
          r.transaction_code?.toLowerCase().includes(q)
      );
    }
    filtered.sort((a: any, b: any) => {
      let va = a[sortField], vb = b[sortField];
      if (sortField === "created_at") { va = new Date(va).getTime(); vb = new Date(vb).getTime(); }
      if (typeof va === "string") { va = va.toLowerCase(); vb = (vb || "").toLowerCase(); }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return filtered;
  }, [registrations, searchQuery, sortField, sortDir, statusFilter]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState("");
  const [exportTotal, setExportTotal] = useState(0);
  const [exportDone, setExportDone] = useState(0);

  // Sync to Google Sheets
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncChoiceOpen, setSyncChoiceOpen] = useState(false);
  const [selectedSheetId, setSelectedSheetId] = useState<string>("");
  const [syncTabPrefix, setSyncTabPrefix] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMode, setSyncMode] = useState<"full" | "info_only">("full");

  // Lưu cấu hình sync gần nhất theo eventId trong localStorage
  // { sheetRowId, sheetId, sheetName, tabs: { overview, normal, fpt } }
  const SYNC_STORAGE_KEY = `event-sync-config-${eventId}`;
  const getStoredConfig = () => {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };
  const setStoredConfig = (cfg: any) => {
    try { localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(cfg)); } catch {}
  };

  const { data: googleSheets } = useQuery({
    queryKey: ["google-sheets-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("google_sheets")
        .select("id, sheet_id, name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Khi bấm "Sync Sheet" — nếu đã có config trước đó → mở popup chọn (Cập nhật / Đổi sheet)
  const handleSyncClick = () => {
    const existing = getStoredConfig();
    if (existing && existing.sheetId && existing.tabs) {
      setSyncChoiceOpen(true);
    } else {
      openNewSheetDialog();
    }
  };

  const openNewSheetDialog = () => {
    const safeTitle = eventTitle.replace(/[\\/?*\[\]]/g, "").slice(0, 60);
    const stamp = format(new Date(), "dd/MM HH:mm");
    setSyncTabPrefix(`${safeTitle} - ${stamp}`);
    setSelectedSheetId("");
    setSyncMode("full");
    setSyncChoiceOpen(false);
    setSyncDialogOpen(true);
  };

  // Build dữ liệu cho từng tab (giống workbook Excel)
  const buildTabsData = (regs: any[], mode: "full" | "info_only" = "full") => {
    const isInfoOnly = mode === "info_only";
    const fptRegs = regs.filter((r: any) => ["fpt_student", "fpt_student_paid"].includes(r.payment_method));
    const otherRegs = regs.filter((r: any) => !["fpt_student", "fpt_student_paid"].includes(r.payment_method));
    const manualRegs = regs.filter((r: any) => r.payment_method === "manual");
    const sepayRegs = regs.filter(
      (r: any) =>
        r.payment_method !== "manual" && !["fpt_student", "fpt_student_paid"].includes(r.payment_method)
    );

    // Đếm số VÉ thực tế (không phải số đơn) — fallback về quantity nếu chưa sinh vé
    const countTickets = (list: any[]) =>
      list.reduce((sum, r) => {
        const t = r.tickets || [];
        return sum + (t.length > 0 ? t.length : (r.quantity || 0));
      }, 0);

    const manualTickets = countTickets(manualRegs);

    // Trong đơn SePay vẫn có thể chứa lẫn vé FPT (flag is_fpt_student trên ticket).
    // Phân loại từng ticket giống logic hiển thị trên web để số liệu khớp.
    let sepayNormalTickets = 0;
    let sepayFptTickets = 0;
    sepayRegs.forEach((r: any) => {
      const tickets = r.tickets || [];
      if (tickets.length > 0) {
        tickets.forEach((t: any) => {
          if (t.is_fpt_student) sepayFptTickets += 1;
          else sepayNormalTickets += 1;
        });
      } else {
        sepayNormalTickets += r.quantity || 0;
      }
    });

    const fptTickets = countTickets(fptRegs) + sepayFptTickets;
    const sepayTickets = sepayNormalTickets;
    const totalTickets = sepayTickets + fptTickets + manualTickets;

    const revenue = regs.reduce((s, r) => s + (r.total_amount || 0), 0);

    // Người mua: unique theo user_id / email, chỉ tính đơn SePay (giống logic metrics)
    const uniqueBuyers = new Set(
      sepayRegs.map((r: any) => r.user_id || r.user_email?.toLowerCase()).filter(Boolean)
    );

    const checkedIn = regs.reduce((sum, r) => {
      const t = r.tickets || [];
      return sum + t.filter((x: any) => x.is_checked_in).length;
    }, 0);

    const overview: any[][] = [
      ["Phân tích sự kiện", eventTitle],
      ["Ngày xuất", format(new Date(), "dd/MM/yyyy HH:mm")],
      [],
      ...(isInfoOnly ? [] : [["Tổng doanh thu", revenue]]),
      ["Tổng vé bán", totalTickets],
      ["Số người mua", uniqueBuyers.size],
      ["Đã check-in", checkedIn],
      [],
      ["Vé thường (SePay)", sepayTickets],
      ["Vé SV FPT", fptTickets],
      ["Vé thủ công", manualTickets],
    ];

    const headers = isInfoOnly
      ? ["Tên", "Email", "SL", "Loại vé", "Hạng vé", "Trạng thái", "Thời gian mua", "Mã vé", "Check-in", "Ảnh check-in"]
      : ["Tên", "Email", "SL", "Tổng tiền", "Loại vé", "Hạng vé", "Phương thức",
         "Mã giao dịch", "Trạng thái", "Thời gian mua", "Mã vé", "Check-in", "Ảnh check-in"];
    const buildRows = (data: any[]) => {
      const rows = data.map((r: any) => {
        const tickets = r.tickets || [];
        const ticketType = r.payment_method === "fpt_student" ? "SV FPT"
          : r.payment_method === "manual" ? "Thủ công" : "Thường";
        const tierNames = Array.from(
          new Set(tickets.map((t: any) => t.tier?.name).filter(Boolean))
        ).join(", ");
        // Lấy ảnh check-in đầu tiên có sẵn → dùng IMAGE() để embed trực tiếp vào ô
        const photoUrl = tickets.find((t: any) => t.checkin_photo_url)?.checkin_photo_url || "";
        const photoCell = photoUrl ? `=IMAGE("${photoUrl}", 4, 80, 80)` : "";
        const base = isInfoOnly
          ? [
              r.user_name || "",
              r.user_email || "",
              r.quantity || 0,
              ticketType,
              tierNames,
              "Đã thanh toán",
              format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm"),
              tickets.map((t: any) => t.ticket_code).join(", "),
              tickets.map((t: any) => (t.is_checked_in ? "Đã check-in" : "Chưa")).join(", "),
              photoCell,
            ]
          : [
              r.user_name || "",
              r.user_email || "",
              r.quantity || 0,
              r.total_amount || 0,
              ticketType,
              tierNames,
              r.payment_method === "fpt_student" ? "Miễn phí"
                : r.payment_method === "manual" ? "Thủ công"
                : r.payment_method || "sepay",
              r.transaction_code || "",
              "Đã thanh toán",
              format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm"),
              tickets.map((t: any) => t.ticket_code).join(", "),
              tickets.map((t: any) => (t.is_checked_in ? "Đã check-in" : "Chưa")).join(", "),
              photoCell,
            ];
        return base;
      });
      return [headers, ...rows];
    };

    return {
      overview,
      normal: otherRegs.length > 0 ? buildRows(otherRegs) : null,
      fpt: fptRegs.length > 0 ? buildRows(fptRegs) : null,
      counts: { normal: otherRegs.length, fpt: fptRegs.length },
    };
  };

  const callSheets = async (body: any) => {
    const { data, error } = await supabase.functions.invoke("google-sheets", { body });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Lỗi Google Sheets");
    return data;
  };

  // Tạo sheet/tabs MỚI (lần đầu hoặc sau "Đổi sheet")
  const setupNewSync = async () => {
    if (!registrations || !selectedSheetId || !syncTabPrefix.trim()) {
      toast.error("Vui lòng chọn sheet và nhập tiền tố tab");
      return;
    }
    const target = googleSheets?.find((s) => s.id === selectedSheetId);
    if (!target) return;

    const completed = registrations.filter((r: any) => r.payment_status === "completed");
    if (completed.length === 0) {
      toast.error("Không có vé nào đã xác nhận để đồng bộ");
      return;
    }

    setIsSyncing(true);
    try {
      const prefix = syncTabPrefix.trim().slice(0, 60);
      const tabs = {
        overview: `${prefix} - Tổng quan`,
        normal: `${prefix} - Vé thường & TC`,
        fpt: `${prefix} - Vé SV FPT`,
      };
      const data = buildTabsData(completed, syncMode);

      // Tạo các tab cần thiết
      await callSheets({ action: "addSheet", sheetId: target.sheet_id, range: tabs.overview });
      if (data.normal) await callSheets({ action: "addSheet", sheetId: target.sheet_id, range: tabs.normal });
      if (data.fpt) await callSheets({ action: "addSheet", sheetId: target.sheet_id, range: tabs.fpt });

      // Ghi dữ liệu
      await callSheets({ action: "update", sheetId: target.sheet_id, range: `'${tabs.overview}'!A1`, values: data.overview });
      if (data.normal) await callSheets({ action: "update", sheetId: target.sheet_id, range: `'${tabs.normal}'!A1`, values: data.normal });
      if (data.fpt) await callSheets({ action: "update", sheetId: target.sheet_id, range: `'${tabs.fpt}'!A1`, values: data.fpt });

      // Lưu config để lần sau "Cập nhật"
      setStoredConfig({
        sheetRowId: target.id,
        sheetId: target.sheet_id,
        sheetName: target.name,
        tabs,
        mode: syncMode,
      });

      toast.success(`Đã tạo và đồng bộ ${completed.length} đơn vào "${target.name}"`);
      setSyncDialogOpen(false);
    } catch (e: any) {
      console.error(e);
      toast.error("Lỗi đồng bộ: " + (e?.message || "Không xác định"));
    } finally {
      setIsSyncing(false);
    }
  };

  // Cập nhật vào sheet/tabs đã có (clear + ghi đè)
  const updateExistingSync = async () => {
    const cfg = getStoredConfig();
    if (!cfg || !registrations) return;

    const completed = registrations.filter((r: any) => r.payment_status === "completed");
    if (completed.length === 0) {
      toast.error("Không có vé nào đã xác nhận để đồng bộ");
      return;
    }

    setIsSyncing(true);
    try {
      const data = buildTabsData(completed, (cfg.mode as "full" | "info_only") || "full");
      const tabs = cfg.tabs;

      // Đảm bảo các tab tồn tại (idempotent — đã xử lý "already exists")
      await callSheets({ action: "addSheet", sheetId: cfg.sheetId, range: tabs.overview });
      if (data.normal) await callSheets({ action: "addSheet", sheetId: cfg.sheetId, range: tabs.normal });
      if (data.fpt) await callSheets({ action: "addSheet", sheetId: cfg.sheetId, range: tabs.fpt });

      // Clear nội dung cũ
      await callSheets({ action: "clear", sheetId: cfg.sheetId, range: `'${tabs.overview}'!A1:Z10000` });
      if (data.normal) await callSheets({ action: "clear", sheetId: cfg.sheetId, range: `'${tabs.normal}'!A1:Z10000` });
      if (data.fpt) await callSheets({ action: "clear", sheetId: cfg.sheetId, range: `'${tabs.fpt}'!A1:Z10000` });

      // Ghi lại
      await callSheets({ action: "update", sheetId: cfg.sheetId, range: `'${tabs.overview}'!A1`, values: data.overview });
      if (data.normal) await callSheets({ action: "update", sheetId: cfg.sheetId, range: `'${tabs.normal}'!A1`, values: data.normal });
      if (data.fpt) await callSheets({ action: "update", sheetId: cfg.sheetId, range: `'${tabs.fpt}'!A1`, values: data.fpt });

      toast.success(`Đã cập nhật ${completed.length} đơn vào "${cfg.sheetName}"`);
      setSyncChoiceOpen(false);
    } catch (e: any) {
      console.error(e);
      toast.error("Lỗi cập nhật: " + (e?.message || "Không xác định"));
    } finally {
      setIsSyncing(false);
    }
  };

  const BATCH_SIZE = 100;

  const buildWorkbook = async (regs: any[], partLabel?: string, onRow?: () => void) => {
    const wb = new ExcelJS.Workbook();

    // Tách dữ liệu theo loại vé
    const fptRegs = regs.filter((r: any) => ["fpt_student", "fpt_student_paid"].includes(r.payment_method));
    const otherRegs = regs.filter((r: any) => !["fpt_student", "fpt_student_paid"].includes(r.payment_method));

    // Overview sheet
    const ws1 = wb.addWorksheet("Tổng quan");
    ws1.columns = [{ width: 20 }, { width: 30 }];
    ws1.addRows([
      ["Phân tích sự kiện", eventTitle],
      ["Ngày xuất", format(new Date(), "dd/MM/yyyy HH:mm")],
      ...(partLabel ? [["Phần", partLabel]] : []),
      [],
      ["Tổng doanh thu", metrics.revenue],
      ["Tổng vé bán", metrics.ticketsSold],
      ["Số người mua", metrics.buyers],
      ["Đã check-in", metrics.checkedIn],
      [],
      ["Vé thường (SePay)", regs.filter((r: any) => r.payment_method === "sepay" || (!r.payment_method)).length],
      ["Vé SV FPT", fptRegs.length],
      ["Vé thủ công", regs.filter((r: any) => r.payment_method === "manual").length],
    ]);

    // Helper: thêm bảng người mua vào 1 sheet
    const addBuyersSheet = async (sheetName: string, data: any[]) => {
      const ws = wb.addWorksheet(sheetName);
      const headers = ["Tên", "Email", "SL", "Tổng tiền", "Loại vé", "Phương thức", "Mã giao dịch", "Trạng thái", "Thời gian mua", "Mã vé", "Check-in", "Ảnh check-in"];
      ws.columns = [
        { width: 20 }, { width: 30 }, { width: 8 }, { width: 15 }, { width: 14 }, { width: 12 },
        { width: 20 }, { width: 15 }, { width: 20 }, { width: 20 }, { width: 15 }, { width: 20 },
      ];
      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true };

      for (const r of data) {
        const tickets = r.tickets || [];
        const photoUrls = tickets.map((t: any) => t.checkin_photo_url).filter(Boolean);

        const ticketType = r.payment_method === "fpt_student" ? "SV FPT"
          : r.payment_method === "manual" ? "Thủ công"
          : "Thường";

        const row = ws.addRow([
          r.user_name,
          r.user_email,
          r.quantity,
          r.total_amount,
          ticketType,
          r.payment_method === "fpt_student" ? "Miễn phí" : r.payment_method === "manual" ? "Thủ công" : r.payment_method || "sepay",
          r.transaction_code || "",
          r.payment_status === "completed" ? "Đã thanh toán" : r.payment_status === "pending" ? "Chờ thanh toán" : r.payment_status,
          format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm"),
          tickets.map((t: any) => t.ticket_code).join(", "),
          tickets.map((t: any) => t.is_checked_in ? "Đã check-in" : "Chưa").join(", "),
          "",
        ]);

        if (photoUrls.length > 0) {
          try {
            const resp = await fetch(photoUrls[0]);
            if (resp.ok) {
              const buf = await resp.arrayBuffer();
              const ext = photoUrls[0].includes(".png") ? "png" : "jpeg";
              const imgId = wb.addImage({ buffer: buf, extension: ext });
              const rowNum = row.number;
              ws.getRow(rowNum).height = 60;
              ws.addImage(imgId, {
                tl: { col: 11, row: rowNum - 1 },
                ext: { width: 80, height: 60 },
              });
            }
          } catch {
            ws.getCell(row.number, 12).value = photoUrls[0];
          }
        }
        onRow?.();
      }
    };

    if (otherRegs.length > 0) await addBuyersSheet("Vé thường & Thủ công", otherRegs);
    if (fptRegs.length > 0) await addBuyersSheet("Vé SV FPT", fptRegs);

    return wb;
  };

  const downloadWorkbook = async (wb: ExcelJS.Workbook, filename: string) => {
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    if (!registrations || isExporting) return;
    setIsExporting(true);
    setExportProgress(0);
    setExportDone(0);
    setExportLabel("Đang chuẩn bị...");

    try {
      // Loại trừ các đơn đang chờ thanh toán
      const exportData = registrations.filter((r: any) => r.payment_status !== "pending");

      if (exportData.length === 0) return;

      setExportTotal(exportData.length);
      let done = 0;
      const tick = () => {
        done += 1;
        setExportDone(done);
        setExportProgress(Math.round((done / exportData.length) * 100));
      };

      if (exportData.length <= BATCH_SIZE) {
        setExportLabel(`Đang xử lý ${exportData.length} đơn...`);
        const wb = await buildWorkbook(exportData, undefined, tick);
        setExportLabel("Đang tạo file Excel...");
        await downloadWorkbook(wb, `${eventTitle}_analytics.xlsx`);
      } else {
        const totalParts = Math.ceil(exportData.length / BATCH_SIZE);
        for (let i = 0; i < totalParts; i++) {
          const chunk = exportData.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
          const partLabel = `${i + 1}/${totalParts} (${i * BATCH_SIZE + 1}-${Math.min((i + 1) * BATCH_SIZE, exportData.length)})`;
          setExportLabel(`Đang xử lý phần ${partLabel}`);
          const wb = await buildWorkbook(chunk, partLabel, tick);
          await downloadWorkbook(wb, `${eventTitle}_analytics_part${i + 1}.xlsx`);
        }
      }
      setExportProgress(100);
      setExportLabel("Hoàn tất!");
    } finally {
      setTimeout(() => {
        setIsExporting(false);
        setExportProgress(0);
        setExportDone(0);
        setExportTotal(0);
        setExportLabel("");
      }, 600);
    }
  };

  if (isLoading) {
    return <div className="text-center py-8 text-muted-foreground">Đang tải dữ liệu phân tích...</div>;
  }

  const chartConfig = {
    revenue: { label: "Doanh thu", color: "hsl(var(--primary))" },
    orders: { label: "Đơn hàng", color: "hsl(var(--accent))" },
  };

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <DollarSign className="h-3.5 w-3.5" /> Doanh thu
            </div>
            <p className="text-lg font-bold">{metrics.revenue.toLocaleString("vi-VN")} ₫</p>
          </CardContent>
        </Card>
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs mb-1 text-pink-400">
              <Ticket className="h-3.5 w-3.5" /> Vé thường
            </div>
            <p className="text-lg font-bold">{metrics.normalTickets}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs mb-1 text-orange-400">
              <Ticket className="h-3.5 w-3.5" /> Vé SV FPT
            </div>
            <p className="text-lg font-bold">{metrics.fptTickets}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs mb-1 text-blue-400">
              <Ticket className="h-3.5 w-3.5" /> Vé thủ công
            </div>
            <p className="text-lg font-bold">{metrics.manualTickets}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Users className="h-3.5 w-3.5" /> Người mua
            </div>
            <p className="text-lg font-bold">{metrics.buyers}</p>
          </CardContent>
        </Card>
        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingUp className="h-3.5 w-3.5" /> Đã check-in
            </div>
            <p className="text-lg font-bold">{metrics.checkedIn}</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      {chartData.length > 0 && (
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="bg-white/5 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Doanh thu theo ngày</CardTitle>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig} className="h-[200px] w-full">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="rgba(255,255,255,0.4)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="rgba(255,255,255,0.4)" tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
          <Card className="bg-white/5 border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Số đơn theo ngày</CardTitle>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig} className="h-[200px] w-full">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="rgba(255,255,255,0.4)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="rgba(255,255,255,0.4)" allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line dataKey="orders" stroke="var(--color-orders)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Buyer List */}
      <Card className="bg-white/5 border-white/10">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-sm font-medium">Danh sách người mua</CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm tên, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-white/20 bg-white/10 px-2 text-sm"
              >
                <option value="all">Tất cả</option>
                <option value="completed">Đã TT</option>
                <option value="pending">Chờ TT</option>
              </select>
              <Button variant="outline" size="sm" onClick={exportExcel} className="shrink-0" disabled={isExporting}>
                <Download className="h-4 w-4 mr-1" /> {isExporting ? "Đang xuất..." : "Excel"}
              </Button>
              <Button variant="outline" size="sm" onClick={handleSyncClick} className="shrink-0">
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Sync Sheet
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredRegistrations.length > 0 ? (
            <>
              {/* Desktop */}
              <div className="rounded-md border border-white/10 hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("user_name")}>
                        Tên {sortField === "user_name" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("user_email")}>
                        Email {sortField === "user_email" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("quantity")}>
                        SL {sortField === "quantity" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("total_amount")}>
                        Tổng tiền {sortField === "total_amount" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("created_at")}>
                        Thời gian {sortField === "created_at" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead className="cursor-pointer" onClick={() => toggleSort("payment_status")}>
                        Trạng thái {sortField === "payment_status" && <ArrowUpDown className="inline h-3 w-3" />}
                      </TableHead>
                      <TableHead>Mã vé</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRegistrations.map((r: any) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.user_name}</TableCell>
                        <TableCell className="text-sm">{r.user_email}</TableCell>
                        <TableCell>{r.quantity}</TableCell>
                        <TableCell>{(r.total_amount || 0).toLocaleString("vi-VN")} ₫</TableCell>
                        <TableCell className="text-sm">
                          {format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={r.payment_status === "completed" ? "default" : "secondary"}>
                            {r.payment_status === "completed" ? "Đã TT" : "Chờ TT"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {(r.tickets || []).map((t: any, i: number) => (
                            <div key={i} className="text-xs font-mono flex items-center gap-1">
                              {t.ticket_code}
                              {t.is_checked_in && <Badge variant="default" className="text-[10px] px-1 py-0">✓</Badge>}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => setTicketToDelete({ id: t.id, code: t.ticket_code })}
                                title="Xoá vé (vi phạm)"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile */}
              <div className="md:hidden space-y-3">
                {filteredRegistrations.map((r: any) => (
                  <div key={r.id} className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-2">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{r.user_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{r.user_email}</p>
                      </div>
                      <Badge variant={r.payment_status === "completed" ? "default" : "secondary"} className="text-xs shrink-0">
                        {r.payment_status === "completed" ? "Đã TT" : "Chờ TT"}
                      </Badge>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>SL: <strong className="text-foreground">{r.quantity}</strong></span>
                      <span>Tổng: <strong className="text-foreground">{(r.total_amount || 0).toLocaleString("vi-VN")} ₫</strong></span>
                      <span>{format(toZonedTime(new Date(r.created_at), VN_TIMEZONE), "dd/MM HH:mm")}</span>
                    </div>
                    {r.tickets?.length > 0 && (
                      <div className="border-t border-white/10 pt-1.5 flex flex-wrap gap-1">
                        {r.tickets.map((t: any, i: number) => (
                          <span key={i} className="text-[10px] font-mono bg-white/10 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                            {t.ticket_code} {t.is_checked_in ? "✓" : ""}
                            <button
                              type="button"
                              onClick={() => setTicketToDelete({ id: t.id, code: t.ticket_code })}
                              className="text-destructive hover:opacity-80"
                              aria-label="Xoá vé"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {searchQuery || statusFilter !== "all" ? "Không tìm thấy kết quả" : "Chưa có đơn đăng ký nào"}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!ticketToDelete} onOpenChange={(open) => !open && setTicketToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá vé vi phạm?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp xoá vé <strong className="font-mono">{ticketToDelete?.code}</strong>. Hành động này không thể hoàn tác.
              Vé sẽ bị vô hiệu hoá ngay lập tức và người dùng sẽ không còn truy cập được.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDeleteTicket(); }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Đang xoá..." : "Xoá vé"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={syncDialogOpen} onOpenChange={setSyncDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thiết lập đồng bộ Google Sheets</DialogTitle>
            <DialogDescription>
              Chọn sheet đích. Hệ thống sẽ tạo 3 tab giống file Excel: Tổng quan, Vé thường &amp; Thủ công, Vé SV FPT.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Google Sheet</Label>
              <select
                value={selectedSheetId}
                onChange={(e) => setSelectedSheetId(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">-- Chọn sheet --</option>
                {googleSheets?.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {(!googleSheets || googleSheets.length === 0) && (
                <p className="text-xs text-muted-foreground">
                  Chưa có Google Sheet nào. Vào trang Google Sheets để thêm.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Tiền tố tên tab</Label>
              <Input
                value={syncTabPrefix}
                onChange={(e) => setSyncTabPrefix(e.target.value)}
                placeholder="Ví dụ: Sự kiện X - 24/04 10:00"
                maxLength={60}
              />
              <p className="text-xs text-muted-foreground">
                Sẽ tạo: "{syncTabPrefix.trim() || "..."} - Tổng quan", " - Vé thường &amp; TC", " - Vé SV FPT".
              </p>
            </div>
            <div className="space-y-2">
              <Label>Chế độ đồng bộ</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSyncMode("full")}
                  className={`text-left p-3 rounded-md border text-sm transition-colors ${
                    syncMode === "full"
                      ? "border-primary bg-primary/10"
                      : "border-input hover:bg-accent/50"
                  }`}
                >
                  <div className="font-semibold">Đầy đủ</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Bao gồm doanh thu, tổng tiền, phương thức, mã giao dịch.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSyncMode("info_only")}
                  className={`text-left p-3 rounded-md border text-sm transition-colors ${
                    syncMode === "info_only"
                      ? "border-primary bg-primary/10"
                      : "border-input hover:bg-accent/50"
                  }`}
                >
                  <div className="font-semibold">Chỉ thông tin</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Ẩn toàn bộ thông tin liên quan tới tiền & thanh toán.
                  </div>
                </button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSyncDialogOpen(false)} disabled={isSyncing}>
              Huỷ
            </Button>
            <Button onClick={setupNewSync} disabled={isSyncing || !selectedSheetId || !syncTabPrefix.trim()}>
              {isSyncing ? <><FancySpinner className="h-4 w-4 mr-2" /> Đang tạo...</> : "Tạo & đồng bộ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Popup chọn: Cập nhật dữ liệu / Đổi sheet */}
      <Dialog open={syncChoiceOpen} onOpenChange={setSyncChoiceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đồng bộ Google Sheets</DialogTitle>
            <DialogDescription>
              Đang sync với sheet <strong>{getStoredConfig()?.sheetName || ""}</strong>. Bạn muốn làm gì?
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Button
              onClick={updateExistingSync}
              disabled={isSyncing}
              className="justify-start h-auto py-3"
            >
              <div className="text-left">
                <div className="font-semibold flex items-center gap-2">
                  {isSyncing && <FancySpinner className="h-4 w-4" />}
                  Cập nhật dữ liệu
                </div>
                <div className="text-xs opacity-80 mt-0.5 font-normal">
                  Ghi đè dữ liệu mới vào các tab đã tạo trước đó.
                </div>
              </div>
            </Button>
            <Button
              variant="outline"
              onClick={openNewSheetDialog}
              disabled={isSyncing}
              className="justify-start h-auto py-3"
            >
              <div className="text-left">
                <div className="font-semibold">Đổi sheet</div>
                <div className="text-xs opacity-80 mt-0.5 font-normal">
                  Chọn sheet khác và tạo bộ tab mới. Sheet cũ giữ nguyên.
                </div>
              </div>
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSyncChoiceOpen(false)} disabled={isSyncing}>
              Huỷ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isExporting}>
        <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" /> Đang xuất Excel
            </DialogTitle>
            <DialogDescription>{exportLabel || "Đang xử lý..."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Progress value={exportProgress} />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{exportDone}/{exportTotal} đơn</span>
              <span>{exportProgress}%</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EventAnalytics;
