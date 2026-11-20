import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useMiraiSpaceEnabled } from "@/hooks/useFeatureFlag";
import { PauseCircle } from "lucide-react";

const SpaceDisabledGate = ({ children }: { children: ReactNode }) => {
  const { enabled, isLoading } = useMiraiSpaceEnabled();
  const navigate = useNavigate();
  if (isLoading) return <div className="min-h-[60vh]" />;
  if (enabled) return <>{children}</>;
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-lg border border-border bg-card p-8 text-center space-y-4">
        <PauseCircle className="h-10 w-10 mx-auto text-primary" />
        <h1 className="text-2xl font-semibold text-foreground">MiraiSpace đang tạm dừng</h1>
        <p className="text-muted-foreground">Mạng xã hội MiraiSpace tạm thời không hoạt động. Bạn vẫn có thể mua vé và tra cứu vé như bình thường.</p>
        <Button onClick={() => navigate("/")}>Về trang chủ</Button>
      </div>
    </div>
  );
};
export default SpaceDisabledGate;
