import { useState, useEffect } from "react";
import { Bot, ExternalLink, Link2, CheckCircle, ArrowLeft, Copy, Check, Code2, Globe, Key, Send, Construction, User, Server, Users, Unlink, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

import { FancySpinner } from "@/components/FancySpinner";
const API_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID || "<PROJECT_ID>"}.supabase.co/functions/v1/discord-bot-api`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "<ANON_KEY>";

const Discord = () => {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isSuperAdmin, user } = useAuth();

  const [isDark] = useState(() => localStorage.getItem("space-theme") === "dark");

  // Account tab state
  const [myDiscord, setMyDiscord] = useState<{ discord_user_id: string; discord_username: string | null; linked_at: string } | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  // Servers tab state
  const [servers, setServers] = useState<any[]>([]);
  const [serversUpdatedAt, setServersUpdatedAt] = useState<string | null>(null);
  const [loadingServers, setLoadingServers] = useState(false);

  const fetchMyDiscord = async () => {
    if (!user?.id) return;
    setLoadingAccount(true);
    try {
      const res = await fetch(`${API_BASE}?action=my-discord&user_id=${user.id}`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      setMyDiscord(data.link || null);
    } catch { /* ignore */ } finally {
      setLoadingAccount(false);
    }
  };

  const fetchServers = async () => {
    setLoadingServers(true);
    try {
      const res = await fetch(`${API_BASE}?action=bot-servers`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      setServers(data.servers || []);
      setServersUpdatedAt(data.updated_at || null);
    } catch { /* ignore */ } finally {
      setLoadingServers(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin && user?.id) {
      fetchMyDiscord();
      fetchServers();
    }
  }, [isSuperAdmin, user?.id]);

  const handleUnlink = async () => {
    if (!user?.id) return;
    setUnlinking(true);
    try {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY },
        body: JSON.stringify({ action: "unlink-discord", userId: user.id }),
      });
      const data = await res.json();
      if (data.success) {
        setMyDiscord(null);
        toast({ title: "Đã hủy liên kết Discord" });
      }
    } catch {
      toast({ title: "Lỗi", variant: "destructive" });
    } finally {
      setUnlinking(false);
    }
  };

  const handleAddBot = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}?action=invite-url`, {
        headers: { apikey: ANON_KEY },
      });
      const result = await res.json();
      if (result.url) {
        window.open(result.url, "_blank");
      } else {
        toast({ title: "Lỗi", description: "Không thể lấy link mời bot", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể kết nối server", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const cardClass = isDark
    ? "bg-gray-900 border border-gray-800 rounded-xl"
    : "bg-white border border-gray-200 shadow-sm rounded-xl";
  const subText = isDark ? "text-gray-400" : "text-gray-500";
  const codeBlock = isDark ? "bg-gray-800 text-green-400" : "bg-gray-50 text-green-700";

  // Non-superadmin view
  if (!isSuperAdmin) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
        <div className={`fixed inset-0 z-0 ${isDark ? "bg-gray-950" : "bg-gray-50"}`} />
        <div className={`sticky top-0 z-50 ${isDark ? "bg-gray-950 border-b border-gray-800" : "bg-white border-b border-gray-200"}`}>
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
            <button onClick={() => navigate(-1)} className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
              <ArrowLeft className="h-5 w-5" />
            </button>
            <Bot className="h-5 w-5 text-[#5865F2]" />
            <h1 className="font-bold text-base">Discord Bot</h1>
          </div>
        </div>
        <div className="relative z-10 flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 bg-amber-500/10">
            <Construction className="w-10 h-10 text-amber-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">Tính năng đang phát triển</h2>
          <p className={`text-sm max-w-sm ${subText}`}>
            Tính năng Discord Bot hiện đang trong quá trình phát triển. Vui lòng quay lại sau!
          </p>
        </div>
      </div>
    );
  }

  const steps = [
    { icon: Bot, title: "Thêm bot vào server", desc: "Bấm nút bên dưới để mời bot MyMirai vào server Discord." },
    { icon: Link2, title: "Dùng lệnh /login", desc: "Trong Discord, gõ /login hoặc ?login để nhận link đăng nhập MyMirai." },
    { icon: CheckCircle, title: "Liên kết tài khoản", desc: "Đăng nhập trên web, bot sẽ xác nhận thành công ngay trên Discord." },
  ];

  const endpoints = [
    {
      method: "GET", label: "Lấy link mời bot", path: `?action=invite-url`,
      desc: "Trả về URL OAuth2 để mời bot vào server Discord.",
      response: `{ "url": "https://discord.com/oauth2/authorize?..." }`,
    },
    {
      method: "POST", label: "Tạo link đăng nhập", path: "",
      desc: "Bot gọi khi user dùng lệnh /login. Trả về link để user đăng nhập MyMirai.",
      body: `{\n  "action": "generate-login-link",\n  "discordUserId": "123456789",\n  "discordUsername": "UserName"\n}`,
      response: `{\n  "loginUrl": "https://miraijc.lovable.app/auth/discord?state=<uuid>",\n  "state": "<uuid>"\n}`,
    },
    {
      method: "POST", label: "Xác thực & liên kết tài khoản", path: "",
      desc: "Frontend gọi khi user đăng nhập. Liên kết Discord ID với tài khoản MyMirai.",
      body: `{\n  "action": "discord-login",\n  "state": "<uuid>",\n  "email": "user@example.com",\n  "password": "********"\n}`,
      response: `{\n  "success": true,\n  "discordUserId": "123456789",\n  "username": "Tên người dùng"\n}`,
    },
    {
      method: "POST", label: "Kiểm tra trạng thái đăng nhập", path: "",
      desc: "Bot poll endpoint này để biết user đã đăng nhập chưa.",
      body: `{\n  "action": "check-login-status",\n  "state": "<uuid>"\n}`,
      response: `{ "status": "pending" }  // hoặc "completed" / "expired"`,
    },
    {
      method: "POST", label: "Đồng bộ dữ liệu bot (5 phút/lần)", path: "",
      desc: "Bot gửi dữ liệu servers & members lên web định kỳ mỗi 5 phút.",
      body: `{\n  "action": "sync-bot-data",\n  "dataType": "servers",\n  "data": [\n    {\n      "id": "guild_id",\n      "name": "Server Name",\n      "icon": "icon_hash",\n      "memberCount": 150,\n      "members": [\n        { "id": "user_id", "username": "user", "avatar": "hash", "roles": ["Admin"] }\n      ]\n    }\n  ]\n}`,
      response: `{ "success": true }`,
    },
    {
      method: "GET", label: "Lấy danh sách servers bot", path: `?action=bot-servers`,
      desc: "Trả về dữ liệu servers & members mà bot đã đồng bộ.",
      response: `{\n  "servers": [...],\n  "updated_at": "2026-03-23T07:00:00Z"\n}`,
    },
    {
      method: "GET", label: "Lấy thông tin Discord của user", path: `?action=my-discord&user_id=<uuid>`,
      desc: "Trả về Discord username đã liên kết với tài khoản.",
      response: `{\n  "link": {\n    "discord_user_id": "123",\n    "discord_username": "User",\n    "linked_at": "..."\n  }\n}`,
    },
    {
      method: "POST", label: "Hủy liên kết Discord", path: "",
      desc: "Hủy liên kết tài khoản Discord khỏi MyMirai.",
      body: `{\n  "action": "unlink-discord",\n  "userId": "<uuid>"\n}`,
      response: `{ "success": true }`,
    },
  ];

  const botSyncCode = `// Đồng bộ dữ liệu servers mỗi 5 phút
const API_URL = '${API_BASE}';
const API_KEY = '<SUPABASE_ANON_KEY>';

async function syncServers(client) {
  const guilds = client.guilds.cache.map(guild => ({
    id: guild.id,
    name: guild.name,
    icon: guild.iconURL(),
    memberCount: guild.memberCount,
    members: guild.members.cache
      .filter(m => !m.user.bot)
      .map(m => ({
        id: m.user.id,
        username: m.user.username,
        displayName: m.displayName,
        avatar: m.user.avatarURL(),
        roles: m.roles.cache.filter(r => r.name !== '@everyone').map(r => r.name),
      })),
  }));

  await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify({
      action: 'sync-bot-data',
      dataType: 'servers',
      data: guilds,
    }),
  });
  console.log('Synced', guilds.length, 'servers');
}

// Chạy mỗi 5 phút
client.once('ready', () => {
  syncServers(client);
  setInterval(() => syncServers(client), 5 * 60 * 1000);
});`;

  return (
    <div className={`min-h-screen ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
      <div className={`fixed inset-0 z-0 ${isDark ? "bg-gray-950" : "bg-gray-50"}`} />

      {/* Header */}
      <div className={`sticky top-0 z-50 ${isDark ? "bg-gray-950 border-b border-gray-800" : "bg-white border-b border-gray-200"}`}>
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <Bot className="h-5 w-5 text-[#5865F2]" />
          <h1 className="font-bold text-base">Discord Bot</h1>
        </div>
      </div>

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-6">
        <Tabs defaultValue="setup" className="w-full">
          <TabsList className={`w-full grid grid-cols-3 ${isDark ? "bg-gray-900" : "bg-gray-100"}`}>
            <TabsTrigger value="setup" className="text-xs sm:text-sm">Cài đặt</TabsTrigger>
            <TabsTrigger value="account" className="text-xs sm:text-sm">Tài khoản</TabsTrigger>
            <TabsTrigger value="api" className="text-xs sm:text-sm">API & Code</TabsTrigger>
          </TabsList>

          {/* === Setup Tab === */}
          <TabsContent value="setup" className="space-y-6 mt-4">
            <div className="text-center py-4">
              <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
                <Bot className="w-8 h-8 text-[#5865F2]" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Kết nối Discord bot MyMirai</h2>
              <p className={`text-sm max-w-md mx-auto ${subText}`}>
                Thêm bot vào server Discord để liên kết tài khoản, nhận thông báo và sử dụng các tính năng từ Discord.
              </p>
            </div>

            <div className="space-y-3">
              {steps.map((step, i) => (
                <div key={i} className={`flex items-start gap-4 p-4 ${cardClass}`}>
                  <div className={`flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
                    <step.icon className="w-5 h-5 text-[#5865F2]" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Bước {i + 1}: {step.title}</p>
                    <p className={`text-xs mt-1 ${subText}`}>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-center py-2">
              <Button
                size="lg"
                onClick={handleAddBot}
                disabled={loading}
                className="bg-[#5865F2] hover:bg-[#4752C4] text-white gap-2 px-8 py-6 text-base rounded-xl"
              >
                <ExternalLink className="w-5 h-5" />
                {loading ? "Đang tải..." : "Thêm bot vào server Discord"}
              </Button>
            </div>
          </TabsContent>

          {/* === Account Tab === */}
          <TabsContent value="account" className="space-y-6 mt-4">
            {/* My Discord Link */}
            <div className={`p-5 ${cardClass}`}>
              <div className="flex items-center gap-2 mb-4">
                <User className="h-5 w-5 text-[#5865F2]" />
                <h3 className="font-bold">Tài khoản Discord liên kết</h3>
              </div>

              {loadingAccount ? (
                <div className="flex items-center gap-2 py-4">
                  <FancySpinner className={`h-4 w-4 ${subText}`} />
                  <span className={`text-sm ${subText}`}>Đang tải...</span>
                </div>
              ) : myDiscord ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
                      <Bot className="w-6 h-6 text-[#5865F2]" />
                    </div>
                    <div>
                      <p className="font-semibold">{myDiscord.discord_username || "Unknown"}</p>
                      <p className={`text-xs ${subText}`}>ID: {myDiscord.discord_user_id}</p>
                      <p className={`text-xs ${subText}`}>
                        Liên kết: {new Date(myDiscord.linked_at).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleUnlink}
                    disabled={unlinking}
                    className={`gap-2 ${isDark ? "border-red-800 text-red-400 hover:bg-red-900/30" : "border-red-200 text-red-600 hover:bg-red-50"}`}
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    {unlinking ? "Đang hủy..." : "Hủy liên kết"}
                  </Button>
                </div>
              ) : (
                <div className={`text-sm ${subText} py-2`}>
                  Chưa có tài khoản Discord nào được liên kết. Dùng lệnh <code className={`px-1.5 py-0.5 rounded text-xs ${isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-700"}`}>/login</code> trên Discord để liên kết.
                </div>
              )}
            </div>

            {/* Bot Servers */}
            <div className={`p-5 ${cardClass}`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Server className="h-5 w-5 text-[#5865F2]" />
                  <h3 className="font-bold">Servers của Bot</h3>
                </div>
                <button
                  onClick={fetchServers}
                  disabled={loadingServers}
                  className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                >
                  <RefreshCw className={`h-4 w-4 ${loadingServers ? "animate-spin" : ""} ${subText}`} />
                </button>
              </div>

              {serversUpdatedAt && (
                <p className={`text-xs mb-3 ${subText}`}>
                  Cập nhật lần cuối: {new Date(serversUpdatedAt).toLocaleString("vi-VN")}
                </p>
              )}

              {loadingServers ? (
                <div className="flex items-center gap-2 py-4">
                  <FancySpinner className={`h-4 w-4 ${subText}`} />
                  <span className={`text-sm ${subText}`}>Đang tải...</span>
                </div>
              ) : servers.length > 0 ? (
                <div className="space-y-3">
                  {servers.map((srv: any, i: number) => (
                    <div key={i} className={`p-3 rounded-lg ${isDark ? "bg-gray-800" : "bg-gray-50"}`}>
                      <div className="flex items-center gap-3 mb-2">
                        {srv.icon ? (
                          <img src={srv.icon} alt={srv.name} className="w-10 h-10 rounded-full" />
                        ) : (
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDark ? "bg-gray-700" : "bg-gray-200"}`}>
                            <Server className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-sm">{srv.name}</p>
                          <p className={`text-xs ${subText}`}>
                            <Users className="h-3 w-3 inline mr-1" />
                            {srv.memberCount || srv.members?.length || 0} thành viên
                          </p>
                        </div>
                      </div>

                      {srv.members && srv.members.length > 0 && (
                        <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                          {srv.members.slice(0, 20).map((m: any, j: number) => (
                            <div key={j} className={`flex items-center gap-2 text-xs py-1 px-2 rounded ${isDark ? "bg-gray-900/50" : "bg-white"}`}>
                              {m.avatar ? (
                                <img src={m.avatar} alt="" className="w-5 h-5 rounded-full" />
                              ) : (
                                <div className={`w-5 h-5 rounded-full ${isDark ? "bg-gray-700" : "bg-gray-200"}`} />
                              )}
                              <span>{m.displayName || m.username}</span>
                              {m.roles && m.roles.length > 0 && (
                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "bg-[#5865F2]/20 text-[#5865F2]" : "bg-[#5865F2]/10 text-[#5865F2]"}`}>
                                  {m.roles[0]}
                                </span>
                              )}
                            </div>
                          ))}
                          {srv.members.length > 20 && (
                            <p className={`text-xs px-2 ${subText}`}>+{srv.members.length - 20} thành viên khác</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`text-sm py-2 ${subText}`}>
                  Chưa có dữ liệu. Bot cần gọi endpoint <code className={`px-1.5 py-0.5 rounded text-xs ${isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-700"}`}>sync-bot-data</code> để đồng bộ.
                </div>
              )}
            </div>
          </TabsContent>

          {/* === API & Code Tab === */}
          <TabsContent value="api" className="space-y-4 mt-4">
            <div className="flex items-center gap-2">
              <Code2 className={`h-5 w-5 ${subText}`} />
              <h3 className="font-bold text-lg">API Endpoints</h3>
            </div>

            {/* Base URL */}
            <div className={`p-4 ${cardClass}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#5865F2]" />
                  <span className="text-xs font-semibold uppercase tracking-wide">Base URL</span>
                </div>
                <button onClick={() => copyToClipboard(API_BASE, "base")} className={`p-1.5 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
                  {copied === "base" ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <code className={`text-xs break-all block ${isDark ? "text-green-400" : "text-green-700"}`}>{API_BASE}</code>
            </div>

            {/* Header */}
            <div className={`p-4 ${cardClass}`}>
              <div className="flex items-center gap-2 mb-2">
                <Key className="h-4 w-4 text-amber-500" />
                <span className="text-xs font-semibold uppercase tracking-wide">Required Headers</span>
              </div>
              <div className={`text-xs space-y-1 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                <div className="flex items-center gap-2">
                  <code className={`px-1.5 py-0.5 rounded ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>apikey</code>
                  <span>: Supabase Anon Key</span>
                  <button onClick={() => copyToClipboard(ANON_KEY, "key")} className={`p-1 rounded transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
                    {copied === "key" ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <code className={`px-1.5 py-0.5 rounded ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>Content-Type</code>
                  <span>: application/json (cho POST)</span>
                </div>
              </div>
            </div>

            {/* Endpoints */}
            {endpoints.map((ep, i) => (
              <div key={i} className={`overflow-hidden ${cardClass}`}>
                <div className={`px-4 py-3 flex items-center gap-3 ${isDark ? "border-b border-gray-800" : "border-b border-gray-100"}`}>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ep.method === "GET" ? "bg-green-500/20 text-green-500" : "bg-blue-500/20 text-blue-500"}`}>
                    {ep.method}
                  </span>
                  <span className="font-semibold text-sm flex-1">{ep.label}</span>
                </div>
                <div className="px-4 py-3 space-y-3">
                  <p className={`text-xs ${subText}`}>{ep.desc}</p>
                  {ep.path && (
                    <div>
                      <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Path</span>
                      <code className={`block text-xs mt-1 px-3 py-2 rounded-lg ${codeBlock}`}>{API_BASE}{ep.path}</code>
                    </div>
                  )}
                  {ep.body && (
                    <div>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Request Body</span>
                        <button onClick={() => copyToClipboard(ep.body!, `body-${i}`)} className={`p-1 rounded transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
                          {copied === `body-${i}` ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </div>
                      <pre className={`text-xs mt-1 px-3 py-2 rounded-lg overflow-x-auto ${codeBlock}`}>{ep.body}</pre>
                    </div>
                  )}
                  <div>
                    <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Response</span>
                    <pre className={`text-xs mt-1 px-3 py-2 rounded-lg overflow-x-auto ${isDark ? "bg-gray-800 text-amber-400" : "bg-gray-50 text-amber-700"}`}>{ep.response}</pre>
                  </div>
                </div>
              </div>
            ))}

            {/* Bot sync code */}
            <div className={`overflow-hidden ${cardClass}`}>
              <div className={`px-4 py-3 flex items-center justify-between ${isDark ? "border-b border-gray-800" : "border-b border-gray-100"}`}>
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-[#5865F2]" />
                  <span className="font-semibold text-sm">Code mẫu đồng bộ servers (Node.js)</span>
                </div>
                <button onClick={() => copyToClipboard(botSyncCode, "sync")} className={`p-1.5 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}>
                  {copied === "sync" ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <pre className={`px-4 py-3 text-xs overflow-x-auto ${codeBlock}`}>{botSyncCode}</pre>
            </div>

            <div className="pb-8" />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Discord;
