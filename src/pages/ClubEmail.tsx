import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import Navigation from "@/components/Navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import AdminSidebar from "@/components/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Send, Search, Users, Filter, Eye, CheckCircle2 } from "lucide-react";
import { Upload, Download, X, UserPlus } from "lucide-react";
import { FancySpinner } from "@/components/FancySpinner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

import * as XLSX from "xlsx";
import AdminMenuTrigger from "@/components/AdminMenuTrigger";
import { buildClubEmail } from "@/lib/clubEmailTemplate";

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
  const [showFilters, setShowFilters] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Result
  const [sendResult, setSendResult] = useState<{ sent: number; failed: number } | null>(null);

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
    setLoadError(false);
    const { data, error } = await supabase
      .from("members")
      .select("id, name, email, department, khoa, mssv")
      .order("name");
    if (error) {
      setLoadError(true);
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
          const paidSet = fundFilterData.paidPerFund.get(fid);
          const hasPaid = userId ? (paidSet?.has(userId) ?? false) : false;
          if (filterFundStatus === "paid" && !hasPaid) return false;
          if (filterFundStatus === "unpaid" && hasPaid) return false;
        }
      }
      return true;
    });
  }, [members, searchName, filterDept, filterKhoa, fundFilterData, filterFundIds, filterFundStatus]);

  const allVisibleSelected = filtered.length > 0 && filtered.every(member => selectedIds.has(member.id));
  const toggleAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      for (const member of filtered) {
        if (allVisibleSelected) next.delete(member.id);
        else next.add(member.id);
      }
      return next;
    });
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

  const handleSend = async () => {
    if (!subject.trim()) return toast.error("Vui lòng nhập tiêu đề email");
    if (!body.trim()) return toast.error("Vui lòng nhập nội dung email");
    const emails = mode === "internal"
      ? selectedMembers.flatMap(m => m.email ? [m.email] : [])
      : externalEmails;
    if (emails.length === 0) return toast.error("Vui lòng chọn/nhập ít nhất 1 người nhận");

    setSending(true);
    setSendResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("send-club-email", {
        body: {
          subject: subject.trim(),
          htmlBody: buildClubEmail(body),
          textBody: body,
          recipientEmails: emails,
        },
      });
      if (error) throw error;
      const result = { sent: data?.sent || 0, failed: data?.failed || 0 };
      setSendResult(result);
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
        <div className="flex-1 min-w-0">
          <Navigation />
          <main className="pt-20 pb-24 px-4 sm:px-8 max-w-6xl mx-auto">
            <header className="flex items-center justify-between gap-3 border-b border-border pb-5 mb-6">
              <h1 className="text-2xl sm:text-3xl font-semibold">Email nội bộ</h1>
              <AdminMenuTrigger />
            </header>
            <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-8 lg:gap-10">
              <section className="min-w-0" aria-labelledby="recipients-heading">
                <div className="flex items-center justify-between mb-4 gap-2">
                  <h2 id="recipients-heading" className="text-lg font-semibold">Người nhận</h2>
                  <Badge variant="secondary">{recipientCount} đã chọn</Badge>
                </div>
                <Tabs value={mode} onValueChange={v => setMode(v as "internal" | "external")}>
                  <TabsList className="grid w-full grid-cols-2 h-11">
                    <TabsTrigger value="internal" className="gap-2 h-9"><Users className="h-4 w-4" />Thành viên CLB</TabsTrigger>
                    <TabsTrigger value="external" className="gap-2 h-9"><UserPlus className="h-4 w-4" />Email ngoài</TabsTrigger>
                  </TabsList>
                  <TabsContent value="internal" className="mt-4 space-y-3">
                    <div className="flex gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input aria-label="Tìm thành viên" placeholder="Tìm theo tên" value={searchName} onChange={e => setSearchName(e.target.value)} className="pl-9 h-11 bg-card" />
                      </div>
                      <Button variant={showFilters ? "secondary" : "outline"} className="h-11 gap-2" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><Filter className="h-4 w-4" />Lọc</Button>
                    </div>
                    {showFilters && <div className="space-y-4 py-3 border-y border-border">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2"><Label>Ban</Label><Select value={filterDept} onValueChange={setFilterDept}><SelectTrigger className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả ban</SelectItem>{DEPARTMENTS.map(d => <SelectItem key={d} value={d} className="capitalize">{d}</SelectItem>)}</SelectContent></Select></div>
                        <div className="space-y-2"><Label>Khóa</Label><Select value={filterKhoa} onValueChange={setFilterKhoa}><SelectTrigger className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả khóa</SelectItem>{KHOA_OPTIONS.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select></div>
                      </div>
                      <div className="space-y-2"><Label>Quỹ</Label><div className="flex flex-wrap gap-2">{funds.map(f => <Button key={f.id} variant={filterFundIds.includes(f.id) ? "secondary" : "outline"} size="sm" aria-pressed={filterFundIds.includes(f.id)} className="h-auto min-h-9 whitespace-normal text-left" onClick={() => setFilterFundIds(prev => prev.includes(f.id) ? prev.filter(id => id !== f.id) : [...prev,f.id])}>{f.name}</Button>)}{funds.length === 0 && <p className="text-sm text-muted-foreground">Chưa có quỹ</p>}</div></div>
                      <div className="space-y-2"><Label>Trạng thái nộp quỹ</Label><Select value={filterFundStatus} onValueChange={setFilterFundStatus} disabled={!filterFundIds.length}><SelectTrigger className="bg-card h-auto min-h-10 text-left [&>span]:whitespace-normal"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả</SelectItem><SelectItem value="paid">Đã nộp tất cả quỹ đã chọn</SelectItem><SelectItem value="unpaid">Chưa nộp các quỹ đã chọn</SelectItem></SelectContent></Select></div>
                      <Button variant="ghost" size="sm" onClick={() => {setFilterDept('all');setFilterKhoa('all');setFilterFundIds([]);setFilterFundStatus('all');setSearchName('');}}>Đặt lại bộ lọc</Button>
                    </div>}
                    <div className="flex items-center justify-between gap-2 py-1">
                      <label className="flex items-center gap-3 text-sm min-h-11 cursor-pointer"><Checkbox aria-label="Chọn tất cả thành viên hiển thị" checked={allVisibleSelected ? true : selectedMembers.length ? 'indeterminate' : false} onCheckedChange={toggleAll} />Chọn tất cả ({filtered.length})</label>
                      {selectedIds.size > 0 && <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Bỏ chọn</Button>}
                    </div>
                    <div className="h-72 sm:h-96 overflow-y-auto overscroll-contain border border-border rounded-lg bg-card divide-y divide-border">
                      {loading ? <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground"><FancySpinner className="h-4 w-4" />Đang tải thành viên</div> : loadError ? <div className="p-6 text-center space-y-3"><p className="text-sm text-destructive">Không tải được danh sách thành viên.</p><Button variant="outline" onClick={loadMembers}>Thử lại</Button></div> : filtered.length === 0 ? <p className="p-6 text-sm text-muted-foreground text-center">Không có thành viên phù hợp.</p> : filtered.map(m => <label key={m.id} className={`flex items-start gap-3 px-3 py-3 cursor-pointer hover:bg-accent transition-colors ${selectedIds.has(m.id) ? 'bg-primary/5' : ''}`}>
                        <Checkbox className="mt-1 shrink-0" checked={selectedIds.has(m.id)} onCheckedChange={() => toggleOne(m.id)} aria-label={`Chọn ${m.name}`} />
                        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{m.name}</span><span className="block text-xs text-muted-foreground break-all mt-1">{m.email}</span><span className="block text-xs text-muted-foreground capitalize mt-1">{m.department} · {m.khoa || 'Chưa có khóa'}</span></span>
                      </label>)}
                    </div>
                  </TabsContent>
                  <TabsContent value="external" className="mt-4 space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => document.getElementById('excel-upload-input')?.click()}><Upload className="h-4 w-4 mr-2" />Nhập Excel</Button>
                      <Button variant="ghost" size="sm" onClick={downloadSampleExcel}><Download className="h-4 w-4 mr-2" />File mẫu</Button>
                      <input id="excel-upload-input" type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => {const file=e.target.files?.[0];if(file) void handleExcelUpload(file);e.target.value='';}} />
                    </div>
                    <div className="space-y-2"><Label htmlFor="external-emails">Địa chỉ email</Label><Textarea id="external-emails" placeholder="email@example.com" value={externalInput} onChange={e => setExternalInput(e.target.value)} rows={4} className="bg-card resize-y" /><Button variant="outline" disabled={!externalInput.trim()} onClick={() => {addExternalEmails(externalInput);setExternalInput('');}}><UserPlus className="mr-2 h-4 w-4" />Thêm người nhận</Button></div>
                    {externalEmails.length > 0 && <div><div className="flex items-center justify-between mb-2"><span className="text-sm">{externalEmails.length} địa chỉ</span><Button variant="ghost" size="sm" className="text-destructive" onClick={() => setExternalEmails([])}>Xóa tất cả</Button></div><div className="max-h-72 overflow-y-auto border border-border rounded-lg bg-card divide-y divide-border">{externalEmails.map(email => <div key={email} className="flex items-center gap-2 px-3 py-2"><span className="flex-1 min-w-0 break-all text-sm">{email}</span><Button variant="ghost" size="icon" aria-label={`Xóa ${email}`} className="shrink-0" onClick={() => setExternalEmails(prev => prev.filter(e => e !== email))}><X className="h-4 w-4" /></Button></div>)}</div></div>}
                  </TabsContent>
                </Tabs>
              </section>
              <section className="min-w-0 lg:border-l lg:border-border lg:pl-8" aria-labelledby="compose-heading">
                <h2 id="compose-heading" className="text-lg font-semibold mb-4">Soạn thư</h2>
                <div className="space-y-5">
                  <div className="space-y-2"><Label htmlFor="email-subject">Tiêu đề</Label><Input id="email-subject" placeholder="Tiêu đề email" value={subject} onChange={e => setSubject(e.target.value)} className="h-11 bg-card" /></div>
                  <div className="space-y-2"><Label htmlFor="email-body">Nội dung</Label><Textarea id="email-body" placeholder="Nhập nội dung thư" value={body} onChange={e => setBody(e.target.value)} rows={14} className="bg-card min-h-72 resize-y leading-7" /></div>
                  <div className="flex flex-wrap gap-2 items-center justify-between border-t border-border pt-4">
                    <Button variant="outline" onClick={() => setShowPreview(true)} disabled={!body.trim()}><Eye className="h-4 w-4 mr-2" />Xem trước</Button>
                    <Button onClick={handleSend} disabled={sending || !recipientCount || !subject.trim() || !body.trim()} className="min-h-11">{sending ? <FancySpinner className="h-4 w-4 mr-2" /> : <Send className="h-4 w-4 mr-2" />}{sending ? 'Đang gửi…' : `Gửi thư (${recipientCount})`}</Button>
                  </div>
                  {sending && <p role="status" className="text-sm text-muted-foreground">Đang gửi email đến {recipientCount} người nhận…</p>}
                  {sendResult && <div role="status" className="border-t border-border pt-4 space-y-2"><p className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 text-success" />Kết quả gửi</p><p className="text-sm text-success">Đã gửi: {sendResult.sent}</p>{sendResult.failed > 0 && <p className="text-sm text-destructive">Không gửi được: {sendResult.failed}</p>}</div>}
                </div>
              </section>
            </div>
          </main>
        </div>
        <AdminSidebar />
      </div>
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl max-h-[85dvh] flex flex-col p-4 sm:p-6">
          <DialogHeader><DialogTitle>Xem trước email</DialogTitle><DialogDescription className="break-words">{subject || 'Chưa có tiêu đề'}</DialogDescription></DialogHeader>
          <iframe title="Nội dung email" sandbox="" srcDoc={buildClubEmail(body)} className="w-full min-h-0 h-[55dvh] border border-border rounded-lg bg-card" />
          <DialogFooter><Button variant="outline" onClick={() => setShowPreview(false)}>Đóng</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
};
export default ClubEmail;
