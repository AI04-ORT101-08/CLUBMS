import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Monitor, Plus, Trash2, Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";

interface Kiosk {
  id: string;
  name: string;
  description: string | null;
  password_hash: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const generatePassword = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let password = "";
  for (let i = 0; i < 8; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

const KioskManagement = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState(generatePassword());
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: kiosks = [], isLoading } = useQuery({
    queryKey: ["kiosks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kiosks")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Kiosk[];
    },
  });

  const createKiosk = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("kiosks").insert({
        name,
        description: description || null,
        password_hash: generatedPassword,
        created_by: user?.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kiosks"] });
      toast.success("Tạo kiosk thành công!");
      setIsCreateOpen(false);
      setName("");
      setDescription("");
      setGeneratedPassword(generatePassword());
    },
    onError: (error) => {
      console.error("Error creating kiosk:", error);
      toast.error("Không thể tạo kiosk");
    },
  });

  const toggleKiosk = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("kiosks")
        .update({ is_active })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kiosks"] });
      toast.success("Cập nhật trạng thái kiosk thành công!");
    },
    onError: (error) => {
      console.error("Error toggling kiosk:", error);
      toast.error("Không thể cập nhật trạng thái kiosk");
    },
  });

  const deleteKiosk = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("kiosks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kiosks"] });
      toast.success("Xóa kiosk thành công!");
    },
    onError: (error) => {
      console.error("Error deleting kiosk:", error);
      toast.error("Không thể xóa kiosk");
    },
  });

  const regeneratePassword = useMutation({
    mutationFn: async (id: string) => {
      const newPassword = generatePassword();
      const { error } = await supabase
        .from("kiosks")
        .update({ password_hash: newPassword })
        .eq("id", id);

      if (error) throw error;
      return newPassword;
    },
    onSuccess: (newPassword) => {
      queryClient.invalidateQueries({ queryKey: ["kiosks"] });
      toast.success(`Mật khẩu mới: ${newPassword}`, { duration: 10000 });
    },
    onError: (error) => {
      console.error("Error regenerating password:", error);
      toast.error("Không thể tạo lại mật khẩu");
    },
  });

  const copyPassword = (password: string) => {
    navigator.clipboard.writeText(password);
    toast.success("Đã sao chép mật khẩu!");
  };

  const copyKioskUrl = (id: string) => {
    const url = `${window.location.origin}/kiosk?id=${id}`;
    navigator.clipboard.writeText(url);
    toast.success("Đã sao chép đường dẫn kiosk!");
  };

  const togglePasswordVisibility = (id: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Monitor className="h-5 w-5" />
          Quản lý Kiosk
        </CardTitle>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Tạo Kiosk
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tạo Kiosk Mới</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Tên Kiosk</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Kiosk Sảnh A"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Mô tả (tùy chọn)</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả vị trí hoặc mục đích của kiosk"
                />
              </div>
              <div className="space-y-2">
                <Label>Mật khẩu (tự động tạo)</Label>
                <div className="flex gap-2">
                  <Input value={generatedPassword} readOnly className="font-mono" />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setGeneratedPassword(generatePassword())}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => copyPassword(generatedPassword)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Lưu lại mật khẩu này, bạn sẽ cần nó để truy cập kiosk
                </p>
              </div>
              <Button
                onClick={() => createKiosk.mutate()}
                disabled={!name || createKiosk.isPending}
                className="w-full"
              >
                {createKiosk.isPending ? "Đang tạo..." : "Tạo Kiosk"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">
            Đang tải...
          </div>
        ) : kiosks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            Chưa có kiosk nào. Nhấn "Tạo Kiosk" để bắt đầu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên</TableHead>
                  <TableHead>Mô tả</TableHead>
                  <TableHead>Mật khẩu</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Ngày tạo</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kiosks.map((kiosk) => (
                  <TableRow key={kiosk.id}>
                    <TableCell className="font-medium">{kiosk.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {kiosk.description || "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">
                          {visiblePasswords[kiosk.id]
                            ? kiosk.password_hash
                            : "••••••••"}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => togglePasswordVisibility(kiosk.id)}
                        >
                          {visiblePasswords[kiosk.id] ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => copyPassword(kiosk.password_hash)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={kiosk.is_active}
                        onCheckedChange={(checked) =>
                          toggleKiosk.mutate({ id: kiosk.id, is_active: checked })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      {format(new Date(kiosk.created_at), "dd/MM/yyyy HH:mm", {
                        locale: vi,
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyKioskUrl(kiosk.id)}
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          URL
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => regeneratePassword.mutate(kiosk.id)}
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Đổi mật khẩu
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Xóa Kiosk?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Bạn có chắc muốn xóa kiosk "{kiosk.name}"? Hành
                                động này không thể hoàn tác.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Hủy</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteKiosk.mutate(kiosk.id)}
                              >
                                Xóa
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default KioskManagement;
