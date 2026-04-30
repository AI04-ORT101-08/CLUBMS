import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Pencil, Heart, Repeat2, Gift, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { formatDistanceToNow, format } from "date-fns";
import { vi } from "date-fns/locale";

import { FancySpinner } from "@/components/FancySpinner";
interface SpaceEventTabProps {
  isDark: boolean;
  userId: string;
}

interface EventConfig {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  activated_at?: string;
  expires_at?: string;
}

const SpaceEventTab = ({ isDark, userId }: SpaceEventTabProps) => {
  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState<EventConfig | null>(null);
  const [missions, setMissions] = useState({
    postDays: 0,
    totalLikes: 0,
    totalReposts: 0,
  });
  const [allComplete, setAllComplete] = useState(false);
  const [voucherGranted, setVoucherGranted] = useState(false);

  const fetchEventData = useCallback(async () => {
    setLoading(true);
    try {
      // Get event config
      const { data: settings } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "space_events")
        .single();

      if (!settings) { setEvent(null); setLoading(false); return; }
      const val = settings.value as unknown as { events: EventConfig[] };
      const f2w = val.events?.find((e: EventConfig) => e.id === "first-2-weeks");
      
      if (!f2w || !f2w.is_active) { setEvent(null); setLoading(false); return; }
      
      // Check if expired
      if (f2w.expires_at && new Date(f2w.expires_at) < new Date()) {
        setEvent(null); setLoading(false); return;
      }

      setEvent(f2w);
      const activatedAt = f2w.activated_at || f2w.expires_at ? new Date(new Date(f2w.expires_at!).getTime() - 14 * 86400000).toISOString() : new Date().toISOString();

      // Fetch user's posts since event started
      const { data: userPosts } = await supabase
        .from("space_posts")
        .select("created_at")
        .eq("user_id", userId)
        .gte("created_at", activatedAt);

      // Count unique days with posts
      const postDays = new Set(
        (userPosts || []).map(p => new Date(p.created_at).toDateString())
      ).size;

      // Fetch user's likes since event started
      const { data: userLikes } = await supabase
        .from("space_likes")
        .select("id")
        .eq("user_id", userId)
        .gte("created_at", activatedAt);

      // Fetch user's reposts since event started (capped at 5/day)
      const { data: userReposts } = await supabase
        .from("space_reposts")
        .select("created_at")
        .eq("user_id", userId)
        .gte("created_at", activatedAt);

      // Calculate capped reposts
      const repostsByDay: Record<string, number> = {};
      (userReposts || []).forEach(r => {
        const day = new Date(r.created_at).toDateString();
        repostsByDay[day] = (repostsByDay[day] || 0) + 1;
      });
      const cappedReposts = Object.values(repostsByDay).reduce(
        (sum, count) => sum + Math.min(count, 5), 0
      );

      const totalLikes = userLikes?.length || 0;

      setMissions({ postDays: Math.min(postDays, 5), totalLikes: Math.min(totalLikes, 10), totalReposts: Math.min(cappedReposts, 12) });

      const isComplete = postDays >= 5 && totalLikes >= 10 && cappedReposts >= 12;
      setAllComplete(isComplete);

      // Check if voucher already granted
      const { data: existingVoucher } = await supabase
        .from("space_vouchers")
        .select("id")
        .eq("user_id", userId)
        .eq("event_id", "first-2-weeks")
        .maybeSingle();

      if (existingVoucher) {
        setVoucherGranted(true);
      } else if (isComplete) {
        // Grant voucher
        const code = `F2W-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        await supabase.from("space_vouchers").insert({
          user_id: userId,
          code,
          event_id: "first-2-weeks",
          discount_amount: 10000,
          expires_at: f2w.expires_at || null,
        });
        await supabase.from("space_notifications").insert({
          user_id: userId,
          type: "voucher",
          title: "🎉 Chúc mừng! Bạn đã nhận voucher!",
          content: `Bạn đã hoàn thành tất cả nhiệm vụ "Mirai Grand Prix" và nhận được voucher giảm 10.000đ. Mã: ${code}`,
        });
        setVoucherGranted(true);
      }
    } catch (err) {
      console.error("Error fetching event data:", err);
      setEvent(null);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchEventData(); }, [fetchEventData]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <FancySpinner className={`h-6 w-6 ${isDark ? "text-pink-400" : "text-pink-500"}`} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className={`text-center py-12 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
        <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Hiện không có sự kiện nào đang diễn ra</p>
      </div>
    );
  }

  const timeLeft = event.expires_at
    ? formatDistanceToNow(new Date(event.expires_at), { addSuffix: true, locale: vi })
    : "";

  const missionList = [
    {
      icon: Pencil,
      label: "Đăng ít nhất 1 bài viết mỗi ngày",
      current: missions.postDays,
      target: 5,
      unit: "ngày",
      color: "text-blue-400",
      bgColor: isDark ? "bg-blue-500/10" : "bg-blue-50",
    },
    {
      icon: Heart,
      label: "Like 10 bài viết",
      current: missions.totalLikes,
      target: 10,
      unit: "lượt",
      color: "text-pink-400",
      bgColor: isDark ? "bg-pink-500/10" : "bg-pink-50",
    },
    {
      icon: Repeat2,
      label: "Repost 12 bài viết (giới hạn 5/ngày)",
      current: missions.totalReposts,
      target: 12,
      unit: "bài",
      color: "text-green-400",
      bgColor: isDark ? "bg-green-500/10" : "bg-green-50",
    },
  ];

  return (
    <div className="max-w-lg mx-auto space-y-4 py-4 px-3">
      {/* Event Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl p-4 ${isDark ? "bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-white/[0.06]" : "bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-100"}`}
      >
        <div className="flex items-center gap-2 mb-2">
          <Calendar className={`h-5 w-5 ${isDark ? "text-purple-400" : "text-purple-500"}`} />
          <h2 className={`text-base font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{event.name}</h2>
        </div>
        <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{event.description}</p>
        {timeLeft && (
          <p className={`text-[11px] mt-2 font-medium ${isDark ? "text-orange-400" : "text-orange-500"}`}>
            ⏰ Kết thúc {timeLeft}
          </p>
        )}
      </motion.div>

      {/* Reward Banner */}
      {voucherGranted ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`rounded-2xl p-4 text-center ${isDark ? "bg-green-500/10 border border-green-500/20" : "bg-green-50 border border-green-200"}`}
        >
          <Gift className={`h-8 w-8 mx-auto mb-2 ${isDark ? "text-green-400" : "text-green-500"}`} />
          <p className={`text-sm font-bold ${isDark ? "text-green-300" : "text-green-700"}`}>
            🎉 Chúc mừng! Bạn đã nhận voucher giảm 10.000đ
          </p>
          <p className={`text-xs mt-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
            Voucher đã được thêm vào tài khoản của bạn
          </p>
        </motion.div>
      ) : (
        <div className={`rounded-2xl p-3 flex items-center gap-3 ${isDark ? "bg-yellow-500/5 border border-yellow-500/15" : "bg-yellow-50 border border-yellow-200"}`}>
          <Gift className={`h-5 w-5 shrink-0 ${isDark ? "text-yellow-400" : "text-yellow-500"}`} />
          <p className={`text-xs ${isDark ? "text-yellow-300" : "text-yellow-700"}`}>
            Hoàn thành tất cả nhiệm vụ để nhận <strong>voucher giảm 10.000đ</strong> mua vé!
          </p>
        </div>
      )}

      {/* Missions */}
      <div className="space-y-3">
        <h3 className={`text-sm font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>Nhiệm vụ</h3>
        {missionList.map((m, i) => {
          const isComplete = m.current >= m.target;
          const pct = Math.min(100, (m.current / m.target) * 100);
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`rounded-xl p-3 ${isDark ? "bg-white/[0.03] border border-white/[0.06]" : "bg-white border border-gray-100 shadow-sm"}`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${m.bgColor}`}>
                  {isComplete ? (
                    <CheckCircle2 className="h-4 w-4 text-green-400" />
                  ) : (
                    <m.icon className={`h-4 w-4 ${m.color}`} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium ${isComplete ? (isDark ? "text-green-400" : "text-green-600") : (isDark ? "text-gray-200" : "text-gray-800")}`}>
                    {m.label}
                  </p>
                  <p className={`text-[11px] ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    {m.current}/{m.target} {m.unit}
                  </p>
                </div>
              </div>
              <div className="relative">
                <Progress value={pct} className={`h-2 ${isDark ? "bg-gray-800" : "bg-gray-100"}`} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default SpaceEventTab;
