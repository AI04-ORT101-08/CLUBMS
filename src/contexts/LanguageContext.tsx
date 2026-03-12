import { createContext, useContext, useEffect, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type SystemLanguage = "vi" | "en" | "ja";

interface LanguageContextType {
  language: SystemLanguage;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType>({ language: "vi", isLoading: true });

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["system-settings", "system_language"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("key", "system_language")
        .maybeSingle();
      if (error) throw error;
      return (data?.value as { language: SystemLanguage } | null)?.language || "vi";
    },
    staleTime: 1000 * 60 * 5,
  });

  return (
    <LanguageContext.Provider value={{ language: data || "vi", isLoading }}>
      {children}
    </LanguageContext.Provider>
  );
};
