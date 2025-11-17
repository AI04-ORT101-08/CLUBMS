import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { Upload, Trash2, Music } from "lucide-react";

interface FallingEffectSettings {
  type: "sakura" | "pandoru";
  enabled: boolean;
}

interface BackgroundMusicSettings {
  enabled: boolean;
  volume: number;
  currentFile: string | null;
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

  // Fetch background music settings
  const { data: musicSettings } = useQuery({
    queryKey: ["system-settings", "background_music"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .eq("key", "background_music")
        .single();

      if (error) throw error;
      return data.value as unknown as BackgroundMusicSettings;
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
      
      // Return image objects with URLs
      return data.map((image) => ({
        name: image.name,
        url: supabase.storage
          .from('pandoru-images')
          .getPublicUrl(image.name).data.publicUrl,
      }));
    },
  });

  // Fetch background music files
  const { data: musicFiles } = useQuery({
    queryKey: ["background-music"],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("background-music")
        .list();

      if (error) throw error;
      
      return data.map((file) => ({
        name: file.name,
        url: supabase.storage
          .from('background-music')
          .getPublicUrl(file.name).data.publicUrl,
      }));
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

  // Update music settings mutation
  const updateMusicSettings = useMutation({
    mutationFn: async (newSettings: Partial<BackgroundMusicSettings>) => {
      const updatedSettings = { ...musicSettings, ...newSettings };
      const { error } = await supabase
        .from("system_settings")
        .update({ value: updatedSettings })
        .eq("key", "background_music");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      toast.success("Đã cập nhật cài đặt nhạc nền");
    },
    onError: () => {
      toast.error("Có lỗi khi cập nhật cài đặt nhạc nền");
    },
  });

  // Upload music
  const handleMusicUpload = async (files: FileList) => {
    setUploading(true);
    try {
      const file = files[0]; // Only allow one file at a time
      if (!file) return;

      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const { error } = await supabase.storage
        .from("background-music")
        .upload(fileName, file);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["background-music"] });
      toast.success("Đã upload nhạc nền");
    } catch (error) {
      console.error(error);
      toast.error("Có lỗi khi upload nhạc nền");
    } finally {
      setUploading(false);
    }
  };

  // Delete music
  const deleteMusic = useMutation({
    mutationFn: async (fileName: string) => {
      const { error } = await supabase.storage
        .from("background-music")
        .remove([fileName]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["background-music"] });
      toast.success("Đã xóa nhạc nền");
    },
    onError: () => {
      toast.error("Có lỗi khi xóa nhạc nền");
    },
  });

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
                    {pandoruImages.map((image) => (
                      <div
                        key={image.name}
                        className="relative group border rounded-lg overflow-hidden aspect-square"
                      >
                        <img
                          src={image.url}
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
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Background Music Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Music className="h-5 w-5" />
            Nhạc nền
          </CardTitle>
          <CardDescription>
            Quản lý nhạc nền cho toàn bộ hệ thống
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <Label htmlFor="music-enabled">Bật nhạc nền</Label>
            <Switch
              id="music-enabled"
              checked={musicSettings?.enabled || false}
              onCheckedChange={(checked) =>
                updateMusicSettings.mutate({ enabled: checked })
              }
            />
          </div>

          {musicSettings?.enabled && (
            <>
              <div className="space-y-2">
                <Label>Âm lượng: {Math.round((musicSettings?.volume || 0.5) * 100)}%</Label>
                <Slider
                  value={[musicSettings?.volume || 0.5]}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={([value]) =>
                    updateMusicSettings.mutate({ volume: value })
                  }
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <Label>File nhạc hiện tại</Label>
                {musicSettings?.currentFile ? (
                  <div className="text-sm text-muted-foreground">
                    {musicSettings.currentFile}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    Chưa chọn file nhạc
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="music-upload">Upload nhạc mới (MP3)</Label>
                  <div className="mt-2">
                    <input
                      id="music-upload"
                      type="file"
                      accept="audio/mpeg,audio/mp3"
                      onChange={(e) => {
                        if (e.target.files) {
                          handleMusicUpload(e.target.files);
                        }
                      }}
                      className="hidden"
                    />
                    <Button
                      onClick={() =>
                        document.getElementById("music-upload")?.click()
                      }
                      disabled={uploading}
                      variant="outline"
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {uploading ? "Đang upload..." : "Upload nhạc"}
                    </Button>
                  </div>
                </div>

                {musicFiles && musicFiles.length > 0 && (
                  <div className="space-y-2">
                    <Label>Danh sách nhạc nền</Label>
                    <div className="grid gap-2">
                      {musicFiles.map((file) => (
                        <div
                          key={file.name}
                          className="flex items-center justify-between p-3 border rounded-lg hover:bg-secondary/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <Music className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm truncate max-w-[200px]">
                              {file.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant={
                                musicSettings?.currentFile === file.name
                                  ? "default"
                                  : "outline"
                              }
                              onClick={() =>
                                updateMusicSettings.mutate({
                                  currentFile: file.name,
                                })
                              }
                            >
                              {musicSettings?.currentFile === file.name
                                ? "Đang dùng"
                                : "Chọn"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => deleteMusic.mutate(file.name)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SystemSettings;
