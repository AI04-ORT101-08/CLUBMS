import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Sparkles } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stamp: { name: string; description?: string | null; image_url?: string | null } | null;
  alreadyClaimed: boolean;
  onConfirm: () => void;
}

export default function StampClaimDialog({ open, onOpenChange, stamp, alreadyClaimed, onConfirm }: Props) {
  if (!stamp) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-2 text-orange-300">
            {alreadyClaimed ? <CheckCircle2 className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            <span className="text-sm font-medium">
              {alreadyClaimed ? "Bạn đã có tem này" : "Tìm thấy tem mới!"}
            </span>
          </div>
          {stamp.image_url && (
            <img src={stamp.image_url} alt={stamp.name} className="h-40 w-40 rounded-2xl object-cover ring-4 ring-orange-400/40" />
          )}
          <div>
            <h3 className="text-xl font-bold">{stamp.name}</h3>
            {stamp.description && <p className="mt-1 text-sm text-muted-foreground">{stamp.description}</p>}
          </div>
          {alreadyClaimed ? (
            <Button className="w-full" variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          ) : (
            <div className="flex w-full gap-2">
              <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Hủy</Button>
              <Button className="flex-1 bg-orange-500 hover:bg-orange-600" onClick={onConfirm}>
                Thêm vào bộ sưu tập
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}