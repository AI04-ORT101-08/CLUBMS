import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, X, Clock, UserPlus } from "lucide-react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { FancySpinner } from "@/components/FancySpinner";
type RegistrationRequest = {
  id: string;
  full_name: string;
  mssv: string;
  email: string;
  phone: string | null;
  department: string;
  status: string;
  created_at: string;
  handled_at: string | null;
  password_hash: string;
};

const RegistrationRequests = () => {
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState<RegistrationRequest | null>(null);
  const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);

  const { data: requests, isLoading } = useQuery({
    queryKey: ["registration-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("registration_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as RegistrationRequest[];
    },
  });

  const handleRequestMutation = useMutation({
    mutationFn: async ({ request, action }: { request: RegistrationRequest; action: "approve" | "reject" }) => {
      if (action === "approve") {
        // Call edge function to create account
        const { data, error } = await supabase.functions.invoke("approve-registration", {
          body: { requestId: request.id },
        });

        if (error) throw error;
        return data;
      } else {
        // Just update the status to rejected
        const { error } = await supabase
          .from("registration_requests")
          .update({
            status: "rejected",
            handled_at: new Date().toISOString(),
          })
          .eq("id", request.id);

        if (error) throw error;
      }
    },
    onSuccess: (data: any, { action }) => {
      queryClient.invalidateQueries({ queryKey: ["registration-requests"] });
      toast.success(action === "approve" ? "Đã phê duyệt và tạo tài khoản thành công" : "Đã từ chối yêu cầu đăng ký");
      if (action === "approve" && data?.weakPasswordReplaced) {
        toast.warning("Mật khẩu thành viên chọn quá yếu nên không được dùng. Hãy nhắc thành viên dùng 'Quên mật khẩu' để đặt lại.", { duration: 10000 });
      }
      setSelectedRequest(null);
      setActionType(null);
    },
    onError: (error: any) => {
      console.error("Handle request error:", error);
      toast.error(error.message || "Có lỗi xảy ra");
    },
  });

  const pendingRequests = requests?.filter((r) => r.status === "pending") || [];
  const processedRequests = requests?.filter((r) => r.status !== "pending") || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="text-yellow-600 border-yellow-600"><Clock className="h-3 w-3 mr-1" />Chờ duyệt</Badge>;
      case "approved":
        return <Badge variant="outline" className="text-green-600 border-green-600"><Check className="h-3 w-3 mr-1" />Đã duyệt</Badge>;
      case "rejected":
        return <Badge variant="outline" className="text-red-600 border-red-600"><X className="h-3 w-3 mr-1" />Đã từ chối</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Quản lý đăng ký
          </h1>
          <p className="text-muted-foreground">Phê duyệt hoặc từ chối các yêu cầu đăng ký thành viên</p>
        </div>

        {/* Pending Requests */}
        <Card className="border-primary/20 shadow-[var(--shadow-soft)] mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Yêu cầu chờ duyệt
              {pendingRequests.length > 0 && (
                <Badge className="ml-2">{pendingRequests.length}</Badge>
              )}
            </CardTitle>
            <CardDescription>Các yêu cầu đăng ký đang chờ phê duyệt</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <FancySpinner className="h-8 w-8 text-primary" />
              </div>
            ) : pendingRequests.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">Không có yêu cầu nào đang chờ duyệt</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Họ tên</TableHead>
                      <TableHead>MSSV</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>SĐT</TableHead>
                      <TableHead>Ban</TableHead>
                      <TableHead>Ngày gửi</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="font-medium">{request.full_name}</TableCell>
                        <TableCell>{request.mssv}</TableCell>
                        <TableCell>{request.email}</TableCell>
                        <TableCell>{request.phone || "-"}</TableCell>
                        <TableCell className="capitalize">{request.department}</TableCell>
                        <TableCell>{format(new Date(request.created_at), "dd/MM/yyyy HH:mm", { locale: vi })}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 border-green-600 hover:bg-green-50"
                              onClick={() => {
                                setSelectedRequest(request);
                                setActionType("approve");
                              }}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Duyệt
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-600 hover:bg-red-50"
                              onClick={() => {
                                setSelectedRequest(request);
                                setActionType("reject");
                              }}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Từ chối
                            </Button>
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

        {/* Processed Requests */}
        <Card className="border-primary/20 shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle>Lịch sử yêu cầu</CardTitle>
            <CardDescription>Các yêu cầu đã được xử lý</CardDescription>
          </CardHeader>
          <CardContent>
            {processedRequests.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">Chưa có yêu cầu nào được xử lý</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Họ tên</TableHead>
                      <TableHead>MSSV</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Ban</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày xử lý</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {processedRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="font-medium">{request.full_name}</TableCell>
                        <TableCell>{request.mssv}</TableCell>
                        <TableCell>{request.email}</TableCell>
                        <TableCell className="capitalize">{request.department}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>
                          {request.handled_at
                            ? format(new Date(request.handled_at), "dd/MM/yyyy HH:mm", { locale: vi })
                            : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Confirmation Dialog */}
        <AlertDialog open={!!selectedRequest && !!actionType} onOpenChange={() => { setSelectedRequest(null); setActionType(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {actionType === "approve" ? "Phê duyệt yêu cầu đăng ký?" : "Từ chối yêu cầu đăng ký?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {actionType === "approve" ? (
                  <>
                    Hệ thống sẽ tạo tài khoản cho <strong>{selectedRequest?.full_name}</strong> ({selectedRequest?.email}) 
                    và thêm vào danh sách thành viên ban <strong className="capitalize">{selectedRequest?.department}</strong>.
                  </>
                ) : (
                  <>
                    Yêu cầu đăng ký của <strong>{selectedRequest?.full_name}</strong> ({selectedRequest?.email}) sẽ bị từ chối.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction
                className={actionType === "approve" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
                onClick={() => {
                  if (selectedRequest && actionType) {
                    handleRequestMutation.mutate({ request: selectedRequest, action: actionType });
                  }
                }}
                disabled={handleRequestMutation.isPending}
              >
                {handleRequestMutation.isPending ? (
                  <FancySpinner className="h-4 w-4 mr-2" />
                ) : null}
                {actionType === "approve" ? "Phê duyệt" : "Từ chối"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  );
};

export default RegistrationRequests;
