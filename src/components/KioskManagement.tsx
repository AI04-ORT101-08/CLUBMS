import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Monitor, Plus, Trash2, Copy, Eye, EyeOff, RefreshCw, Banknote, CheckCircle2, Clock, Bell } from "lucide-react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";

interface Kiosk {
  id: string;
  name: string;
  description: string | null;
  password_hash: string;
  is_active: boolean;
  ticket_price: number;
  created_at: string;
  updated_at: string;
}

interface KioskTransaction {
  id: string;
  kiosk_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  quantity: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  transaction_code: string | null;
  created_at: string;
  confirmed_at: string | null;
  kiosks?: { name: string };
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
  const [ticketPrice, setTicketPrice] = useState<number>(0);
  const [generatedPassword, setGeneratedPassword] = useState(generatePassword());
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [pendingCashPayments, setPendingCashPayments] = useState<KioskTransaction[]>([]);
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

  // Fetch pending cash payments
  const { data: cashPayments = [] } = useQuery({
    queryKey: ["pending-cash-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kiosk_transactions")
        .select("*, kiosks(name)")
        .eq("payment_method", "cash")
        .eq("payment_status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as KioskTransaction[];
    },
  });

  // Real-time subscription for new cash payments
  useEffect(() => {
    const channel = supabase
      .channel("kiosk-transactions")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "kiosk_transactions",
          filter: "payment_method=eq.cash",
        },
        (payload) => {
          const newPayment = payload.new as KioskTransaction;
          if (newPayment.payment_status === "pending") {
            toast.info("Có giao dịch tiền mặt mới cần xác nhận!", {
              duration: 10000,
              action: {
                label: "Xem",
                onClick: () => {
                  queryClient.invalidateQueries({ queryKey: ["pending-cash-payments"] });
                },
              },
            });
            queryClient.invalidateQueries({ queryKey: ["pending-cash-payments"] });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "kiosk_transactions",
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["pending-cash-payments"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const createKiosk = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("kiosks").insert({
        name,
        description: description || null,
        password_hash: generatedPassword,
        ticket_price: ticketPrice,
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
      setTicketPrice(0);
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

  const updateKioskPrice = useMutation({
    mutationFn: async ({ id, ticket_price }: { id: string; ticket_price: number }) => {
      const { error } = await supabase
        .from("kiosks")
        .update({ ticket_price })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["kiosks"] });
      toast.success("Cập nhật giá vé thành công!");
    },
    onError: (error) => {
      console.error("Error updating price:", error);
      toast.error("Không thể cập nhật giá vé");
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

  const confirmCashPayment = useMutation({
    mutationFn: async (transactionId: string) => {
      const { error } = await supabase
        .from("kiosk_transactions")
        .update({
          payment_status: "completed",
          confirmed_by: user?.id,
          confirmed_at: new Date().toISOString(),
        })
        .eq("id", transactionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-cash-payments"] });
      toast.success("Đã xác nhận thanh toán!");
    },
    onError: (error) => {
      console.error("Error confirming payment:", error);
      toast.error("Không thể xác nhận thanh toán");
    },
  });

  const cancelCashPayment = useMutation({
    mutationFn: async (transactionId: string) => {
      const { error } = await supabase
        .from("kiosk_transactions")
        .update({
          payment_status: "cancelled",
          confirmed_by: user?.id,
          confirmed_at: new Date().toISOString(),
        })
        .eq("id", transactionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-cash-payments"] });
      toast.success("Đã hủy giao dịch!");
    },
    onError: (error) => {
      console.error("Error cancelling payment:", error);
      toast.error("Không thể hủy giao dịch");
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
      <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
          <Monitor className="h-5 w-5" />
          Quản lý Kiosk
          {cashPayments.length > 0 && (
            <Badge variant="destructive" className="animate-pulse">
              <Bell className="h-3 w-3 mr-1" />
              {cashPayments.length}
            </Badge>
          )}
        </CardTitle>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Tạo Kiosk
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[95vw] sm:max-w-lg">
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
                <Label htmlFor="ticketPrice">Giá vé (VNĐ)</Label>
                <Input
                  id="ticketPrice"
                  type="number"
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(parseInt(e.target.value) || 0)}
                  placeholder="Nhập giá vé"
                />
              </div>
              <div className="space-y-2">
                <Label>Mật khẩu (tự động tạo)</Label>
                <div className="flex gap-2">
                  <Input value={generatedPassword} readOnly className="font-mono flex-1" />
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
        <Tabs defaultValue="kiosks">
          <TabsList className="mb-4 w-full sm:w-auto flex-wrap h-auto">
            <TabsTrigger value="kiosks" className="text-xs sm:text-sm">Danh sách Kiosk</TabsTrigger>
            <TabsTrigger value="cash-payments" className="relative text-xs sm:text-sm">
              Tiền mặt
              {cashPayments.length > 0 && (
                <Badge variant="destructive" className="ml-1 sm:ml-2 h-4 w-4 sm:h-5 sm:w-5 p-0 flex items-center justify-center text-[10px] sm:text-xs">
                  {cashPayments.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="kiosks">
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                Đang tải...
              </div>
            ) : kiosks.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Chưa có kiosk nào. Nhấn "Tạo Kiosk" để bắt đầu.
              </div>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="block lg:hidden space-y-4">
                  {kiosks.map((kiosk) => (
                    <Card key={kiosk.id} className="border-primary/20">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-medium">{kiosk.name}</h3>
                            {kiosk.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">{kiosk.description}</p>
                            )}
                          </div>
                          <Switch
                            checked={kiosk.is_active}
                            onCheckedChange={(checked) =>
                              toggleKiosk.mutate({ id: kiosk.id, is_active: checked })
                            }
                          />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <p className="text-muted-foreground text-xs">Giá vé</p>
                            <div className="flex items-center gap-1 mt-1">
                              <Input
                                type="number"
                                className="w-20 h-7 text-xs"
                                value={kiosk.ticket_price}
                                onChange={(e) => {
                                  const newPrice = parseInt(e.target.value) || 0;
                                  updateKioskPrice.mutate({ id: kiosk.id, ticket_price: newPrice });
                                }}
                              />
                              <span className="text-xs text-muted-foreground">VNĐ</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-muted-foreground text-xs">Mật khẩu</p>
                            <div className="flex items-center gap-1 mt-1">
                              <span className="font-mono text-xs">
                                {visiblePasswords[kiosk.id] ? kiosk.password_hash : "••••••••"}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => togglePasswordVisibility(kiosk.id)}
                              >
                                {visiblePasswords[kiosk.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => copyPassword(kiosk.password_hash)}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          Tạo: {format(new Date(kiosk.created_at), "dd/MM/yyyy HH:mm", { locale: vi })}
                        </p>

                        <div className="flex flex-wrap gap-2 pt-2 border-t">
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => copyKioskUrl(kiosk.id)}>
                            <Copy className="h-3 w-3 mr-1" />
                            URL
                          </Button>
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => regeneratePassword.mutate(kiosk.id)}>
                            <RefreshCw className="h-3 w-3 mr-1" />
                            Đổi MK
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="destructive" size="sm">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="max-w-[90vw]">
                              <AlertDialogHeader>
                                <AlertDialogTitle>Xóa Kiosk?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Bạn có chắc muốn xóa kiosk "{kiosk.name}"?
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Hủy</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteKiosk.mutate(kiosk.id)}>
                                  Xóa
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên</TableHead>
                        <TableHead>Giá vé</TableHead>
                        <TableHead>Mật khẩu</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Ngày tạo</TableHead>
                        <TableHead className="text-right">Thao tác</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {kiosks.map((kiosk) => (
                        <TableRow key={kiosk.id}>
                          <TableCell>
                            <div>
                              <span className="font-medium">{kiosk.name}</span>
                              {kiosk.description && (
                                <p className="text-xs text-muted-foreground">{kiosk.description}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                className="w-28 h-8 text-sm"
                                value={kiosk.ticket_price}
                                onChange={(e) => {
                                  const newPrice = parseInt(e.target.value) || 0;
                                  updateKioskPrice.mutate({ id: kiosk.id, ticket_price: newPrice });
                                }}
                              />
                              <span className="text-xs text-muted-foreground">VNĐ</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm">
                                {visiblePasswords[kiosk.id] ? kiosk.password_hash : "••••••••"}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => togglePasswordVisibility(kiosk.id)}
                              >
                                {visiblePasswords[kiosk.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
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
                          <TableCell className="text-sm">
                            {format(new Date(kiosk.created_at), "dd/MM/yyyy HH:mm", { locale: vi })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => copyKioskUrl(kiosk.id)}>
                                <Copy className="h-3 w-3 mr-1" />
                                URL
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => regeneratePassword.mutate(kiosk.id)}>
                                <RefreshCw className="h-3 w-3 mr-1" />
                                Đổi MK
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
                                      Bạn có chắc muốn xóa kiosk "{kiosk.name}"? Hành động này không thể hoàn tác.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Hủy</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteKiosk.mutate(kiosk.id)}>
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
              </>
            )}
          </TabsContent>

          <TabsContent value="cash-payments">
            {cashPayments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Banknote className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm sm:text-base">Không có giao dịch tiền mặt nào đang chờ xác nhận</p>
              </div>
            ) : (
              <div className="space-y-3 sm:space-y-4">
                {cashPayments.map((payment) => (
                  <Card key={payment.id} className="border-primary/20">
                    <CardContent className="p-3 sm:p-4">
                      <div className="flex flex-col gap-3 sm:gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30 text-xs">
                              <Clock className="h-3 w-3 mr-1" />
                              Chờ xác nhận
                            </Badge>
                            <span className="text-xs sm:text-sm text-muted-foreground">
                              {payment.kiosks?.name || "Kiosk"}
                            </span>
                          </div>
                          <p className="font-medium text-sm sm:text-base">{payment.customer_name}</p>
                          <p className="text-xs sm:text-sm text-muted-foreground break-all">{payment.customer_email}</p>
                          {payment.customer_phone && (
                            <p className="text-xs sm:text-sm text-muted-foreground">{payment.customer_phone}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
                            <span>Số lượng: <strong>{payment.quantity} vé</strong></span>
                            <span>Tổng: <strong className="text-primary">{payment.total_amount.toLocaleString("vi-VN")} VNĐ</strong></span>
                          </div>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">
                            {format(new Date(payment.created_at), "dd/MM/yyyy HH:mm:ss", { locale: vi })}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 sm:flex-none"
                            onClick={() => cancelCashPayment.mutate(payment.id)}
                            disabled={cancelCashPayment.isPending}
                          >
                            Hủy
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => confirmCashPayment.mutate(payment.id)}
                            disabled={confirmCashPayment.isPending}
                            className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-none"
                          >
                            <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                            <span className="hidden sm:inline">Xác nhận đã nhận tiền</span>
                            <span className="sm:hidden">Xác nhận</span>
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default KioskManagement;
