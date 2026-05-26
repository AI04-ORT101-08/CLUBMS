import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Trash2, FileSpreadsheet, ExternalLink, Copy, RefreshCw, Save, ArrowLeft, ShoppingCart } from "lucide-react";
import ShoppingModeSetup from "./ShoppingModeSetup";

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
  sheet_id: string;
  name: string;
  created_by: string | null;
  created_at: string;
  shopping_mode_config: ShoppingModeConfig | null;
}

interface SheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

const GoogleSheetsManagement = () => {
  const queryClient = useQueryClient();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newSheetId, setNewSheetId] = useState("");
  const [newSheetName, setNewSheetName] = useState("");
  const [serviceEmail, setServiceEmail] = useState("miraipay@miraipay-483311.iam.gserviceaccount.com");
  const [isCheckingAccess, setIsCheckingAccess] = useState(false);
  const [selectedSheet, setSelectedSheet] = useState<GoogleSheet | null>(null);
  const [sheetData, setSheetData] = useState<string[][]>([]);
  const [sheetTabs, setSheetTabs] = useState<SheetTab[]>([]);
  const [activeTab, setActiveTab] = useState("");
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editedCells, setEditedCells] = useState<Map<string, string>>(new Map());
  const [columnWidths, setColumnWidths] = useState<Map<number, number>>(new Map());
  const [rowHeights, setRowHeights] = useState<Map<number, number>>(new Map());
  const [resizingCol, setResizingCol] = useState<number | null>(null);
  const [resizingRow, setResizingRow] = useState<number | null>(null);
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [startWidth, setStartWidth] = useState(0);
  const [startHeight, setStartHeight] = useState(0);
  const [showShoppingModeSetup, setShowShoppingModeSetup] = useState(false);

  // Fetch service email on mount
  useEffect(() => {
    const fetchServiceEmail = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('google-sheets', {
          body: { action: 'getServiceEmail' }
        });
        if (data?.email) {
          setServiceEmail(data.email);
        }
      } catch (error) {
        console.error('Failed to fetch service email:', error);
      }
    };
    fetchServiceEmail();
  }, []);

  // Fetch sheets from database
  const { data: sheets, isLoading } = useQuery({
    queryKey: ["google-sheets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("google_sheets")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data.map(sheet => ({
        ...sheet,
        shopping_mode_config: sheet.shopping_mode_config as unknown as ShoppingModeConfig | null
      })) as GoogleSheet[];
    },
  });

  // Add sheet mutation
  const addSheetMutation = useMutation({
    mutationFn: async ({ sheetId, name }: { sheetId: string; name: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from("google_sheets")
        .insert({
          sheet_id: sheetId,
          name: name,
          created_by: user?.id
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["google-sheets"] });
      setIsAddDialogOpen(false);
      setNewSheetId("");
      setNewSheetName("");
      toast.success("Đã thêm sheet thành công!");
    },
    onError: (error: any) => {
      if (error.code === '23505') {
        toast.error("Sheet ID này đã được thêm trước đó");
      } else {
        toast.error("Không thể thêm sheet: " + error.message);
      }
    },
  });

  // Delete sheet mutation
  const deleteSheetMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("google_sheets")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["google-sheets"] });
      toast.success("Đã xóa sheet!");
    },
    onError: (error: any) => {
      toast.error("Không thể xóa sheet: " + error.message);
    },
  });

  // Extract sheet ID from URL or use as-is if it's already an ID
  const extractSheetId = (input: string): string | null => {
    const trimmed = input.trim();
    
    // Try to extract from URL patterns
    // https://docs.google.com/spreadsheets/d/SHEET_ID/edit
    // https://docs.google.com/spreadsheets/d/SHEET_ID/edit#gid=0
    const urlPattern = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/;
    const match = trimmed.match(urlPattern);
    
    if (match) {
      return match[1];
    }
    
    // If no URL pattern found, check if it looks like a valid ID (alphanumeric with dashes/underscores)
    if (/^[a-zA-Z0-9-_]+$/.test(trimmed) && trimmed.length > 10) {
      return trimmed;
    }
    
    return null;
  };

  const checkAccessAndAdd = async () => {
    if (!newSheetId.trim()) {
      toast.error("Vui lòng nhập link Google Sheet");
      return;
    }

    const sheetId = extractSheetId(newSheetId);
    if (!sheetId) {
      toast.error("Link không hợp lệ. Vui lòng copy đúng link Google Sheet.");
      return;
    }

    setIsCheckingAccess(true);
    try {
      const { data, error } = await supabase.functions.invoke('google-sheets', {
        body: { action: 'getMetadata', sheetId: sheetId }
      });

      if (error) throw error;

      if (data.error === 'permission_denied') {
        toast.error(data.message);
        return;
      }

      if (!data.success) {
        toast.error(data.error || "Không thể truy cập sheet");
        return;
      }

      // Use sheet title as default name if not provided
      const name = newSheetName.trim() || data.title || "Untitled Sheet";
      
      await addSheetMutation.mutateAsync({ sheetId: sheetId, name });
    } catch (error: any) {
      console.error('Error checking access:', error);
      toast.error("Lỗi khi kiểm tra quyền truy cập: " + error.message);
    } finally {
      setIsCheckingAccess(false);
    }
  };

  const loadSheetData = async (sheet: GoogleSheet, tabTitle?: string) => {
    setIsLoadingData(true);
    try {
      // First get metadata to know available tabs
      const { data: metaData, error: metaError } = await supabase.functions.invoke('google-sheets', {
        body: { action: 'getMetadata', sheetId: sheet.sheet_id }
      });

      if (metaError) throw metaError;
      if (!metaData.success) throw new Error(metaData.error);

      setSheetTabs(metaData.sheets || []);
      
      const targetTab = tabTitle || metaData.sheets?.[0]?.title || 'Sheet1';
      setActiveTab(targetTab);

      // Load data from the target tab
      const { data, error } = await supabase.functions.invoke('google-sheets', {
        body: { 
          action: 'read', 
          sheetId: sheet.sheet_id,
          range: `'${targetTab}'!A:ZZ`
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setSheetData(data.values || []);
      setEditedCells(new Map());
    } catch (error: any) {
      console.error('Error loading sheet data:', error);
      toast.error("Không thể tải dữ liệu sheet: " + error.message);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleCellChange = (rowIndex: number, colIndex: number, value: string) => {
    const key = `${rowIndex}-${colIndex}`;
    setEditedCells(prev => new Map(prev).set(key, value));
    
    // Update local data
    setSheetData(prev => {
      const newData = [...prev];
      if (!newData[rowIndex]) {
        newData[rowIndex] = [];
      }
      newData[rowIndex][colIndex] = value;
      return newData;
    });
  };

  const saveChanges = async () => {
    if (!selectedSheet || editedCells.size === 0) return;

    setIsSaving(true);
    try {
      // Update the entire sheet
      const { data, error } = await supabase.functions.invoke('google-sheets', {
        body: { 
          action: 'update', 
          sheetId: selectedSheet.sheet_id,
          range: `'${activeTab}'!A1`,
          values: sheetData
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      setEditedCells(new Map());
      toast.success("Đã lưu thay đổi!");
    } catch (error: any) {
      console.error('Error saving changes:', error);
      toast.error("Không thể lưu thay đổi: " + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const addRow = () => {
    const maxCols = Math.max(...sheetData.map(row => row?.length || 0), 1);
    setSheetData(prev => [...prev, new Array(maxCols).fill("")]);
  };

  const addColumn = () => {
    setSheetData(prev => prev.map(row => [...(row || []), ""]));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Đã sao chép!");
  };

  const saveShoppingModeConfig = async (config: ShoppingModeConfig) => {
    if (!selectedSheet) return;

    const { error } = await supabase
      .from("google_sheets")
      .update({ shopping_mode_config: JSON.parse(JSON.stringify(config)) })
      .eq("id", selectedSheet.id);

    if (error) throw error;
    
    // Update local state
    setSelectedSheet({ ...selectedSheet, shopping_mode_config: config });
    queryClient.invalidateQueries({ queryKey: ["google-sheets"] });
  };

  // Get column letters for shopping mode setup
  const getColumnLettersArray = (): string[] => {
    const maxCols = Math.max(...sheetData.map(row => row?.length || 0), 0);
    return Array.from({ length: maxCols }, (_, i) => getColumnLetter(i));
  };

  const getColumnWidth = (colIndex: number): number => {
    return columnWidths.get(colIndex) || 120;
  };

  const getRowHeight = (rowIndex: number): number => {
    return rowHeights.get(rowIndex) || 32;
  };

  const handleColumnResizeStart = (e: React.MouseEvent, colIndex: number) => {
    e.preventDefault();
    setResizingCol(colIndex);
    setStartX(e.clientX);
    setStartWidth(getColumnWidth(colIndex));
  };

  const handleRowResizeStart = (e: React.MouseEvent, rowIndex: number) => {
    e.preventDefault();
    setResizingRow(rowIndex);
    setStartY(e.clientY);
    setStartHeight(getRowHeight(rowIndex));
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (resizingCol !== null) {
        const diff = e.clientX - startX;
        const newWidth = Math.max(60, startWidth + diff);
        setColumnWidths(prev => new Map(prev).set(resizingCol, newWidth));
      }
      if (resizingRow !== null) {
        const diff = e.clientY - startY;
        const newHeight = Math.max(24, startHeight + diff);
        setRowHeights(prev => new Map(prev).set(resizingRow, newHeight));
      }
    };

    const handleMouseUp = () => {
      setResizingCol(null);
      setResizingRow(null);
    };

    if (resizingCol !== null || resizingRow !== null) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [resizingCol, resizingRow, startX, startY, startWidth, startHeight]);

  const getColumnLetter = (index: number): string => {
    let letter = '';
    while (index >= 0) {
      letter = String.fromCharCode((index % 26) + 65) + letter;
      index = Math.floor(index / 26) - 1;
    }
    return letter;
  };

  if (selectedSheet) {
    return (
      <Card className="border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => {
                setSelectedSheet(null);
                setSheetData([]);
                setSheetTabs([]);
                setEditedCells(new Map());
              }}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5 text-green-600" />
                  {selectedSheet.name}
                </CardTitle>
                <CardDescription className="font-mono text-xs">
                  {selectedSheet.sheet_id}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant={selectedSheet.shopping_mode_config?.enabled ? "default" : "outline"}
                size="sm"
                onClick={() => setShowShoppingModeSetup(true)}
                className={selectedSheet.shopping_mode_config?.enabled ? "bg-green-600 hover:bg-green-700" : ""}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                {selectedSheet.shopping_mode_config?.enabled ? "Chế độ mua hàng" : "Cài đặt mua hàng"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadSheetData(selectedSheet, activeTab)}
                disabled={isLoadingData}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoadingData ? 'animate-spin' : ''}`} />
                Làm mới
              </Button>
              {editedCells.size > 0 && (
                <Button
                  size="sm"
                  onClick={saveChanges}
                  disabled={isSaving}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {isSaving ? "Đang lưu..." : `Lưu (${editedCells.size})`}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(`https://docs.google.com/spreadsheets/d/${selectedSheet.sheet_id}`, '_blank')}
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Mở Google Sheets
              </Button>
            </div>
          </div>

          {/* Shopping Mode Setup Dialog */}
          <ShoppingModeSetup
            open={showShoppingModeSetup}
            onOpenChange={setShowShoppingModeSetup}
            sheetId={selectedSheet.id}
            columnLetters={getColumnLettersArray()}
            currentConfig={selectedSheet.shopping_mode_config}
            onSave={saveShoppingModeConfig}
          />
        </CardHeader>
        <CardContent>
          {sheetTabs.length > 0 && (
            <Tabs value={activeTab} onValueChange={(value) => {
              setActiveTab(value);
              loadSheetData(selectedSheet, value);
            }} className="mb-4">
              <TabsList>
                {sheetTabs.map(tab => (
                  <TabsTrigger key={tab.sheetId} value={tab.title}>
                    {tab.title}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )}

          {isLoadingData ? (
            <div className="flex items-center justify-center py-12">
              <FancySpinner className="h-8 w-8 text-primary" />
              <span className="ml-2">Đang tải dữ liệu...</span>
            </div>
          ) : sheetData.length > 0 ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={addRow}>
                  + Thêm hàng
                </Button>
                <Button variant="outline" size="sm" onClick={addColumn}>
                  + Thêm cột
                </Button>
              </div>
              {(() => {
                // Calculate max columns from all rows
                const maxCols = Math.max(...sheetData.map(row => row?.length || 0), 0);
                const columnIndices = Array.from({ length: maxCols }, (_, i) => i);
                
                return (
                  <div className={`overflow-auto max-h-[600px] border rounded-lg ${resizingCol !== null || resizingRow !== null ? 'select-none' : ''}`}>
                    <div className="inline-block min-w-full">
                      {/* Header row */}
                      <div className="flex sticky top-0 z-10 bg-muted">
                        {/* Corner cell */}
                        <div className="w-12 min-w-[48px] h-8 flex items-center justify-center border-r border-b bg-muted font-bold text-xs shrink-0">
                          #
                        </div>
                        {/* Column headers */}
                        {columnIndices.map((colIndex) => (
                          <div 
                            key={colIndex} 
                            className="relative flex items-center justify-center border-r border-b bg-muted font-bold text-xs shrink-0 h-8"
                            style={{ width: getColumnWidth(colIndex), minWidth: getColumnWidth(colIndex) }}
                          >
                            {getColumnLetter(colIndex)}
                            {/* Column resize handle */}
                            <div
                              className="absolute right-0 top-0 h-full w-2 cursor-col-resize hover:bg-primary/50 active:bg-primary z-20"
                              onMouseDown={(e) => handleColumnResizeStart(e, colIndex)}
                            />
                          </div>
                        ))}
                      </div>
                      
                      {/* Data rows */}
                      {sheetData.map((row, rowIndex) => (
                        <div 
                          key={rowIndex} 
                          className={`flex relative ${rowIndex % 2 === 0 ? 'bg-background' : 'bg-muted/30'}`}
                        >
                          {/* Row number cell */}
                          <div 
                            className="relative w-12 min-w-[48px] flex items-center justify-center border-r-2 border-b border-border bg-muted font-medium text-xs shrink-0"
                            style={{ height: getRowHeight(rowIndex), minHeight: getRowHeight(rowIndex) }}
                          >
                            {rowIndex + 1}
                          </div>
                          {/* Data cells - render for all columns */}
                          {columnIndices.map((colIndex) => (
                            <div 
                              key={colIndex} 
                              className="border-r border-b border-border shrink-0 relative"
                              style={{ 
                                width: getColumnWidth(colIndex), 
                                minWidth: getColumnWidth(colIndex),
                                height: getRowHeight(rowIndex),
                                minHeight: getRowHeight(rowIndex)
                              }}
                            >
                              <textarea
                                value={row?.[colIndex] || ""}
                                onChange={(e) => handleCellChange(rowIndex, colIndex, e.target.value)}
                                className={`w-full h-full px-2 py-1 text-sm border-0 resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 ${
                                  editedCells.has(`${rowIndex}-${colIndex}`) 
                                    ? 'bg-yellow-50 dark:bg-yellow-900/20' 
                                    : rowIndex % 2 === 0 ? 'bg-background' : 'bg-muted/30'
                                }`}
                                style={{ minHeight: getRowHeight(rowIndex) }}
                              />
                            </div>
                          ))}
                          {/* Row resize handle - spans entire row at bottom */}
                          <div
                            className="absolute bottom-0 left-0 right-0 h-1 cursor-row-resize hover:bg-primary z-20 group"
                            onMouseDown={(e) => handleRowResizeStart(e, rowIndex)}
                          >
                            <div className="w-full h-full opacity-0 group-hover:opacity-100 bg-primary transition-opacity" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Sheet trống hoặc chưa tải dữ liệu</p>
              <Button 
                variant="outline" 
                className="mt-4"
                onClick={() => loadSheetData(selectedSheet)}
              >
                Tải dữ liệu
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-green-600" />
              Quản lý Google Sheets
            </CardTitle>
            <CardDescription>
              Kết nối và chỉnh sửa Google Sheets trực tiếp
            </CardDescription>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Thêm Sheet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Thêm Google Sheet</DialogTitle>
                <DialogDescription>
                  Dán link Google Sheet vào đây
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="p-4 bg-secondary rounded-lg space-y-2">
                  <p className="text-sm font-medium">Bước 1: Share sheet cho Service Account</p>
                  <p className="text-xs text-muted-foreground">
                    Mở Google Sheet → Share → Thêm email dưới đây với quyền Editor:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-background p-2 rounded border break-all">
                      {serviceEmail || "Đang tải..."}
                    </code>
                    <Button 
                      variant="outline" 
                      size="icon"
                      onClick={() => copyToClipboard(serviceEmail)}
                      disabled={!serviceEmail}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="sheetId">Link Google Sheet *</Label>
                  <Input
                    id="sheetId"
                    value={newSheetId}
                    onChange={(e) => setNewSheetId(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                  />
                  <p className="text-xs text-muted-foreground">
                    Copy link từ thanh địa chỉ trình duyệt khi mở Google Sheet
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sheetName">Tên hiển thị (tùy chọn)</Label>
                  <Input
                    id="sheetName"
                    value={newSheetName}
                    onChange={(e) => setNewSheetName(e.target.value)}
                    placeholder="Để trống sẽ lấy tên từ Google Sheet"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Hủy
                </Button>
                <Button 
                  onClick={checkAccessAndAdd} 
                  disabled={isCheckingAccess || !newSheetId.trim()}
                >
                  {isCheckingAccess ? (
                    <>
                      <FancySpinner className="h-4 w-4 mr-2" />
                      Đang kiểm tra...
                    </>
                  ) : (
                    "Thêm Sheet"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <FancySpinner className="h-8 w-8 text-primary" />
          </div>
        ) : sheets && sheets.length > 0 ? (
          <div className="space-y-3">
            {sheets.map((sheet) => (
              <div
                key={sheet.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-secondary/50 transition-colors"
              >
                <div 
                  className="flex items-center gap-3 flex-1 cursor-pointer"
                  onClick={() => {
                    setSelectedSheet(sheet);
                    loadSheetData(sheet);
                  }}
                >
                  <FileSpreadsheet className="h-8 w-8 text-green-600" />
                  <div>
                    <p className="font-medium">{sheet.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {sheet.sheet_id}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(`https://docs.google.com/spreadsheets/d/${sheet.sheet_id}`, '_blank');
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Xác nhận xóa</AlertDialogTitle>
                        <AlertDialogDescription>
                          Bạn có chắc muốn xóa sheet "{sheet.name}" khỏi danh sách?
                          Điều này không xóa Google Sheet gốc.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Hủy</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteSheetMutation.mutate(sheet.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Xóa
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Chưa có Google Sheet nào được kết nối</p>
            <p className="text-sm mt-2">Nhấn "Thêm Sheet" để bắt đầu</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default GoogleSheetsManagement;
