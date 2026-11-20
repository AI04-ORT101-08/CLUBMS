import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Boolean flag stored in system_settings as { enabled: boolean }. */
export function useFeatureFlag(key: string, defaultValue = false) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["feature-flag", key],
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("value").eq("key", key).maybeSingle();
      if (error || !data?.value || typeof data.value !== "object") return defaultValue;
      return (data.value as { enabled?: boolean }).enabled === true;
    },
    staleTime: 60_000,
  });
  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data: existing } = await supabase.from("system_settings").select("id").eq("key", key).maybeSingle();
      const { error } = existing
        ? await supabase.from("system_settings").update({ value: { enabled }, updated_at: new Date().toISOString() }).eq("key", key)
        : await supabase.from("system_settings").insert({ key, value: { enabled } });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feature-flag", key] }),
  });
  return { enabled: data ?? defaultValue, isLoading, setEnabled: mutation.mutateAsync, isSaving: mutation.isPending };
}

export const useMiraiSpaceEnabled = () => useFeatureFlag("miraispace_enabled", false);
