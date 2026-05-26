import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ShoppingCart, Users, Building2, X, Save } from "lucide-react";

import { FancySpinner } from "@/components/FancySpinner";
interface ShoppingModeConfig {
  enabled: boolean;
  mode?: "full" | "info_only";
  columns: {
    product_name: string;
    price?: string;
    quantity: string;
    total?: string;
  };
  assigned_members: string[];
  assigned_departments: string[];
}

interface ShoppingModeSetupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sheetId: string;
  columnLetters: string[];
  currentConfig: ShoppingModeConfig | null;
  onSave: (config: ShoppingModeConfig) => Promise<void>;
}

const DEPARTMENTS = ["nhân sự", "media", "content", "tài chính", "design"];

const ShoppingModeSetup = ({
  open,
  onOpenChange,
  sheetId,
  columnLetters,
  currentConfig,
  onSave
}: ShoppingModeSetupProps) => {
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState<ShoppingModeConfig>({
    enabled: true,
    mode: "full",
    columns: {
      product_name: "",
      price: "",
      quantity: "",
      total: ""
    },
    assigned_members: [],
    assigned_departments: []
  });

  // Fetch members
  const { data: members } = useQuery({
    queryKey: ["members-for-shopping"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("members")
        .select("id, name, email, department")
        .order("name");

      if (error) throw error;
      return data;
    },
  });

  // Initialize config from currentConfig
  useEffect(() => {
    if (currentConfig) {
      setConfig({ mode: "full", ...currentConfig });
    } else {
      setConfig({
        enabled: true,
        mode: "full",
        columns: {
          product_name: "",
          price: "",
          quantity: "",
          total: ""
        },
        assigned_members: [],
        assigned_departments: []
      });
    }
  }, [currentConfig, open]);

  const handleSave = async () => {
    const isFull = (config.mode ?? "full") === "full";
    if (!config.columns.product_name || !config.columns.quantity) {
      toast.error("Vui lòng chọn cột tên sản phẩm và số lượng");
      return;
    }
    if (isFull && (!config.columns.price || !config.columns.total)) {
      toast.error("Vui lòng chọn đầy đủ các cột giá và tổng tiền");
      return;
    }

    if (config.assigned_members.length === 0 && config.assigned_departments.length === 0) {
      toast.error("Vui lòng chọn ít nhất một thành viên hoặc ban");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(config);
      toast.success("Đã lưu cấu hình chế độ mua hàng!");
      onOpenChange(false);
    } catch (error: any) {
      toast.error("Lỗi: " + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleMember = (memberId: string) => {
    setConfig(prev => ({
      ...prev,
      assigned_members: prev.assigned_members.includes(memberId)
        ? prev.assigned_members.filter(id => id !== memberId)
        : [...prev.assigned_members, memberId]
    }));
  };

  const toggleDepartment = (dept: string) => {
    setConfig(prev => ({
      ...prev,
      assigned_departments: prev.assigned_departments.includes(dept)
        ? prev.assigned_departments.filter(d => d !== dept)
        : [...prev.assigned_departments, dept]
    }));
  };

  const getSelectedMemberNames = () => {
    if (!members) return [];
    return members
      .filter(m => config.assigned_members.includes(m.id))
      .map(m => m.name);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" />
            Cấu hình chế độ mua hàng
          </DialogTitle>
          <DialogDescription>
            Thiết lập các cột dữ liệu và phân công thành viên
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto space-y-6 py-4">
          {/* Mode Selection */}
          <div className="space-y-2">
            <Label>Chế độ</Label>
            <Tabs
              value={config.mode ?? "full"}
              onValueChange={(v) => setConfig(prev => ({ ...prev, mode: v as "full" | "info_only" }))}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="full">Đầy đủ (có giá tiền)</TabsTrigger>
                <TabsTrigger value="info_only">Chỉ thông tin</TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-xs text-muted-foreground">
              {(config.mode ?? "full") === "full"
                ? "Form sẽ có tên sản phẩm, giá, số lượng và tổng tiền."
                : "Form chỉ có tên sản phẩm và số lượng, không có thông tin tiền."}
            </p>
          </div>

          {/* Column Mapping */}
          <div className="space-y-4">
            <h3 className="font-medium flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm">1</span>
              Chọn cột dữ liệu
            </h3>
            <div className="grid grid-cols-2 gap-4 p-4 bg-secondary/50 rounded-lg">
              <div className="space-y-2">
                <Label>Cột tên sản phẩm</Label>
                <Select 
                  value={config.columns.product_name} 
                  onValueChange={(v) => setConfig(prev => ({
                    ...prev,
                    columns: { ...prev.columns, product_name: v }
                  }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn cột" />
                  </SelectTrigger>
                  <SelectContent>
                    {columnLetters.map(col => (
                      <SelectItem key={col} value={col}>Cột {col}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(config.mode ?? "full") === "full" && (
              <div className="space-y-2">
                <Label>Cột giá tiền</Label>
                <Select 
                  value={config.columns.price} 
                  onValueChange={(v) => setConfig(prev => ({
                    ...prev,
                    columns: { ...prev.columns, price: v }
                  }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn cột" />
                  </SelectTrigger>
                  <SelectContent>
                    {columnLetters.map(col => (
                      <SelectItem key={col} value={col}>Cột {col}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}

              <div className="space-y-2">
                <Label>Cột số lượng mua</Label>
                <Select 
                  value={config.columns.quantity} 
                  onValueChange={(v) => setConfig(prev => ({
                    ...prev,
                    columns: { ...prev.columns, quantity: v }
                  }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn cột" />
                  </SelectTrigger>
                  <SelectContent>
                    {columnLetters.map(col => (
                      <SelectItem key={col} value={col}>Cột {col}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(config.mode ?? "full") === "full" && (
              <div className="space-y-2">
                <Label>Cột tổng tiền</Label>
                <Select 
                  value={config.columns.total} 
                  onValueChange={(v) => setConfig(prev => ({
                    ...prev,
                    columns: { ...prev.columns, total: v }
                  }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn cột" />
                  </SelectTrigger>
                  <SelectContent>
                    {columnLetters.map(col => (
                      <SelectItem key={col} value={col}>Cột {col}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}
            </div>
          </div>

          {/* Member Assignment */}
          <div className="space-y-4">
            <h3 className="font-medium flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm">2</span>
              Phân công thành viên
            </h3>

            {/* Selected badges */}
            {(config.assigned_departments.length > 0 || config.assigned_members.length > 0) && (
              <div className="flex flex-wrap gap-2 p-3 bg-primary/10 rounded-lg">
                {config.assigned_departments.map(dept => (
                  <Badge key={dept} variant="default" className="gap-1 capitalize">
                    <Building2 className="h-3 w-3" />
                    Ban {dept}
                    <button onClick={() => toggleDepartment(dept)} className="ml-1 hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {getSelectedMemberNames().map(name => (
                  <Badge key={name} variant="secondary" className="gap-1">
                    <Users className="h-3 w-3" />
                    {name}
                    <button 
                      onClick={() => {
                        const member = members?.find(m => m.name === name);
                        if (member) toggleMember(member.id);
                      }} 
                      className="ml-1 hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <Tabs defaultValue="departments" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="departments" className="gap-2">
                  <Building2 className="h-4 w-4" />
                  Theo ban
                </TabsTrigger>
                <TabsTrigger value="members" className="gap-2">
                  <Users className="h-4 w-4" />
                  Thành viên lẻ
                </TabsTrigger>
              </TabsList>

              <TabsContent value="departments" className="mt-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DEPARTMENTS.map(dept => (
                    <div
                      key={dept}
                      className={`flex items-center gap-2 p-3 border rounded-lg cursor-pointer transition-colors ${
                        config.assigned_departments.includes(dept)
                          ? 'bg-primary/10 border-primary'
                          : 'hover:bg-secondary'
                      }`}
                      onClick={() => toggleDepartment(dept)}
                    >
                      <Checkbox 
                        checked={config.assigned_departments.includes(dept)}
                        onCheckedChange={() => toggleDepartment(dept)}
                      />
                      <span className="capitalize text-sm">Ban {dept}</span>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="members" className="mt-4">
                <ScrollArea className="h-[200px] border rounded-lg p-2">
                  <div className="space-y-1">
                    {members?.map(member => (
                      <div
                        key={member.id}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors ${
                          config.assigned_members.includes(member.id)
                            ? 'bg-primary/10'
                            : 'hover:bg-secondary'
                        }`}
                        onClick={() => toggleMember(member.id)}
                      >
                        <Checkbox 
                          checked={config.assigned_members.includes(member.id)}
                          onCheckedChange={() => toggleMember(member.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{member.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {member.email} • Ban {member.department}
                          </p>
                        </div>
                      </div>
                    ))}
                    {!members?.length && (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        Không có thành viên nào
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <FancySpinner className="h-4 w-4 mr-2" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Lưu cấu hình
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShoppingModeSetup;
