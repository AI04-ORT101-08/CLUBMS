import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Upload, Trash2 } from "lucide-react";

interface FallingEffectSettings {
  type: "sakura" | "pandoru";
  enabled: boolean;
}

const SystemSettings = () => {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  // Fetch current settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["system-settings", "falling_effect"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("key", "falling_effect")
        .single();

      if (error) throw error;
      return data.value as unknown as FallingEffectSettings;
    },
  });

  // Fetch pandoru images
  const { data: pandoruImages } = useQuery({
    queryKey: ["pandoru-images"],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("pandoru-images")
        .list();

      if (error) throw error;
      return data;
    },
  });

  // Update settings mutation
  const updateSettings = useMutation({
    mutationFn: async (newSettings: Partial<FallingEffectSettings>) => {
      const updatedSettings = { ...settings, ...newSettings };
      const { error } = await supabase
        .from("system_settings")
        .update({ value: updatedSettings })
        .eq("key", "falling_effect");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      toast.success("Đã cập nhật cài đặt");
    },
    onError: () => {
      toast.error("Có lỗi khi cập nhật cài đặt");
    },
  });

  // Upload images
  const handleUpload = async (files: FileList) => {
    setUploading(true);
    try {
      const uploadPromises = Array.from(files).map(async (file) => {
        const fileExt = file.name.split(".").pop();
        const fileName = `${Math.random()}.${fileExt}`;
        const { error } = await supabase.storage
          .from("pandoru-images")
          .upload(fileName, file);

        if (error) throw error;
      });

      await Promise.all(uploadPromises);
      queryClient.invalidateQueries({ queryKey: ["pandoru-images"] });
      toast.success(`Đã upload ${files.length} hình ảnh`);
    } catch (error) {
      console.error(error);
      toast.error("Có lỗi khi upload hình ảnh");
    } finally {
      setUploading(false);
    }
  };

  // Delete image
  const deleteImage = useMutation({
    mutationFn: async (fileName: string) => {
      const { error } = await supabase.storage
        .from("pandoru-images")
        .remove([fileName]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pandoru-images"] });
      toast.success("Đã xóa hình ảnh");
    },
    onError: () => {
      toast.error("Có lỗi khi xóa hình ảnh");
    },
  });

  if (isLoading) {
    return <div>Đang tải...</div>;
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Cài đặt hệ thống</h1>
        <p className="text-muted-foreground">Quản lý giao diện và hiệu ứng cho toàn bộ hệ thống</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hiệu ứng rơi</CardTitle>
          <CardDescription>Tùy chỉnh hiệu ứng hoa anh đào hoặc hình ảnh tùy chỉnh rơi</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable/Disable */}
          <div className="flex items-center justify-between">
            <Label htmlFor="enable-effect">Bật hiệu ứng</Label>
            <Switch
              id="enable-effect"
              checked={settings?.enabled}
              onCheckedChange={(enabled) => updateSettings.mutate({ enabled })}
            />
          </div>

          {/* Effect Type */}
          <div className="space-y-3">
            <Label>Loại hiệu ứng</Label>
            <RadioGroup
              value={settings?.type}
              onValueChange={(type: "sakura" | "pandoru") =>
                updateSettings.mutate({ type })
              }
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="sakura" id="sakura" />
                <Label htmlFor="sakura" className="cursor-pointer">
                  Hoa anh đào (🌸)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="pandoru" id="pandoru" />
                <Label htmlFor="pandoru" className="cursor-pointer">
                  Hình ảnh Pandoru
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Pandoru Images Upload */}
          {settings?.type === "pandoru" && (
            <div className="space-y-4">
              <div>
                <Label>Upload hình ảnh Pandoru (PNG)</Label>
                <div className="mt-2">
                  <input
                    type="file"
                    accept="image/png"
                    multiple
                    onChange={(e) => {
                      if (e.target.files) handleUpload(e.target.files);
                    }}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={uploading}
                      asChild
                    >
                      <span className="cursor-pointer">
                        <Upload className="w-4 h-4 mr-2" />
                        {uploading ? "Đang upload..." : "Chọn hình ảnh"}
                      </span>
                    </Button>
                  </label>
                </div>
              </div>

              {/* Image List */}
              {pandoruImages && pandoruImages.length > 0 && (
                <div className="space-y-2">
                  <Label>Hình ảnh đã upload ({pandoruImages.length})</Label>
                  <div className="grid grid-cols-4 gap-4">
                    {pandoruImages.map((image) => {
                      const imageUrl = supabase.storage
                        .from("pandoru-images")
                        .getPublicUrl(image.name).data.publicUrl;

                      return (
                        <div
                          key={image.name}
                          className="relative group border rounded-lg overflow-hidden aspect-square"
                        >
                          <img
                            src={imageUrl}
                            alt={image.name}
                            className="w-full h-full object-cover"
                          />
                          <Button
                            size="icon"
                            variant="destructive"
                            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => deleteImage.mutate(image.name)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SystemSettings;
