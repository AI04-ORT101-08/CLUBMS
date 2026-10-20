import { useState, useEffect } from "react";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Upload, Download, Plus, Trash2, UserPlus, CheckCircle, XCircle, Shield, FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

type Member = {
  id: string;
  name: string;
  mssv: string;
  khoa: string | null;
  department: string;
  email: string | null;
  phone: string | null;
  avatar_url?: string | null;
};

type Department = "nhân sự" | "media" | "content" | "tài chính" | "design";

export default function Members() {
  const [members, setMembers] = useState<Member[]>([]);
  const [authUsers, setAuthUsers] = useState<string[]>([]);
  const [departmentLeaders, setDepartmentLeaders] = useState<Record<string, boolean>>({});
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);
  const [creatingAccountFor, setCreatingAccountFor] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    mssv: "",
    department: "" as Department,
    email: "",
    phone: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchMembers();
    fetchAuthUsers();
    fetchDepartmentLeaders();
  }, []);

  const fetchAuthUsers = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('check-member-accounts');
      if (error) throw error;
      
      setAuthUsers(data.emails || []);
    } catch (error) {
      console.error('Error fetching auth users:', error);
    }
  };

  const fetchDepartmentLeaders = async () => {
    try {
      // Get all profiles with their user_roles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email');
      
      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'department_leader');
      
      if (rolesError) throw rolesError;

      // Create a map of email to department_leader status
      const leaderEmails: Record<string, boolean> = {};
      roles?.forEach(role => {
        const profile = profiles?.find(p => p.id === role.user_id);
        if (profile?.email) {
          leaderEmails[profile.email.toLowerCase()] = true;
        }
      });

      setDepartmentLeaders(leaderEmails);
    } catch (error) {
      console.error('Error fetching department leaders:', error);
    }
  };

  const fetchMembers = async () => {
    const { data: membersData, error } = await supabase
      .from("members")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast({
        title: "Lỗi",
        description: "Không thể tải danh sách thành viên",
        variant: "destructive",
      });
      return;
    }

    // Fetch avatar URLs for members with email
    const memberEmails = membersData?.filter(m => m.email).map(m => m.email) || [];
    let profilesMap: Record<string, string | null> = {};
    
    if (memberEmails.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('email, avatar_url')
        .in('email', memberEmails);
      
      profilesMap = profiles?.reduce((acc, p) => {
        acc[p.email.toLowerCase()] = p.avatar_url;
        return acc;
      }, {} as Record<string, string | null>) || {};
    }

    // Merge avatar URLs with members
    const membersWithAvatars = membersData?.map(member => ({
      ...member,
      avatar_url: member.email ? profilesMap[member.email.toLowerCase()] : null,
    })) || [];

    setMembers(membersWithAvatars);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.email) {
      toast({
        title: "Lỗi",
        description: "Email là bắt buộc để tạo tài khoản đăng nhập",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase.from("members").insert([
      {
        name: formData.name,
        mssv: formData.mssv,
        department: formData.department,
        email: formData.email,
        phone: formData.phone || null,
      },
    ]);

    if (error) {
      toast({
        title: "Lỗi",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Thành công",
      description: "Đã thêm thành viên mới",
    });

    setIsAddDialogOpen(false);
    setFormData({ name: "", mssv: "", department: "" as Department, email: "", phone: "" });
    fetchMembers();
    fetchAuthUsers();
    fetchDepartmentLeaders();
  };

  const handleCreateAccount = async (member: Member) => {
    if (!member.email) {
      toast({
        title: "Lỗi",
        description: "Thành viên không có email",
        variant: "destructive",
      });
      return;
    }

    setCreatingAccountFor(member.id);
    try {
      const { error } = await supabase.functions.invoke('create-member-account', {
        body: { 
          email: member.email,
          mssv: member.mssv,
          fullName: member.name
        }
      });

      if (error) throw error;

      toast({
        title: "Thành công",
        description: `Đã tạo tài khoản cho ${member.name}`,
      });

      fetchAuthUsers();
    } catch (error: any) {
      console.error('Error creating account:', error);
      toast({
        title: "Lỗi",
        description: error.message || "Không thể tạo tài khoản",
        variant: "destructive",
      });
    } finally {
      setCreatingAccountFor(null);
    }
  };

  const confirmDeleteMember = async () => {
    if (!memberToDelete) return;

    try {
      const { data, error } = await supabase.functions.invoke('delete-member', {
        body: { memberId: memberToDelete.id }
      });

      if (error) throw error;

      toast({
        title: "Thành công",
        description: "Đã xóa thành viên và tài khoản liên quan",
      });

      fetchMembers();
      fetchAuthUsers();
    } catch (error: any) {
      console.error('Error deleting member:', error);
      toast({
        title: "Lỗi",
        description: error.message || "Không thể xóa thành viên",
        variant: "destructive",
      });
    } finally {
      setMemberToDelete(null);
    }
  };

  const downloadTemplate = () => {
    const template = [
      {
        "Tên": "",
        "MSSV": "",
        "Ban": "",
        "Email": "",
        "Số điện thoại": "",
      },
    ];

    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Mẫu thành viên");

    // Add instructions
    XLSX.utils.sheet_add_aoa(ws, [["Hướng dẫn: Ban gồm: nhân sự, media, content, tài chính, design"]], { origin: "A3" });

    XLSX.writeFile(wb, "mau_thanh_vien_clb.xlsx");

    toast({
      title: "Thành công",
      description: "Đã tải xuống file mẫu",
    });
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        const membersToInsert = jsonData.map((row: any) => ({
          name: row["Tên"],
          mssv: row["MSSV"],
          department: row["Ban"],
          email: row["Email"] || null,
          phone: row["Số điện thoại"] || null,
        }));

        // Filter out members without email
        const validMembers = membersToInsert.filter(m => m.email);
        if (validMembers.length < membersToInsert.length) {
          toast({
            title: "Cảnh báo",
            description: `${membersToInsert.length - validMembers.length} thành viên không có email sẽ bị bỏ qua`,
            variant: "destructive",
          });
        }

        if (validMembers.length === 0) {
          toast({
            title: "Lỗi",
            description: "Không có thành viên nào có email hợp lệ",
            variant: "destructive",
          });
          return;
        }

        const { error } = await supabase.from("members").insert(validMembers);

        if (error) {
          toast({
            title: "Lỗi",
            description: error.message,
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Thành công",
          description: `Đã thêm ${validMembers.length} thành viên`,
        });

        fetchMembers();
        fetchAuthUsers();
      } catch (error) {
        toast({
          title: "Lỗi",
          description: "Không thể đọc file Excel",
          variant: "destructive",
        });
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  const handleExportExcel = () => {
    if (members.length === 0) {
      toast({ title: "Thông báo", description: "Không có dữ liệu để xuất" });
      return;
    }

    const exportData = members.map((m, idx) => ({
      "STT": idx + 1,
      "Họ và tên": m.name,
      "MSSV": m.mssv,
      "Khóa": m.khoa || "",
      "Ban": m.department,
      "Email": m.email || "",
      "Số điện thoại": m.phone || "",
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws["!cols"] = [
      { wch: 5 }, { wch: 25 }, { wch: 12 }, { wch: 8 },
      { wch: 12 }, { wch: 30 }, { wch: 15 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Danh sách thành viên");
    XLSX.writeFile(wb, `Danh_sach_thanh_vien_${new Date().toISOString().slice(0, 10)}.xlsx`);

    toast({ title: "Thành công", description: `Đã xuất ${members.length} thành viên ra file Excel` });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <h1 className="text-2xl sm:text-4xl font-bold text-foreground">Quản lý thành viên</h1>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <a href="/user-management">Chuyển tài khoản Mirai Space</a>
            </Button>
            <Button onClick={handleExportExcel} variant="outline" size="sm">
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Xuất Excel</span>
              <span className="sm:hidden">Xuất</span>
            </Button>
            <Button onClick={downloadTemplate} variant="outline" size="sm">
              <Download className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Tải file mẫu</span>
              <span className="sm:hidden">Mẫu</span>
            </Button>
            <Button variant="outline" size="sm" className="relative">
              <Upload className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Import Excel</span>
              <span className="sm:hidden">Import</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </Button>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Thêm
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Thêm thành viên mới</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddMember} className="space-y-4">
                  <div>
                    <Label htmlFor="name">Tên *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="mssv">MSSV *</Label>
                    <Input
                      id="mssv"
                      value={formData.mssv}
                      onChange={(e) => setFormData({ ...formData, mssv: e.target.value })}
                      placeholder="AAXXXXXX"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="department">Ban *</Label>
                    <Select
                      value={formData.department}
                      onValueChange={(value: Department) =>
                        setFormData({ ...formData, department: value })
                      }
                      required
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn ban" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nhân sự">Nhân sự</SelectItem>
                        <SelectItem value="media">Media</SelectItem>
                        <SelectItem value="content">Content</SelectItem>
                        <SelectItem value="tài chính">Tài chính</SelectItem>
                        <SelectItem value="design">Design</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Số điện thoại</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    Thêm
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Danh sách thành viên ({members.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thành viên</TableHead>
                  <TableHead className="whitespace-nowrap">MSSV</TableHead>
                  <TableHead className="hidden md:table-cell">Khóa</TableHead>
                  <TableHead className="hidden sm:table-cell">Ban</TableHead>
                  <TableHead className="hidden lg:table-cell">Email</TableHead>
                  <TableHead className="hidden lg:table-cell">Số điện thoại</TableHead>
                  <TableHead className="hidden sm:table-cell">Tài khoản</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const hasAccount = member.email && authUsers.includes(member.email.toLowerCase());
                  const isLeader = member.email && departmentLeaders[member.email.toLowerCase()];
                  return (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={member.avatar_url || undefined} alt={member.name} />
                            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                              {member.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span>{member.name}</span>
                            {isLeader && (
                              <Badge variant="default" className="gap-1 w-fit">
                                <Shield className="h-3 w-3" />
                                Trưởng ban
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{member.mssv}</TableCell>
                      <TableCell className="hidden md:table-cell">{member.khoa}</TableCell>
                      <TableCell className="capitalize hidden sm:table-cell">{member.department}</TableCell>
                      <TableCell className="hidden lg:table-cell">{member.email || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell">{member.phone || "-"}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {!member.email ? (
                          <span className="flex items-center gap-1 text-muted-foreground text-sm">
                            <XCircle className="h-4 w-4" />
                            Không có email
                          </span>
                        ) : hasAccount ? (
                          <span className="flex items-center gap-1 text-green-600 text-sm">
                            <CheckCircle className="h-4 w-4" />
                            Đã có tài khoản
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCreateAccount(member)}
                            disabled={creatingAccountFor === member.id}
                          >
                            <UserPlus className="h-4 w-4 mr-1" />
                            {creatingAccountFor === member.id ? "Đang tạo..." : "Tạo tài khoản"}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setMemberToDelete(member)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          </CardContent>
        </Card>
      </main>

      <AlertDialog open={!!memberToDelete} onOpenChange={() => setMemberToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa thành viên</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa thành viên <strong>{memberToDelete?.name}</strong> (MSSV: {memberToDelete?.mssv})?
              <br /><br />
              <span className="text-destructive font-medium">
                Cảnh báo: Hành động này cũng sẽ xóa tài khoản đăng nhập liên quan và không thể hoàn tác!
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteMember} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
