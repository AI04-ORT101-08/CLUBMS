import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart, FileSpreadsheet, Loader2, ArrowLeft } from "lucide-react";
import ShoppingForm from "@/components/ShoppingForm";

interface ShoppingModeConfig {
  enabled: boolean;
  columns: {
    product_name: string;
    price: string;
    quantity: string;
    total: string;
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

const Shopping = () => {
  const { user } = useAuth();
  const [selectedSheet, setSelectedSheet] = useState<GoogleSheet | null>(null);

  // Fetch member info for current user
  const { data: currentMember } = useQuery({
    queryKey: ["current-member", user?.email],
    queryFn: async () => {
      if (!user?.email) return null;
      const { data, error } = await supabase
        .from("members")
        .select("id, name, department")
        .eq("email", user.email)
        .single();

      if (error) return null;
      return data;
    },
    enabled: !!user?.email,
  });

  // Fetch sheets with shopping mode enabled and user is assigned
  const { data: assignedSheets, isLoading } = useQuery({
    queryKey: ["assigned-shopping-sheets", currentMember?.id, currentMember?.department],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("google_sheets")
        .select("*")
        .not("shopping_mode_config", "is", null);

      if (error) throw error;

      // Filter sheets where user is assigned
      return data.filter(sheet => {
        const config = sheet.shopping_mode_config as unknown as ShoppingModeConfig | null;
        if (!config || !config.enabled) return false;

        // Check if member is directly assigned
        if (currentMember?.id && config.assigned_members?.includes(currentMember.id)) {
          return true;
        }

        // Check if member's department is assigned
        if (currentMember?.department && config.assigned_departments?.includes(currentMember.department)) {
          return true;
        }

        return false;
      }).map(sheet => ({
        ...sheet,
        shopping_mode_config: sheet.shopping_mode_config as unknown as ShoppingModeConfig | null
      })) as GoogleSheet[];
    },
    enabled: !!currentMember,
  });

  if (selectedSheet) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <Button 
            variant="ghost" 
            onClick={() => setSelectedSheet(null)}
            className="mb-4 gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Button>
          
          <ShoppingForm 
            sheet={selectedSheet} 
            memberName={currentMember?.name || user?.email || ""}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/20">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-primary/10 rounded-xl">
            <ShoppingCart className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Mua hàng</h1>
            <p className="text-muted-foreground">Nhập thông tin đơn hàng được phân công</p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !currentMember ? (
          <Card>
            <CardContent className="py-16 text-center">
              <p className="text-muted-foreground">
                Không tìm thấy thông tin thành viên. Vui lòng liên hệ Admin.
              </p>
            </CardContent>
          </Card>
        ) : assignedSheets && assignedSheets.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {assignedSheets.map(sheet => (
              <Card 
                key={sheet.id} 
                className="cursor-pointer transition-all hover:shadow-lg hover:border-primary/50"
                onClick={() => setSelectedSheet(sheet)}
              >
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500/10 rounded-lg">
                      <FileSpreadsheet className="h-5 w-5 text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg truncate">{sheet.name}</CardTitle>
                      <CardDescription className="truncate">
                        Bấm để nhập đơn hàng
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-16 text-center">
              <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">
                Bạn chưa được phân công mua hàng cho sheet nào.
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};

export default Shopping;
