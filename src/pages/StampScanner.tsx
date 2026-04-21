import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Loader2, Keyboard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import StampClaimDialog from "@/components/stamps/StampClaimDialog";

export default function StampScanner() {
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [starting, setStarting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [busy, setBusy] = useState(false);
  const scannerContainerRef = useRef<HTMLDivElement | null>(null);
  const [result, setResult] = useState<{
    stamp: { name: string; description?: string | null; image_url?: string | null };
    alreadyClaimed: boolean;
    isComplete: boolean;
    completionMessage: string;
  } | null>(null);
  const lastScanRef = useRef<{ token: string; ts: number }>({ token: "", ts: 0 });

  const handleToken = async (token: string) => {
    const now = Date.now();
    if (lastScanRef.current.token === token && now - lastScanRef.current.ts < 2000) return;
    lastScanRef.current = { token, ts: now };
    if (busy || result) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("claim_stamp", { p_token: token });
      if (error) {
        toast.error(error.message);
        return;
      }
      const r = data as any;
      setResult({
        stamp: r.stamp,
        alreadyClaimed: r.already_claimed,
        isComplete: r.is_complete,
        completionMessage: r.completion_message,
      });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const id = "stamp-qr-reader";
    const inst = new Html5Qrcode(id);
    scannerRef.current = inst;
    const containerWidth = scannerContainerRef.current?.offsetWidth ?? 320;
    const qrboxSize = Math.floor(containerWidth * 0.78);
    inst
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: qrboxSize, height: qrboxSize } },
        (text) => handleToken(text.trim()),
        () => {},
      )
      .then(() => setStarting(false))
      .catch((e) => {
        setStarting(false);
        setError(e?.message || "Không thể mở camera. Hãy cấp quyền camera hoặc nhập mã thủ công.");
      });
    return () => {
      try {
        const p = inst.stop() as unknown as Promise<void> | void;
        if (p && typeof (p as Promise<void>).then === "function") {
          (p as Promise<void>).then(() => inst.clear()).catch(() => {});
        } else {
          try { inst.clear(); } catch {}
        }
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onConfirm = () => {
    setResult(null);
    toast.success("Đã thêm vào bộ sưu tập!");
    navigate("/space/stamps");
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between p-4">
        <Button size="icon" variant="ghost" className="text-white" onClick={() => navigate("/space/stamps")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <span className="text-sm font-medium text-white">Quét QR</span>
        <Button size="icon" variant="ghost" className="text-white" onClick={() => setManualOpen((o) => !o)}>
          <Keyboard className="h-5 w-5" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 pb-10 pt-2">
        <div
          ref={scannerContainerRef}
          className="relative aspect-square w-full max-w-[320px] overflow-hidden rounded-[28px] bg-black"
        >
          <div
            id="stamp-qr-reader"
            className="absolute inset-0 [&>div]:!h-full [&>div]:!w-full [&>div]:!border-none [&_video]:!absolute [&_video]:!left-1/2 [&_video]:!top-1/2 [&_video]:!min-h-full [&_video]:!min-w-full [&_video]:!h-auto [&_video]:!w-auto [&_video]:!-translate-x-1/2 [&_video]:!-translate-y-1/2 [&_video]:!object-cover [&_#qr-shaded-region]:!border-0 [&_img]:hidden"
          />

          {starting ? (
            <div className="absolute inset-0 flex items-center justify-center text-white">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : null}

          {error ? (
            <div className="absolute inset-x-4 top-4 rounded-xl bg-destructive/20 p-3 text-center text-sm text-white">
              {error}
            </div>
          ) : null}

          <div className="pointer-events-none absolute inset-0 rounded-[28px] border-2 border-white/80" />
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute left-0 top-0 h-12 w-12 border-l-4 border-t-4 border-white/90" />
            <div className="absolute right-0 top-0 h-12 w-12 border-r-4 border-t-4 border-white/90" />
            <div className="absolute bottom-0 left-0 h-12 w-12 border-b-4 border-l-4 border-white/90" />
            <div className="absolute bottom-0 right-0 h-12 w-12 border-b-4 border-r-4 border-white/90" />
          </div>
        </div>

        <p className="text-center text-sm text-white/70">Đưa mã QR vào chính giữa khung để quét</p>
      </div>

      {manualOpen ? (
        <div className="space-y-2 border-t border-white/10 bg-black/80 p-4">
          <p className="text-xs text-white/70">Nhập mã token thủ công:</p>
          <div className="flex gap-2">
            <Input
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              className="bg-white/10 text-white"
              placeholder="Token..."
            />
            <Button onClick={() => handleToken(manualToken.trim())} disabled={!manualToken || busy}>
              Gửi
            </Button>
          </div>
        </div>
      ) : null}

      <StampClaimDialog
        open={!!result}
        onOpenChange={(o) => !o && setResult(null)}
        stamp={result?.stamp ?? null}
        alreadyClaimed={result?.alreadyClaimed ?? false}
        onConfirm={onConfirm}
      />
    </div>
  );
}