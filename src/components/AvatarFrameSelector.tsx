import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, Check, Sparkles } from "lucide-react";
import AvatarWithFrame, { AVATAR_FRAMES } from "./AvatarWithFrame";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AvatarFrameSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  currentFrame: string | null;
  avatarUrl: string | null;
  avatarFallback: string;
  isDark: boolean;
  onFrameChanged: (frame: string | null) => void;
}

const AvatarFrameSelector = ({
  open, onOpenChange, userId, currentFrame, avatarUrl, avatarFallback, isDark, onFrameChanged
}: AvatarFrameSelectorProps) => {
  const { toast } = useToast();
  const [selected, setSelected] = useState<string | null>(currentFrame);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ avatar_frame: selected } as any)
      .eq("id", userId);
    if (error) {
      toast({ title: "Lỗi", description: "Không thể cập nhật khung avatar", variant: "destructive" });
    } else {
      onFrameChanged(selected);
      toast({ title: selected ? "Đã thay đổi khung avatar" : "Đã xóa khung avatar" });
      onOpenChange(false);
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-sm ${isDark ? "bg-gray-900 border-gray-700 text-gray-100" : "bg-white border-pink-200"}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-pink-500" /> Chọn khung avatar
          </DialogTitle>
        </DialogHeader>

        {/* Preview */}
        <div className="flex justify-center py-4">
          <AvatarWithFrame
            src={avatarUrl}
            fallback={avatarFallback}
            frame={selected}
            size={80}
            isDark={isDark}
          />
        </div>

        {/* Frame options */}
        <ScrollArea className="max-h-[300px]">
          <div className="grid grid-cols-4 gap-2 pr-2">
            {/* No frame option */}
            <button
              onClick={() => setSelected(null)}
              className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition-all ${
                selected === null
                  ? isDark ? "bg-pink-500/20 ring-2 ring-pink-500" : "bg-pink-50 ring-2 ring-pink-400"
                  : isDark ? "bg-gray-800 hover:bg-gray-700" : "bg-gray-50 hover:bg-gray-100"
              }`}
            >
              <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isDark ? "bg-gray-700" : "bg-gray-200"}`}>
                <X className="h-4 w-4 text-muted-foreground" />
              </div>
              <span className="text-[9px] font-medium">Không có</span>
            </button>

            {Object.entries(AVATAR_FRAMES).map(([key, frame]) => (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition-all ${
                  selected === key
                    ? isDark ? "bg-pink-500/20 ring-2 ring-pink-500" : "bg-pink-50 ring-2 ring-pink-400"
                    : isDark ? "bg-gray-800 hover:bg-gray-700" : "bg-gray-50 hover:bg-gray-100"
                }`}
              >
                <img src={frame.image} alt={frame.name} className="h-10 w-10 object-contain" />
                <span className="text-[9px] font-medium truncate w-full text-center">{frame.name}</span>
              </button>
            ))}
          </div>
        </ScrollArea>

        <Button onClick={handleSave} disabled={saving} className={`w-full mt-2 ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
          {saving ? "Đang lưu..." : <><Check className="h-4 w-4 mr-1.5" />Áp dụng</>}
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default AvatarFrameSelector;
