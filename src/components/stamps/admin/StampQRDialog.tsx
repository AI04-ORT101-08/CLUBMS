import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Download, Check } from "lucide-react";
import { generateQRDataUrl, downloadDataUrl } from "@/lib/stampQR";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stamp: { name: string; claim_token: string } | null;
}

export default function StampQRDialog({ open, onOpenChange, stamp }: Props) {
  const [qr, setQr] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (stamp?.claim_token) {
      generateQRDataUrl(stamp.claim_token, 512).then(setQr);
    } else {
      setQr("");
    }
    setCopied(false);
  }, [stamp?.claim_token]);

  if (!stamp) return null;

  const copy = async () => {
    await navigator.clipboard.writeText(stamp.claim_token);
    setCopied(true);
    toast.success("Đã sao chép payload");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>QR cho tem: {stamp.name}</DialogTitle>
          <DialogDescription>In QR này để người chơi quét.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4">
          {qr && (
            <div className="rounded-xl bg-white p-3">
              <img src={qr} alt="QR" className="h-64 w-64" />
            </div>
          )}
          <div className="w-full space-y-2">
            <label className="text-xs text-muted-foreground">Payload (raw)</label>
            <div className="flex gap-2">
              <Input readOnly value={stamp.claim_token} className="font-mono text-xs" />
              <Button size="icon" variant="outline" onClick={copy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <Button
            className="w-full"
            onClick={() => downloadDataUrl(qr, `stamp-${stamp.name.replace(/\s+/g, "-")}.png`)}
            disabled={!qr}
          >
            <Download className="mr-2 h-4 w-4" /> Tải ảnh QR (PNG)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}