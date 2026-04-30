import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TagIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

import { FancySpinner } from "@/components/FancySpinner";
interface SuggestTagDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDark: boolean;
  userId: string;
}

const SuggestTagDialog = ({ open, onOpenChange, isDark, userId }: SuggestTagDialogProps) => {
  const { toast } = useToast();
  const [tagName, setTagName] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!tagName.trim() || !reason.trim()) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("tag_suggestions" as any).insert({
        user_id: userId,
        tag_name: tagName.trim(),
        reason: reason.trim(),
      } as any);
      if (error) throw error;
      toast({ title: "Đã gửi đề xuất tag", description: "Mod sẽ xem xét và phản hồi sớm nhất." });
      setTagName("");
      setReason("");
      onOpenChange(false);
    } catch {
      toast({ title: "Lỗi", description: "Không thể gửi đề xuất", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-sm rounded-2xl ${isDark ? "bg-gray-900 border-gray-800 text-gray-100" : "bg-white border-pink-100 text-gray-900"}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <TagIcon className="h-4 w-4 text-pink-500" />
            Đề xuất tag mới
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>Tên tag</Label>
            <Input
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="VD: Công nghệ, Thể thao..."
              maxLength={30}
              className={`h-9 text-sm ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}
            />
          </div>
          <div className="space-y-1.5">
            <Label className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>Lý do thêm tag này</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả lý do bạn muốn thêm tag này..."
              maxLength={300}
              rows={3}
              className={`text-sm resize-none ${isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}`}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={submitting}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={submitting || !tagName.trim() || !reason.trim()}
            className={`${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
          >
            {submitting ? <FancySpinner className="h-3.5 w-3.5 mr-1" /> : null}
            Gửi đề xuất
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SuggestTagDialog;
