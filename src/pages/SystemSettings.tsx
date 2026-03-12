import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Palette, Globe } from "lucide-react";
import type { SystemLanguage } from "@/contexts/LanguageContext";

type SystemTheme = "default" | "christmas" | "f1";

interface ThemeSettings {
  theme: SystemTheme;
}

const THEME_OPTIONS: { value: SystemTheme; label: string; description: string }[] = [
  { value: "default", label: "Mặc định", description: "Theme hồng nhẹ nhàng, thanh lịch" },
  { value: "christmas", label: "Giáng sinh", description: "Màu đỏ và xanh lá mùa lễ hội" },
  { value: "f1", label: "Formula 1", description: "Đỏ racing và đen mạnh mẽ" },
];

const LANGUAGE_OPTIONS: { value: SystemLanguage; label: string; flag: string }[] = [
  { value: "vi", label: "Tiếng Việt", flag: "🇻🇳" },
  { value: "en", label: "English", flag: "🇬🇧" },
  { value: "ja", label: "日本語", flag: "🇯🇵" },
];

const SystemSettings = () => {
  const queryClient = useQueryClient();

  const { data: themeSettings, isLoading } = useQuery({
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
  });

  const { data: langSetting } = useQuery({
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
  });

  const updateTheme = useMutation({
    mutationFn: async (theme: SystemTheme) => {
      const { error } = await supabase
        .from("system_settings")
        .upsert({ key: "system_theme", value: { theme } }, { onConflict: "key" });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      toast.success("Đã cập nhật theme hệ thống");
    },
    onError: () => toast.error("Có lỗi khi cập nhật theme"),
  });

  const updateLanguage = useMutation({
    mutationFn: async (language: SystemLanguage) => {
      const { error } = await supabase
        .from("system_settings")
        .upsert({ key: "system_language", value: { language } }, { onConflict: "key" });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      toast.success("Đã cập nhật ngôn ngữ hệ thống");
    },
    onError: () => toast.error("Có lỗi khi cập nhật ngôn ngữ"),
  });

  useEffect(() => {
    const theme = themeSettings?.theme || "default";
    document.documentElement.setAttribute("data-theme", theme);
  }, [themeSettings?.theme]);

  if (isLoading) {
    return <div>Đang tải...</div>;
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Cài đặt hệ thống</h1>
        <p className="text-muted-foreground">Quản lý giao diện cho toàn bộ hệ thống</p>
      </div>

      {/* Language Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Ngôn ngữ hệ thống
          </CardTitle>
          <CardDescription>
            Chọn ngôn ngữ hiển thị cho toàn bộ hệ thống. Bài viết bằng ngôn ngữ khác sẽ có tùy chọn dịch tự động.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup
            value={langSetting || "vi"}
            onValueChange={(value: SystemLanguage) => updateLanguage.mutate(value)}
            className="grid gap-3"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <div
                key={option.value}
                className={`flex items-center space-x-4 p-4 border rounded-lg cursor-pointer transition-colors hover:bg-accent/50 ${
                  langSetting === option.value ? "border-primary bg-accent/30" : ""
                }`}
                onClick={() => updateLanguage.mutate(option.value)}
              >
                <RadioGroupItem value={option.value} id={`lang-${option.value}`} />
                <span className="text-2xl">{option.flag}</span>
                <Label htmlFor={`lang-${option.value}`} className="text-base font-medium cursor-pointer">
                  {option.label}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Theme Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            Theme hệ thống
          </CardTitle>
          <CardDescription>
            Chọn theme màu sắc cho toàn bộ hệ thống
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup
            value={themeSettings?.theme || "default"}
            onValueChange={(value: SystemTheme) => updateTheme.mutate(value)}
            className="grid gap-4"
          >
            {THEME_OPTIONS.map((option) => (
              <div
                key={option.value}
                className={`flex items-center space-x-4 p-4 border rounded-lg cursor-pointer transition-colors hover:bg-accent/50 ${
                  themeSettings?.theme === option.value ? "border-primary bg-accent/30" : ""
                }`}
                onClick={() => updateTheme.mutate(option.value)}
              >
                <RadioGroupItem value={option.value} id={`theme-${option.value}`} />
                <div className="flex-1">
                  <Label htmlFor={`theme-${option.value}`} className="text-base font-medium cursor-pointer">
                    {option.label}
                  </Label>
                  <p className="text-sm text-muted-foreground">{option.description}</p>
                </div>
                {option.value === "default" && (
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full bg-[hsl(0,73%,70%)]" />
                    <div className="w-4 h-4 rounded-full bg-[hsl(0,100%,95%)]" />
                  </div>
                )}
                {option.value === "christmas" && (
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full bg-[hsl(0,75%,45%)]" />
                    <div className="w-4 h-4 rounded-full bg-[hsl(120,40%,35%)]" />
                    <div className="w-4 h-4 rounded-full bg-[hsl(45,90%,50%)]" />
                  </div>
                )}
                {option.value === "f1" && (
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full bg-[hsl(0,100%,50%)]" />
                    <div className="w-4 h-4 rounded-full bg-[hsl(0,0%,15%)]" />
                  </div>
                )}
              </div>
            ))}
          </RadioGroup>
        </CardContent>
      </Card>
    </div>
  );
};

export default SystemSettings;
