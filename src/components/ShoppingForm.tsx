import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ShoppingCart, Plus, Trash2, Send, Package } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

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

interface GoogleSheet {
  id: string;
  name: string;
  sheet_id: string;
  shopping_mode_config: ShoppingModeConfig | null;
}

interface ShoppingFormProps {
  sheet: GoogleSheet;
  memberName: string;
}

interface OrderItem {
  id: string;
  productName: string;
  price: number;
  quantity: number;
}

const ShoppingForm = ({ sheet, memberName }: ShoppingFormProps) => {
  const [items, setItems] = useState<OrderItem[]>([
    { id: crypto.randomUUID(), productName: "", price: 0, quantity: 1 }
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch sheet metadata to get available sheets
  const { data: sheetMetadata, isLoading: isLoadingMetadata } = useQuery({
    queryKey: ["sheet-metadata-shopping", sheet.sheet_id],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("google-sheets", {
        body: { action: "getMetadata", sheetId: sheet.sheet_id }
      });

      if (error) throw error;
      return data;
    },
  });

  const config = sheet.shopping_mode_config;
  const isInfoOnly = (config?.mode ?? "full") === "info_only";

  const addItem = () => {
    setItems([...items, { id: crypto.randomUUID(), productName: "", price: 0, quantity: 1 }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof OrderItem, value: string | number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  const calculateTotal = (price: number, quantity: number) => {
    return price * quantity;
  };

  const grandTotal = items.reduce((sum, item) => sum + calculateTotal(item.price, item.quantity), 0);

  const handleSubmit = async () => {
    if (!config) return;

    // Validate items
    const validItems = items.filter(item =>
      item.productName.trim() && item.quantity > 0 && (isInfoOnly || item.price > 0)
    );
    if (validItems.length === 0) {
      toast.error("Vui lòng nhập ít nhất một sản phẩm hợp lệ");
      return;
    }

    setIsSubmitting(true);

    try {
      // Get the first sheet name from metadata
      const firstSheetName = sheetMetadata?.sheets?.[0]?.title || "Sheet1";

      // Prepare data for each item
      for (const item of validItems) {
        const total = calculateTotal(item.price, item.quantity);
        
        // Create row data based on column config
        const rowData = [];
        const columns = config.columns;
        
        const allColumns = isInfoOnly
          ? [columns.product_name, columns.quantity]
          : [columns.product_name, columns.price!, columns.quantity, columns.total!];
        const maxCol = allColumns.reduce((max, col) => {
          const colIndex = col.charCodeAt(0) - 'A'.charCodeAt(0);
          return Math.max(max, colIndex);
        }, 0);

        // Create empty row with enough columns
        for (let i = 0; i <= maxCol; i++) {
          rowData.push("");
        }

        const productNameIndex = columns.product_name.charCodeAt(0) - 'A'.charCodeAt(0);
        const quantityIndex = columns.quantity.charCodeAt(0) - 'A'.charCodeAt(0);
        rowData[productNameIndex] = item.productName;
        rowData[quantityIndex] = item.quantity.toString();
        if (!isInfoOnly) {
          const priceIndex = columns.price!.charCodeAt(0) - 'A'.charCodeAt(0);
          const totalIndex = columns.total!.charCodeAt(0) - 'A'.charCodeAt(0);
          rowData[priceIndex] = item.price.toString();
          rowData[totalIndex] = total.toString();
        }

        // Append row to sheet
        const { error } = await supabase.functions.invoke("google-sheets", {
          body: {
            action: "append",
            sheetId: sheet.sheet_id,
            range: `${firstSheetName}!A:${String.fromCharCode('A'.charCodeAt(0) + maxCol)}`,
            values: [rowData]
          }
        });

        if (error) throw error;
      }

      toast.success(`Đã cập nhật ${validItems.length} sản phẩm lên sheet!`);
      
      // Reset form
      setItems([{ id: crypto.randomUUID(), productName: "", price: 0, quantity: 1 }]);
    } catch (error: any) {
      console.error("Error submitting order:", error);
      toast.error("Lỗi: " + (error.message || "Không thể cập nhật sheet"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingMetadata) {
    return (
      <Card>
        <CardContent className="py-16 flex items-center justify-center">
          <FancySpinner className="h-8 w-8 text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <ShoppingCart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle>{sheet.name}</CardTitle>
            <CardDescription>
              Người đặt: {memberName}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Column mapping info */}
        {config && (
          <div className="text-xs text-muted-foreground bg-secondary/50 p-3 rounded-lg">
            {isInfoOnly ? (
              <>Cột: Tên SP ({config.columns.product_name}) • SL ({config.columns.quantity})</>
            ) : (
              <>Cột: Tên SP ({config.columns.product_name}) • Giá ({config.columns.price}) • 
              SL ({config.columns.quantity}) • Tổng ({config.columns.total})</>
            )}
          </div>
        )}

        <div className="max-h-[400px] overflow-y-auto">
          <div className="space-y-4 pr-2">
            {items.map((item, index) => (
              <div 
                key={item.id} 
                className="p-4 border rounded-lg bg-card space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Sản phẩm {index + 1}</span>
                  </div>
                  {items.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2 space-y-2">
                    <Label>Tên sản phẩm</Label>
                    <Input
                      placeholder="Nhập tên sản phẩm"
                      value={item.productName}
                      onChange={(e) => updateItem(item.id, "productName", e.target.value)}
                    />
                  </div>

                  {!isInfoOnly && (
                  <div className="space-y-2">
                    <Label>Giá tiền (VNĐ)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={item.price || ""}
                      onChange={(e) => updateItem(item.id, "price", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  )}

                  <div className={`space-y-2 ${isInfoOnly ? "sm:col-span-2" : ""}`}>
                    <Label>Số lượng</Label>
                    <Input
                      type="number"
                      min={1}
                      placeholder="1"
                      value={item.quantity || ""}
                      onChange={(e) => updateItem(item.id, "quantity", parseInt(e.target.value) || 1)}
                    />
                  </div>
                </div>

                {!isInfoOnly && (
                <div className="flex justify-end">
                  <div className="text-sm">
                    Thành tiền: <span className="font-semibold text-primary">
                      {calculateTotal(item.price, item.quantity).toLocaleString("vi-VN")} VNĐ
                    </span>
                  </div>
                </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <Button variant="outline" onClick={addItem} className="w-full gap-2">
          <Plus className="h-4 w-4" />
          Thêm sản phẩm
        </Button>

        {!isInfoOnly && (
        <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
          <div className="flex justify-between items-center">
            <span className="font-medium">Tổng cộng ({items.length} sản phẩm)</span>
            <span className="text-xl font-bold text-primary">
              {grandTotal.toLocaleString("vi-VN")} VNĐ
            </span>
          </div>
        </div>
        )}

        <Button 
          onClick={handleSubmit} 
          disabled={isSubmitting}
          className="w-full gap-2"
          size="lg"
        >
          {isSubmitting ? (
            <>
              <FancySpinner className="h-4 w-4" />
              Đang gửi...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Xác nhận & Cập nhật lên Sheet
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};

export default ShoppingForm;
