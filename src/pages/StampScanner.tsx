import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Keyboard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import StampClaimDialog from "@/components/stamps/StampClaimDialog";

import { FancySpinner } from "@/components/FancySpinner";
export default function StampScanner() {
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [starting, setStarting] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [busy, setBusy] = useState(false);
  const scannerContainerRef = useRef<HTMLDivElement | null>(null);
  const scannerMountRef = useRef<HTMLDivElement | null>(null);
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

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {}
      try {
        scannerRef.current.clear();
      } catch {}
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const startScanner = async () => {
    if (!scannerContainerRef.current || !scannerMountRef.current || scannerRef.current) return;

    try {
      setStarting(true);
      setError(null);

      const scanner = new Html5Qrcode("stamp-qr-reader-mount");
      scannerRef.current = scanner;
      const containerWidth = scannerContainerRef.current.offsetWidth;
      const qrboxSize = Math.floor(containerWidth * 0.6);

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: qrboxSize, height: qrboxSize }, aspectRatio: 1 },
        (decodedText) => {
          void stopScanner();
          void handleToken(decodedText.trim());
        },
        () => {},
      );

      setIsScanning(true);
      setStarting(false);
    } catch (e: any) {
      setStarting(false);
      setIsScanning(false);
      scannerRef.current = null;
      setError(e?.message || "Không thể mở camera. Hãy cấp quyền camera hoặc nhập mã thủ công.");
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void startScanner();
    }, 100);

    return () => {
      window.clearTimeout(timer);
      void stopScanner();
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

      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5 pb-10 pt-2">
        <div
          ref={scannerContainerRef}
          className="relative w-full max-w-[320px] aspect-square overflow-hidden rounded-[28px] bg-black [&>div]:!border-none [&_video]:!object-cover [&_#qr-shaded-region]:!border-[40px] [&_#qr-shaded-region]:!border-solid [&_#html5-qrcode-anchor-scan-type-change]:!hidden [&_#html5-qrcode-button-camera-permission]:!hidden [&_#html5-qrcode-button-camera-start]:!hidden [&_#html5-qrcode-button-camera-stop]:!hidden [&_img]:!hidden"
        >
          <div id="stamp-qr-reader-mount" ref={scannerMountRef} className="absolute inset-0" />
          {starting ? (
            <div className="absolute inset-0 z-10 flex items-center justify-center text-white">
              <FancySpinner className="h-6 w-6" />
            </div>
          ) : null}

          {error ? (
            <div className="absolute inset-x-4 top-4 z-10 rounded-xl bg-destructive/20 p-3 text-center text-sm text-white">
              {error}
            </div>
          ) : null}
        </div>

        <p className="text-center text-sm text-white/70">
          {isScanning ? "Đưa mã QR vào khung hình để quét" : "Đang khởi động camera..."}
        </p>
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