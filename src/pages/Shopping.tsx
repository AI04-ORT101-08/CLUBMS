import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingCart, FileSpreadsheet, ArrowLeft } from "lucide-react";
import ShoppingForm from "@/components/ShoppingForm";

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

const Shopping = () => {
  const { user, userProfile } = useAuth();
  const [selectedSheet, setSelectedSheet] = useState<GoogleSheet | null>(null);

  // Fetch sheets with shopping mode enabled (RLS will automatically restrict to assigned users)
  const { data: assignedSheets, isLoading } = useQuery({
    queryKey: ["assigned-shopping-sheets", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("google_sheets")
        .select("*")
        .not("shopping_mode_config", "is", null);

      if (error) throw error;

      return data
        .map((sheet) => ({
          ...sheet,
          shopping_mode_config: sheet.shopping_mode_config as unknown as ShoppingModeConfig | null,
        }))
        .filter((sheet) => sheet.shopping_mode_config?.enabled) as GoogleSheet[];
    },
    enabled: !!user,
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
            memberName={userProfile?.full_name || user?.email || ""}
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
            <FancySpinner className="h-8 w-8 text-primary" />
          </div>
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
