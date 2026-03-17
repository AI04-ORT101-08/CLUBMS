import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_TAGS, getColorForIndex, setAllTags, type PostTag } from "@/lib/postTags";

export function usePostTags() {
  const [tags, setTags] = useState<PostTag[]>(DEFAULT_TAGS);
  const [loading, setLoading] = useState(true);

  const fetchTags = async () => {
    try {
      const { data } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "custom_tags")
        .maybeSingle();

      if (data) {
        const customTags = (data.value as unknown as { tags: { value: string; label: string }[] })?.tags || [];
        const customPostTags: PostTag[] = customTags.map((t, i) => {
          const colors = getColorForIndex(i);
          return { value: t.value, label: t.label, ...colors };
        });
        const merged = [...DEFAULT_TAGS, ...customPostTags.filter(ct => !DEFAULT_TAGS.some(dt => dt.value === ct.value))];
        setTags(merged);
        setAllTags(merged);
      } else {
        setTags(DEFAULT_TAGS);
        setAllTags(DEFAULT_TAGS);
      }
    } catch {
      setTags(DEFAULT_TAGS);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTags();

    const channel = supabase
      .channel("custom-tags-realtime")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "system_settings",
        filter: "key=eq.custom_tags",
      }, () => fetchTags())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  return { tags, loading, refetch: fetchTags };
}

/** Add a new custom tag to DB */
export async function addCustomTag(tagName: string): Promise<boolean> {
  const value = tagName.trim().toLowerCase().replace(/\s+/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const label = tagName.trim();

  // Get existing custom tags
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "custom_tags")
    .maybeSingle();

  const existingTags = (data?.value as unknown as { tags: { value: string; label: string }[] })?.tags || [];

  // Check duplicate
  if (existingTags.some(t => t.value === value) || DEFAULT_TAGS.some(t => t.value === value)) {
    return false;
  }

  const newTags = [...existingTags, { value, label }];

  if (data) {
    const { error } = await supabase
      .from("system_settings")
      .update({ value: { tags: newTags } as any })
      .eq("key", "custom_tags");
    return !error;
  } else {
    const { error } = await supabase
      .from("system_settings")
      .insert({ key: "custom_tags", value: { tags: newTags } as any });
    return !error;
  }
}

/** Remove a custom tag from DB (cannot remove default tags) */
export async function removeCustomTag(tagValue: string): Promise<boolean> {
  // Don't allow removing default tags
  if (DEFAULT_TAGS.some(t => t.value === tagValue)) {
    return false;
  }

  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "custom_tags")
    .maybeSingle();

  if (!data) return false;

  const existingTags = (data.value as unknown as { tags: { value: string; label: string }[] })?.tags || [];
  const newTags = existingTags.filter(t => t.value !== tagValue);

  const { error } = await supabase
    .from("system_settings")
    .update({ value: { tags: newTags } as any })
    .eq("key", "custom_tags");

  return !error;
}
