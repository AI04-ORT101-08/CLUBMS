import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const OAUTH_NEXT_KEY = "oauth_consent_next";

type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
};
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) return setError("Thiếu authorization_id");
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        sessionStorage.setItem(OAUTH_NEXT_KEY, window.location.pathname + window.location.search);
        window.location.href = "/space/auth";
        return;
      }
      sessionStorage.removeItem(OAUTH_NEXT_KEY);
      const { data, error } = await oauth().getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) return setError(error.message);
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) { window.location.href = immediate; return; }
      setDetails(data);
    })();
    return () => { active = false; };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    setBusy(true);
    const { data, error } = approve
      ? await oauth().approveAuthorization(authorizationId)
      : await oauth().denyAuthorization(authorizationId);
    if (error) { setBusy(false); return setError(error.message); }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) { setBusy(false); return setError("Không nhận được địa chỉ chuyển hướng."); }
    window.location.href = target;
  }

  const name = details?.client?.name ?? "ứng dụng";
  return (
    <main className="min-h-screen flex items-center justify-center p-6 text-foreground">
      <div className="w-full max-w-md rounded-xl border border-border/20 bg-popover p-6 space-y-4">
        {error ? (
          <p>Không thể tải yêu cầu kết nối: {error}</p>
        ) : !details ? (
          <p className="text-muted-foreground">Đang tải…</p>
        ) : (
          <>
            <h1 className="text-xl font-bold">Kết nối {name} với tài khoản MyMirai</h1>
            <p className="text-muted-foreground">{name} sẽ có thể dùng MyMirai thay mặt bạn (xem sự kiện và vé của bạn).</p>
            <div className="flex gap-3">
              <Button disabled={busy} onClick={() => decide(true)}>Cho phép</Button>
              <Button disabled={busy} variant="outline" onClick={() => decide(false)}>Từ chối</Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
