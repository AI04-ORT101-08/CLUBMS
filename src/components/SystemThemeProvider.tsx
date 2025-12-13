import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type SystemTheme = "default" | "christmas" | "f1";

interface ThemeSettings {
  theme: SystemTheme;
}

interface SystemThemeProviderProps {
  children: React.ReactNode;
}

export const SystemThemeProvider = ({ children }: SystemThemeProviderProps) => {
  const { data: themeSettings } = useQuery({
    queryKey: ["system-settings", "system_theme"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("key", "system_theme")
        .maybeSingle();

      if (error) throw error;
      return (data?.value as unknown as ThemeSettings) || { theme: "default" };
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  useEffect(() => {
    const theme = themeSettings?.theme || "default";
    document.documentElement.setAttribute("data-theme", theme);
  }, [themeSettings?.theme]);

  return <>{children}</>;
};
