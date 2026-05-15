import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import Navigation from "@/components/Navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import AdminSidebar from "@/components/AdminSidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Mail, Send, Search, Users, Filter, Eye, ChevronDown, ChevronUp, CheckCircle2 } from "lucide-react";
import { Wallet, Upload, Download, X, UserPlus } from "lucide-react";
import { FancySpinner } from "@/components/FancySpinner";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import * as XLSX from "xlsx";

const DEPARTMENTS = ["content", "design", "media", "nhân sự", "tài chính"];
const KHOA_OPTIONS = ["K17", "K18", "K19", "K20", "K21"];

interface Member {
  id: string;
  name: string;
  email: string | null;
  department: string;
  khoa: string | null;
  mssv: string;
}

interface FundOption {
  id: string;
  name: string;
}

const ClubEmail = () => {
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Filters
  const [searchName, setSearchName] = useState("");
  const [filterDept, setFilterDept] = useState<string>("all");
  const [filterKhoa, setFilterKhoa] = useState<string>("all");
  const [filterFundIds, setFilterFundIds] = useState<string[]>([]);
  const [filterFundStatus, setFilterFundStatus] = useState<string>("all"); // "all" | "paid" | "unpaid"

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Email content
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  // Preview
  const [showPreview, setShowPreview] = useState(false);
  const [showFilters, setShowFilters] = useState(true);

  // Result
  const [sendResult, setSendResult] = useState<{ sent: number; failed: number } | null>(null);

  // Animated count-up for result
  const [animatedSent, setAnimatedSent] = useState(0);
  const [animatedFailed, setAnimatedFailed] = useState(0);
  const [sendTotal, setSendTotal] = useState(0);

  // Mode: internal (members) or external (custom emails)
  const [mode, setMode] = useState<"internal" | "external">("internal");
  const [externalEmails, setExternalEmails] = useState<string[]>([]);
  const [externalInput, setExternalInput] = useState("");

  const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  const addExternalEmails = (raw: string) => {
    const parts = raw
      .split(/[\s,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const valid: string[] = [];
    const invalid: string[] = [];
    for (const p of parts) {
      if (isValidEmail(p)) valid.push(p.toLowerCase());
      else invalid.push(p);
    }
    setExternalEmails((prev) => Array.from(new Set([...prev, ...valid])));
    if (invalid.length > 0) toast.error(`Bỏ qua ${invalid.length} email không hợp lệ`);
    if (valid.length > 0) toast.success(`Đã thêm ${valid.length} email`);
  };

  const handleExcelUpload = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<any>(sheet, { header: 1 });
      const emails: string[] = [];
      for (const row of rows) {
        if (!row) continue;
        for (const cell of row as any[]) {
          if (typeof cell === "string" && isValidEmail(cell.trim())) {
            emails.push(cell.trim().toLowerCase());
          }
        }
      }
      if (emails.length === 0) {
        toast.error("Không tìm thấy email hợp lệ trong file");
        return;
      }
      setExternalEmails((prev) => Array.from(new Set([...prev, ...emails])));
      toast.success(`Đã nhập ${emails.length} email từ file`);
    } catch (err) {
      console.error(err);
      toast.error("Lỗi đọc file Excel");
    }
  };

  const downloadSampleExcel = () => {
    const data = [
      ["email"],
      ["example1@gmail.com"],
      ["example2@gmail.com"],
      ["example3@fpt.edu.vn"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Emails");
    XLSX.writeFile(wb, "mau-email-ngoai.xlsx");
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const loadMembers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("members")
      .select("id, name, email, department, khoa, mssv")
      .order("name");
    if (error) {
      toast.error("Lỗi tải danh sách thành viên");
      console.error(error);
    }
    setMembers((data as Member[]) || []);
    setLoading(false);
  };

  // Fetch funds
  const { data: funds = [] } = useQuery({
    queryKey: ["club-funds-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("club_funds")
        .select("id, name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as FundOption[];
    },
  });

  // Fetch fund payments + profiles for mapping
  const { data: fundPayments = [] } = useQuery({
    queryKey: ["fund-payments-all", filterFundIds],
    queryFn: async () => {
      if (filterFundIds.length === 0) return [];
      const { data, error } = await supabase
        .from("fund_payments")
        .select("fund_id, user_id, status")
        .in("fund_id", filterFundIds)
        .eq("status", "completed");
      if (error) throw error;
      return data;
    },
    enabled: filterFundIds.length > 0,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles-email-map"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email");
      if (error) throw error;
      return data;
    },
    enabled: filterFundIds.length > 0,
  });

  // Build email->userId map and paid sets per fund
  const fundFilterData = useMemo(() => {
    if (filterFundIds.length === 0 || filterFundStatus === "all") return null;
    const emailToUserId = new Map(profiles.map((p) => [p.email, p.id]));
    // For each selected fund, get the set of user_ids who paid
    const paidPerFund = new Map<string, Set<string>>();
    for (const fid of filterFundIds) {
      paidPerFund.set(fid, new Set(
        fundPayments.filter((p) => p.fund_id === fid).map((p) => p.user_id)
      ));
    }
    return { emailToUserId, paidPerFund };
  }, [filterFundIds, filterFundStatus, fundPayments, profiles]);

  const filtered = useMemo(() => {
    return members.filter((m) => {
      if (!m.email) return false;
      if (searchName && !m.name.toLowerCase().includes(searchName.toLowerCase())) return false;
      if (filterDept !== "all" && m.department !== filterDept) return false;
      if (filterKhoa !== "all" && m.khoa !== filterKhoa) return false;
      if (fundFilterData && filterFundIds.length > 0 && filterFundStatus !== "all") {
        const userId = fundFilterData.emailToUserId.get(m.email);
        for (const fid of filterFundIds) {
          const paidSet = fundFilterData.paidPerFund.get(fid)!;
          const hasPaid = userId ? paidSet.has(userId) : false;
          if (filterFundStatus === "paid" && !hasPaid) return false;
          if (filterFundStatus === "unpaid" && hasPaid) return false;
        }
      }
      return true;
    });
  }, [members, searchName, filterDept, filterKhoa, fundFilterData, filterFundIds, filterFundStatus]);

  const toggleAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((m) => m.id)));
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const selectedMembers = useMemo(
    () => filtered.filter((m) => selectedIds.has(m.id)),
    [filtered, selectedIds]
  );

  const buildHtml = (plainBody: string) => {
    const lines = plainBody.split("\n").map((l) => `<p style="margin:0 0 8px;font-size:14px;color:#333;">${l || "&nbsp;"}</p>`).join("");
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="background:linear-gradient(135deg,#ec4899,#f43f5e);padding:24px;border-radius:12px 12px 0 0;">
        <h1 style="color:#fff;margin:0;font-size:20px;">Mirai Japanese Club</h1>
      </div>
      <div style="background:#fff;padding:24px;border:1px solid #eee;border-top:none;border-radius:0 0 12px 12px;">
        ${lines}
      </div>
      <p style="text-align:center;font-size:11px;color:#999;margin-top:16px;">Email nội bộ từ CLB Mirai JC</p>
    </body></html>`;
  };

  const handleSend = async () => {
    if (!subject.trim()) return toast.error("Vui lòng nhập tiêu đề email");
    if (!body.trim()) return toast.error("Vui lòng nhập nội dung email");
    const emails = mode === "internal"
      ? selectedMembers.map((m) => m.email!)
      : externalEmails;
    if (emails.length === 0) return toast.error("Vui lòng chọn/nhập ít nhất 1 người nhận");

    setSending(true);
    setSendResult(null);
    setSendTotal(emails.length);
    setAnimatedSent(0);
    setAnimatedFailed(0);
    try {
      const { data, error } = await supabase.functions.invoke("send-club-email", {
        body: {
          subject: subject.trim(),
          htmlBody: buildHtml(body),
          recipientEmails: emails,
        },
      });
      if (error) throw error;
      const result = { sent: data?.sent || 0, failed: data?.failed || 0 };
      setSendResult(result);
      // Count-up animation
      const duration = 800;
      const steps = 30;
      const interval = duration / steps;
      let step = 0;
      const timer = setInterval(() => {
        step++;
        const progress = step / steps;
        setAnimatedSent(Math.round(result.sent * progress));
        setAnimatedFailed(Math.round(result.failed * progress));
        if (step >= steps) {
          clearInterval(timer);
          setAnimatedSent(result.sent);
          setAnimatedFailed(result.failed);
        }
      }, interval);
      if (data?.sent > 0) {
        toast.success(`Đã gửi thành công ${data.sent} email!`);
      }
      if (data?.failed > 0) {
        toast.error(`${data.failed} email gửi thất bại`);
      }
    } catch (err: any) {
      toast.error(err.message || "Lỗi gửi email");
    } finally {
      setSending(false);
    }
  };

  const recipientCount = mode === "internal" ? selectedMembers.length : externalEmails.length;

  return (
    <SidebarProvider defaultOpen={false}>
      <div className="min-h-screen w-full flex">
        <div className="flex-1">
          <Navigation />
          <div className="pt-20 pb-20 px-4 max-w-5xl mx-auto space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="h-6 w-6 text-pink-400" />
              <h1 className="text-2xl font-bold">Email nội bộ CLB</h1>
            </div>

            <Tabs value={mode} onValueChange={(v) => setMode(v as "internal" | "external")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="internal" className="gap-2">
                  <Users className="h-4 w-4" /> Thành viên CLB
                </TabsTrigger>
                <TabsTrigger value="external" className="gap-2">
                  <UserPlus className="h-4 w-4" /> Email ngoài
                </TabsTrigger>
              </TabsList>

              <TabsContent value="internal" className="mt-4">
                {/* Filters */}
                <Card>
                  <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowFilters(!showFilters)}>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Filter className="h-4 w-4" /> Lọc thành viên
                    <Badge variant="secondary" className="ml-2">
                      {filtered.length} người có email
                    </Badge>
                  </CardTitle>
                  {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </CardHeader>
              {showFilters && (
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Tìm theo tên</Label>
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Nhập tên..."
                          value={searchName}
                          onChange={(e) => setSearchName(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Ban</Label>
                      <Select value={filterDept} onValueChange={setFilterDept}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tất cả ban</SelectItem>
                          {DEPARTMENTS.map((d) => (
                            <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Khoá</Label>
                      <Select value={filterKhoa} onValueChange={setFilterKhoa}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tất cả khoá</SelectItem>
                          {KHOA_OPTIONS.map((k) => (
                            <SelectItem key={k} value={k}>{k}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Fund payment filter */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs flex items-center gap-1">
                        <Wallet className="h-3 w-3" /> Lọc theo quỹ
                      </Label>
                      <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-input bg-white/5 min-h-[40px]">
                        {funds.map((f) => {
                          const isSelected = filterFundIds.includes(f.id);
                          return (
                            <Badge
                              key={f.id}
                              variant={isSelected ? "default" : "outline"}
                              className={`cursor-pointer text-xs transition-colors ${isSelected ? "bg-pink-500/80 hover:bg-pink-500" : "hover:bg-white/10"}`}
                              onClick={() => {
                                setFilterFundIds((prev) =>
                                  prev.includes(f.id)
                                    ? prev.filter((x) => x !== f.id)
                                    : [...prev, f.id]
                                );
                              }}
                            >
                              {f.name}
                            </Badge>
                          );
                        })}
                        {funds.length === 0 && (
                          <span className="text-xs text-muted-foreground">Chưa có quỹ nào</span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Trạng thái nộp quỹ</Label>
                      <Select
                        value={filterFundStatus}
                        onValueChange={setFilterFundStatus}
                        disabled={filterFundIds.length === 0}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tất cả</SelectItem>
                          <SelectItem value="paid">Đã nộp (tất cả quỹ đã chọn)</SelectItem>
                          <SelectItem value="unpaid">Chưa nộp (ít nhất 1 quỹ đã chọn)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Member list */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={filtered.length > 0 && selectedIds.size === filtered.length}
                        onCheckedChange={toggleAll}
                      />
                      <span className="text-sm text-muted-foreground">
                        Chọn tất cả ({selectedIds.size}/{filtered.length})
                      </span>
                    </div>
                  </div>

                  {loading ? (
                    <div className="text-center py-6"><FancySpinner className="h-5 w-5 inline mr-2" />Đang tải...</div>
                  ) : (
                    <ScrollArea className="max-h-64">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-10"></TableHead>
                            <TableHead className="text-xs">Tên</TableHead>
                            <TableHead className="text-xs">Ban</TableHead>
                            <TableHead className="text-xs">Khoá</TableHead>
                            <TableHead className="text-xs">Email</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((m) => (
                            <TableRow key={m.id} className="cursor-pointer" onClick={() => toggleOne(m.id)}>
                              <TableCell>
                                <Checkbox checked={selectedIds.has(m.id)} onCheckedChange={() => toggleOne(m.id)} />
                              </TableCell>
                              <TableCell className="text-sm font-medium">{m.name}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs capitalize">{m.department}</Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">{m.khoa || "-"}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">{m.email}</TableCell>
                            </TableRow>
                          ))}
                          {filtered.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                                Không tìm thấy thành viên nào phù hợp.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  )}
                </CardContent>
              )}
            </Card>
              </TabsContent>

              <TabsContent value="external" className="mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <UserPlus className="h-4 w-4" /> Email ngoài
                      <Badge variant="secondary" className="ml-2">
                        {externalEmails.length} email
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Nhập email thủ công (cách nhau bởi dấu phẩy, dấu cách hoặc xuống dòng) hoặc tải lên file Excel.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => document.getElementById("excel-upload-input")?.click()}
                      >
                        <Upload className="h-4 w-4 mr-2" /> Tải file Excel
                      </Button>
                      <input
                        id="excel-upload-input"
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleExcelUpload(f);
                          e.target.value = "";
                        }}
                      />
                      <Button variant="outline" size="sm" onClick={downloadSampleExcel}>
                        <Download className="h-4 w-4 mr-2" /> Tải file mẫu
                      </Button>
                      {externalEmails.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExternalEmails([])}
                          className="text-red-400 hover:text-red-300"
                        >
                          <X className="h-4 w-4 mr-2" /> Xoá tất cả
                        </Button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Nhập email thủ công</Label>
                      <div className="flex gap-2">
                        <Textarea
                          placeholder="vd: a@gmail.com, b@gmail.com&#10;c@fpt.edu.vn"
                          value={externalInput}
                          onChange={(e) => setExternalInput(e.target.value)}
                          rows={3}
                          className="resize-y flex-1"
                        />
                        <Button
                          variant="outline"
                          onClick={() => {
                            addExternalEmails(externalInput);
                            setExternalInput("");
                          }}
                          disabled={!externalInput.trim()}
                        >
                          Thêm
                        </Button>
                      </div>
                    </div>

                    {externalEmails.length > 0 && (
                      <div className="space-y-1">
                        <Label className="text-xs">Danh sách người nhận ({externalEmails.length})</Label>
                        <ScrollArea className="max-h-48 rounded-lg border border-input bg-white/5 p-2">
                          <div className="flex flex-wrap gap-1.5">
                            {externalEmails.map((email) => (
                              <Badge
                                key={email}
                                variant="outline"
                                className="text-xs gap-1 pr-1"
                              >
                                {email}
                                <button
                                  type="button"
                                  onClick={() => setExternalEmails((prev) => prev.filter((e) => e !== email))}
                                  className="hover:text-red-400 ml-0.5"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Compose */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="h-4 w-4" /> Soạn email
                </CardTitle>
                <CardDescription>
                  Email sẽ được gửi từ tài khoản SMTP đã cấu hình. Đã chọn {recipientCount} người nhận.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label>Tiêu đề</Label>
                  <Input
                    placeholder="VD: Thông báo sinh hoạt CLB tuần này"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Nội dung</Label>
                  <Textarea
                    placeholder="Nhập nội dung email..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={10}
                    className="resize-y"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowPreview(true)}
                    disabled={!body.trim()}
                  >
                    <Eye className="h-4 w-4 mr-2" /> Xem trước
                  </Button>
                  <Button
                    onClick={handleSend}
                    disabled={sending || recipientCount === 0 || !subject.trim() || !body.trim()}
                    className="bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700"
                  >
                    {sending ? (
                      <><FancySpinner className="h-4 w-4 mr-2" /> Đang gửi...</>
                    ) : (
                      <><Send className="h-4 w-4 mr-2" /> Gửi email ({recipientCount} người)</>
                    )}
                  </Button>
                </div>

                {/* Loading Animation */}
                {sending && (
                  <div className="rounded-lg border border-pink-500/30 bg-gradient-to-r from-pink-500/10 to-rose-500/10 p-4 mt-3 animate-fade-in">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <div className="h-10 w-10 rounded-full border-2 border-pink-400/30 border-t-pink-400 animate-spin" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">Đang gửi {sendTotal} email...</p>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-pink-400 to-rose-400 animate-[slide-in-right_1.5s_ease-in-out_infinite]" style={{ animationDirection: 'alternate' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {sendResult && (
                  <div className="rounded-lg border border-white/10 p-4 mt-3 animate-scale-in">
                    <div className="flex items-center gap-2 text-green-400">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="font-medium">Kết quả gửi email</span>
                    </div>
                    <div className="mt-2 text-sm space-y-1">
                      <p>✅ Gửi thành công: <strong className="text-lg text-green-400">{animatedSent}</strong></p>
                      {sendResult.failed > 0 && (
                        <p className="text-red-400">❌ Thất bại: <strong className="text-lg">{animatedFailed}</strong></p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        <AdminSidebar />
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Xem trước email</DialogTitle>
            <DialogDescription>Tiêu đề: {subject || "(chưa nhập)"}</DialogDescription>
          </DialogHeader>
          <div
            className="bg-white rounded-lg p-4"
            dangerouslySetInnerHTML={{ __html: buildHtml(body) }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreview(false)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
};

export default ClubEmail;