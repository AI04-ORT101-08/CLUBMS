import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useMaintenanceMode() {
  const queryClient = useQueryClient();

  const { data: isMaintenanceMode, isLoading } = useQuery({
    queryKey: ["maintenance-mode"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "maintenance_mode")
        .maybeSingle();

      if (error) {
        console.error("Error fetching maintenance mode:", error);
        return false;
      }

      // Parse the value - it should be { enabled: boolean }
      if (data?.value && typeof data.value === "object") {
        return (data.value as { enabled: boolean }).enabled === true;
      }

      return false;
    },
    refetchInterval: 30000, // Check every 30 seconds
  });

  const toggleMaintenanceMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data: existing } = await supabase
        .from("system_settings")
        .select("id")
        .eq("key", "maintenance_mode")
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("system_settings")
          .update({ 
            value: { enabled },
            updated_at: new Date().toISOString()
          })
          .eq("key", "maintenance_mode");

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("system_settings")
          .insert({
            key: "maintenance_mode",
            value: { enabled }
          });

        if (error) throw error;
      }

      return enabled;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["maintenance-mode"] });
    },
  });

  return {
    isMaintenanceMode: isMaintenanceMode ?? false,
    isLoading,
    toggleMaintenance: toggleMaintenanceMutation.mutate,
    isToggling: toggleMaintenanceMutation.isPending,
  };
}
