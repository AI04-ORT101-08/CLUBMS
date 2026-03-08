import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBackgroundPayment } from "@/contexts/BackgroundPaymentContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Sun, Moon, Heart, Trophy, Loader2, Copy, Clock, AlertTriangle, CheckCircle2, QrCode, LogIn, Coffee } from "lucide-react";

const PAYMENT_TIMEOUT_SECONDS = 5 * 60;
const MIN_AMOUNT = 10000;
const PRESETS = [20000, 50000, 100000, 200000];

const DonatePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();

  const [spaceTheme, setSpaceTheme] = useState<"light" | "dark">(() =>
    (localStorage.getItem("space-theme") as "light" | "dark") || "dark"
  );
  const isDark = spaceTheme === "dark";
  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    setSpaceTheme(next);
    localStorage.setItem("space-theme", next);
  };

  const [amount, setAmount] = useState<number | "">("");
  const [creating, setCreating] = useState(false);
  const [checkoutData, setCheckoutData] = useState<{ donationId: string; amount: number } | null>(null);

  const amountNum = typeof amount === "number" ? amount : 0;
  const isValidAmount = amountNum >= MIN_AMOUNT;

  const handleCreateDonation = async () => {
    if (!user || !isValidAmount) return;
    setCreating(true);
    try {
      const { data, error } = await supabase.from("donations").insert({
        user_id: user.id,
        amount: amountNum,
        status: "pending",
        expires_at: new Date(Date.now() + PAYMENT_TIMEOUT_SECONDS * 1000).toISOString(),
      }).select().single();
      if (error) throw error;
      setCheckoutData({ donationId: data.id, amount: data.amount });
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  if (checkoutData) {
    return (
      <div className={`min-h-screen flex flex-col ${isDark ? "bg-[#18191a] text-gray-100" : "bg-[#f0f2f5] text-gray-900"}`}>
        <Header isDark={isDark} toggleTheme={toggleTheme} onBack={() => setCheckoutData(null)} title="Thanh toán Donate" />
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-lg mx-auto p-4">
            <DonateCheckout isDark={isDark} donationId={checkoutData.donationId} amount={checkoutData.amount} onBack={() => setCheckoutData(null)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? "bg-[#18191a] text-gray-100" : "bg-[#f0f2f5] text-gray-900"}`}>
      <Header isDark={isDark} toggleTheme={toggleTheme} onBack={() => navigate("/space")} title="Ủng hộ MiraiKohi" />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto p-4">
          <Tabs defaultValue="donate">
            <TabsList className={`w-full ${isDark ? "bg-gray-800" : "bg-gray-200"}`}>
              <TabsTrigger value="donate" className="flex-1 text-sm"><Coffee className="h-4 w-4 mr-1.5" />Donate</TabsTrigger>
              <TabsTrigger value="leaderboard" className="flex-1 text-sm"><Trophy className="h-4 w-4 mr-1.5" />Bảng xếp hạng</TabsTrigger>
            </TabsList>

            <TabsContent value="donate" className="mt-4 space-y-4">
              {/* Description */}
              <div className={`rounded-xl p-4 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Heart className="h-5 w-5 text-pink-500" />
                  <h2 className={`text-lg font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Ủng hộ MiraiKohi</h2>
                </div>
                <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  Mỗi khoản đóng góp giúp MiraiKohi duy trì hoạt động, tổ chức sự kiện và phát triển cộng đồng. Cảm ơn bạn đã ủng hộ! 💖
                </p>
              </div>

              {!user ? (
                <div className={`rounded-xl p-6 text-center space-y-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
                  <LogIn className={`h-10 w-10 mx-auto ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                  <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>Vui lòng đăng nhập để donate</p>
                  <Button onClick={() => navigate("/space/auth")} className="bg-pink-500 hover:bg-pink-600 text-white">
                    <LogIn className="h-4 w-4 mr-2" /> Đăng nhập để donate
                  </Button>
                </div>
              ) : (
                <div className={`rounded-xl p-4 space-y-4 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
                  {/* Presets */}
                  <div>
                    <p className={`text-xs font-semibold mb-2 ${isDark ? "text-gray-300" : "text-gray-700"}`}>Chọn nhanh</p>
                    <div className="grid grid-cols-4 gap-2">
                      {PRESETS.map(p => (
                        <Button
                          key={p}
                          variant="outline"
                          size="sm"
                          onClick={() => setAmount(p)}
                          className={`text-xs font-semibold ${amount === p
                            ? isDark ? "bg-pink-600 border-pink-500 text-white" : "bg-pink-500 border-pink-400 text-white"
                            : isDark ? "border-gray-700 text-gray-300 hover:bg-gray-800" : "border-gray-200 hover:bg-pink-50"
                          }`}
                        >
                          {(p / 1000)}k
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Custom input */}
                  <div>
                    <p className={`text-xs font-semibold mb-1.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>Hoặc nhập số tiền (VNĐ)</p>
                    <Input
                      type="number"
                      min={MIN_AMOUNT}
                      value={amount}
                      onChange={e => setAmount(e.target.value ? Number(e.target.value) : "")}
                      placeholder={`Tối thiểu ${MIN_AMOUNT.toLocaleString("vi-VN")} VNĐ`}
                      className={isDark ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-gray-200 text-gray-900"}
                    />
                    {amount !== "" && !isValidAmount && (
                      <p className="text-xs text-red-500 mt-1">Số tiền tối thiểu là {MIN_AMOUNT.toLocaleString("vi-VN")} VNĐ</p>
                    )}
                  </div>

                  <Button
                    onClick={handleCreateDonation}
                    disabled={!isValidAmount || creating}
                    className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
                  >
                    {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Heart className="h-4 w-4 mr-2" />}
                    Xác nhận donate {isValidAmount ? `${amountNum.toLocaleString("vi-VN")} VNĐ` : ""}
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="leaderboard" className="mt-4">
              <DonateLeaderboard isDark={isDark} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

// ─── Header ───
const Header = ({ isDark, toggleTheme, onBack, title }: { isDark: boolean; toggleTheme: () => void; onBack: () => void; title: string }) => (
  <div className={`sticky top-0 z-40 ${isDark ? "bg-[#242526] border-gray-700" : "bg-white border-gray-200"} border-b shadow-sm`}>
    <div className="max-w-lg mx-auto flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className={`h-9 w-9 rounded-full ${isDark ? "text-gray-300 hover:bg-gray-700" : "text-gray-600 hover:bg-gray-100"}`}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className={`text-lg font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>{title}</h1>
      </div>
      <Button variant="ghost" size="icon" onClick={toggleTheme} className={isDark ? "text-gray-300 hover:bg-gray-700" : "text-gray-600 hover:bg-gray-100"}>
        {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </Button>
    </div>
  </div>
);

// ─── Checkout ───
const DonateCheckout = ({ isDark, donationId, amount, onBack }: { isDark: boolean; donationId: string; amount: number; onBack: () => void }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { registerPayment, markActive, markInactive, removePayment } = useBackgroundPayment();
  const [timeLeft, setTimeLeft] = useState(PAYMENT_TIMEOUT_SECONDS);
  const [isExpired, setIsExpired] = useState(false);
  const [startTime] = useState(() => Date.now());
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const { data: sepaySettings } = useQuery({
    queryKey: ["system-settings", "sepay_info"],
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("value").eq("key", "sepay_info").single();
      if (error) return { account_number: "VQRQAELYF2308", account_name: "Mirai JC", bank_name: "MBBank", bank_id: "970422" };
      return data.value as { account_number: string; account_name: string; bank_name: string; bank_id?: string };
    },
  });

  const qrCodeUrl = useMemo(() => {
    if (!sepaySettings) return "";
    const params = new URLSearchParams({ acc: sepaySettings.account_number, bank: sepaySettings.bank_name, amount: amount.toString(), des: donationId });
    return `https://qr.sepay.vn/img?${params.toString()}`;
  }, [sepaySettings, amount, donationId]);

  const verifyPayment = useCallback(async (showToast = true) => {
    if (isExpired || !donationId) return false;
    try {
      const { data, error } = await supabase.functions.invoke("verify-donation-payment", { body: { donation_id: donationId } });
      if (error) throw error;
      if (data?.verified) {
        setPaymentSuccess(true);
        removePayment(donationId);
        queryClient.invalidateQueries({ queryKey: ["donate-leaderboard"] });
        return true;
      }
      return false;
    } catch (error: any) {
      if (showToast) toast({ title: "Lỗi xác thực", description: error.message, variant: "destructive" });
      return false;
    }
  }, [isExpired, donationId, queryClient, toast, removePayment]);

  // Timer
  useEffect(() => {
    if (isExpired || paymentSuccess) return;
    const interval = setInterval(() => {
      const remaining = PAYMENT_TIMEOUT_SECONDS - Math.floor((Date.now() - startTime) / 1000);
      if (remaining <= 0) { setTimeLeft(0); setIsExpired(true); clearInterval(interval); }
      else setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isExpired, paymentSuccess]);

  // Background payment
  useEffect(() => {
    if (!donationId) return;
    registerPayment(donationId, "donation" as any, { donationId, amount, createdAt: Date.now() });
    markActive(donationId);
    return () => { markInactive(donationId); };
  }, [donationId]);

  // Polling
  useEffect(() => {
    if (isExpired || paymentSuccess) return;
    const poll = setInterval(async () => { const v = await verifyPayment(false); if (v) clearInterval(poll); }, 3000);
    return () => clearInterval(poll);
  }, [verifyPayment, isExpired, paymentSuccess]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
  const copyToClipboard = (text: string, label: string) => { navigator.clipboard.writeText(text); toast({ title: "Đã sao chép", description: `${label} đã được sao chép` }); };

  if (paymentSuccess) {
    return (
      <div className="text-center space-y-4 animate-[slideUp_0.3s_ease-out]">
        <div className={`mx-auto h-16 w-16 rounded-full flex items-center justify-center ${isDark ? "bg-green-500/20" : "bg-green-50"}`}>
          <CheckCircle2 className="h-8 w-8 text-green-500" />
        </div>
        <h2 className={`text-xl font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Cảm ơn bạn đã donate! 💖</h2>
        <p className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>Khoản donate {amount.toLocaleString("vi-VN")} VNĐ đã được xác nhận.</p>
        <Button onClick={onBack} className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
          Quay lại
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 animate-[slideUp_0.3s_ease-out]">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-pink-400" : "text-pink-500"}`}>
          <ArrowLeft className="h-4 w-4" /> Quay lại
        </button>
        <div className={`rounded-full px-2.5 py-1 flex items-center gap-1.5 text-xs font-bold font-mono ${
          isExpired ? (isDark ? "bg-red-500/20 text-red-400" : "bg-red-50 text-red-500")
          : timeLeft <= 60 ? (isDark ? "bg-yellow-500/20 text-yellow-400" : "bg-yellow-50 text-yellow-600")
          : isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-700"
        }`}>
          {isExpired ? <AlertTriangle className="h-3 w-3" /> : <Clock className={`h-3 w-3 ${timeLeft <= 60 ? "animate-pulse" : ""}`} />}
          {isExpired ? "Hết giờ" : formatTime(timeLeft)}
        </div>
      </div>

      {/* QR */}
      {sepaySettings && qrCodeUrl && (
        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
          <div className="p-3">
            <div className="bg-white rounded-lg p-2 mx-auto max-w-[220px]">
              <img src={qrCodeUrl} alt="QR Code" className="w-full h-auto" loading="lazy" />
            </div>
            <p className={`text-[10px] text-center mt-2 ${isDark ? "text-gray-500" : "text-gray-400"}`}>🔒 Quét mã để thanh toán</p>
          </div>
        </div>
      )}

      {/* Info */}
      <div className={`rounded-xl p-3 space-y-3 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
        <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
          <Heart className="h-3.5 w-3.5 text-pink-500" /> Donate
        </h3>
        <div className="space-y-1 text-xs">
          <div className={`flex justify-between pt-1 ${isDark ? "" : ""}`}>
            <span className={`font-semibold ${isDark ? "text-gray-200" : ""}`}>Số tiền</span>
            <span className={`font-bold ${isDark ? "text-gray-100" : ""}`}>{amount.toLocaleString("vi-VN")} VNĐ</span>
          </div>
        </div>

        {sepaySettings && (
          <div className={`pt-3 border-t space-y-1.5 ${isDark ? "border-gray-800" : "border-gray-100"}`}>
            <h3 className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? "text-gray-300" : "text-gray-700"}`}>
              <QrCode className="h-3.5 w-3.5" /> Thông tin chuyển khoản
            </h3>
            {[
              { label: "Ngân hàng", value: sepaySettings.bank_name },
              { label: "Số TK", value: sepaySettings.account_number },
              { label: "Chủ TK", value: sepaySettings.account_name },
              { label: "Số tiền", value: `${amount.toLocaleString("vi-VN")} VNĐ`, raw: amount.toString() },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between text-xs">
                <span className={isDark ? "text-gray-500" : "text-gray-400"}>{item.label}</span>
                <div className="flex items-center gap-1">
                  <span className={`font-medium ${isDark ? "text-gray-200" : ""}`}>{item.value}</span>
                  <button onClick={() => copyToClipboard(item.raw || item.value, item.label)} className={`p-1 rounded ${isDark ? "hover:bg-gray-800 text-gray-500" : "hover:bg-gray-100 text-gray-400"}`}>
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            <div className={`flex items-center justify-between text-xs pt-1 border-t ${isDark ? "border-gray-800" : "border-gray-100"}`}>
              <span className={isDark ? "text-gray-500" : "text-gray-400"}>Nội dung CK</span>
              <div className="flex items-center gap-1">
                <span className="font-medium text-red-400 text-[10px] truncate max-w-[140px]">{donationId}</span>
                <button onClick={() => copyToClipboard(donationId, "Nội dung")} className={`p-1 rounded ${isDark ? "hover:bg-gray-800 text-gray-500" : "hover:bg-gray-100 text-gray-400"}`}>
                  <Copy className="h-3 w-3" />
                </button>
              </div>
            </div>
            <p className={`text-[10px] mt-1 ${isDark ? "text-yellow-400/70" : "text-yellow-600/70"}`}>⚠️ Nhập đúng nội dung CK để tự động xác nhận</p>
          </div>
        )}
      </div>

      {!isExpired && <p className={`text-[10px] text-center ${isDark ? "text-gray-500" : "text-gray-400"}`}>🔄 Đang tự động kiểm tra thanh toán...</p>}

      <Button
        onClick={async () => { setIsVerifying(true); const v = await verifyPayment(false); if (!v) toast({ title: "Chưa xác nhận được", description: "Vui lòng thử lại sau khi chuyển khoản", variant: "destructive" }); setIsVerifying(false); }}
        disabled={isVerifying || isExpired}
        className={`w-full ${isDark ? "bg-pink-600 hover:bg-pink-700" : "bg-pink-500 hover:bg-pink-600"} text-white`}
      >
        {isExpired ? "Hết thời gian" : isVerifying ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Đang xác nhận...</> : "Xác nhận thanh toán"}
      </Button>
      {isExpired && (
        <Button onClick={onBack} variant="outline" className={`w-full ${isDark ? "border-gray-700 text-gray-300" : ""}`}>
          Quay lại tạo donate mới
        </Button>
      )}
    </div>
  );
};

// ─── Leaderboard ───
const DonateLeaderboard = ({ isDark }: { isDark: boolean }) => {
  const { data: leaderboard, isLoading } = useQuery({
    queryKey: ["donate-leaderboard"],
    queryFn: async () => {
      // Get all paid donations
      const { data: donations, error } = await supabase
        .from("donations")
        .select("user_id, amount")
        .eq("status", "paid");
      if (error) throw error;

      // Group by user
      const grouped: Record<string, number> = {};
      (donations || []).forEach(d => {
        grouped[d.user_id] = (grouped[d.user_id] || 0) + Number(d.amount);
      });

      const userIds = Object.keys(grouped);
      if (userIds.length === 0) return [];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);

      return userIds
        .map(uid => ({
          user_id: uid,
          total: grouped[uid],
          profile: profiles?.find(p => p.id === uid),
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 50);
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className={`h-8 w-8 animate-spin ${isDark ? "text-pink-400" : "text-pink-500"}`} />
      </div>
    );
  }

  if (!leaderboard || leaderboard.length === 0) {
    return (
      <div className={`rounded-xl p-8 text-center ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
        <Trophy className={`h-12 w-12 mx-auto mb-3 ${isDark ? "text-gray-600" : "text-gray-300"}`} />
        <p className={`font-semibold ${isDark ? "text-gray-400" : "text-gray-500"}`}>Chưa có ai donate</p>
        <p className={`text-sm mt-1 ${isDark ? "text-gray-600" : "text-gray-400"}`}>Hãy là người đầu tiên ủng hộ!</p>
      </div>
    );
  }

  const rankColors = ["text-yellow-500", "text-gray-400", "text-amber-600"];

  return (
    <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-pink-100 shadow-sm"}`}>
      <div className={`px-4 py-3 ${isDark ? "bg-gray-800/50 border-b border-gray-800" : "bg-pink-50/50 border-b border-pink-100"}`}>
        <h3 className={`text-sm font-bold flex items-center gap-2 ${isDark ? "text-gray-200" : "text-gray-800"}`}>
          <Trophy className="h-4 w-4 text-yellow-500" /> Top Donate
        </h3>
      </div>
      <div className="divide-y divide-gray-800/50">
        {leaderboard.map((item, idx) => (
          <div key={item.user_id} className={`flex items-center gap-3 px-4 py-3 ${isDark ? "hover:bg-gray-800/50" : "hover:bg-gray-50"} transition-colors`}>
            <span className={`w-6 text-center font-bold text-sm ${idx < 3 ? rankColors[idx] : isDark ? "text-gray-500" : "text-gray-400"}`}>
              {idx < 3 ? ["🥇", "🥈", "🥉"][idx] : idx + 1}
            </span>
            <Avatar className="h-8 w-8">
              <AvatarImage src={item.profile?.avatar_url || ""} />
              <AvatarFallback className={`text-xs font-semibold ${isDark ? "bg-pink-900/50 text-pink-300" : "bg-pink-100 text-pink-600"}`}>
                {(item.profile?.full_name || "?")[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold truncate ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                {item.profile?.full_name || "Người dùng"}
              </p>
            </div>
            <span className={`text-sm font-bold ${isDark ? "text-pink-400" : "text-pink-600"}`}>
              {item.total.toLocaleString("vi-VN")} đ
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DonatePage;
