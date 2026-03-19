import { useState } from "react";
import { Bot, ExternalLink, Link2, CheckCircle, ArrowLeft, Copy, Check, Code2, Globe, Key, Send, Construction } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

const Discord = () => {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();

  // Use MiraiSpace-style theme (check localStorage)
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("space-theme");
    return saved === "dark";
  });

  const handleAddBot = async () => {
    setLoading(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/discord-bot-api?action=invite-url`,
        {
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        }
      );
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

  const BASE_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID || "<PROJECT_ID>"}.supabase.co/functions/v1/discord-bot-api`;
  const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "<ANON_KEY>";

  const endpoints = [
    {
      method: "GET",
      label: "Lấy link mời bot",
      path: `?action=invite-url`,
      desc: "Trả về URL OAuth2 để mời bot vào server Discord.",
      response: `{ "url": "https://discord.com/oauth2/authorize?client_id=...&scope=bot&permissions=..." }`,
    },
    {
      method: "POST",
      label: "Tạo link đăng nhập",
      path: "",
      desc: "Bot gọi khi user dùng lệnh /login hoặc ?login. Trả về link để user đăng nhập MyMirai.",
      body: `{
  "action": "generate-login-link",
  "discordUserId": "123456789",
  "discordUsername": "UserName"
}`,
      response: `{
  "loginUrl": "https://miraijc.lovable.app/auth/discord?state=<uuid>",
  "state": "<uuid>"
}`,
    },
    {
      method: "POST",
      label: "Xác thực & liên kết tài khoản",
      path: "",
      desc: "Frontend /auth/discord gọi khi user đăng nhập. Liên kết Discord ID với tài khoản MyMirai.",
      body: `{
  "action": "discord-login",
  "state": "<uuid>",
  "email": "user@example.com",
  "password": "********"
}`,
      response: `{
  "success": true,
  "discordUserId": "123456789",
  "username": "Tên người dùng",
  "message": "Đăng nhập thành công: Tên người dùng"
}`,
    },
    {
      method: "POST",
      label: "Kiểm tra trạng thái đăng nhập",
      path: "",
      desc: "Bot poll endpoint này để biết user đã đăng nhập chưa.",
      body: `{
  "action": "check-login-status",
  "state": "<uuid>"
}`,
      response: `{ "status": "pending" }  // hoặc "completed"`,
    },
  ];

  const steps = [
    { icon: Bot, title: "Thêm bot vào server", desc: "Bấm nút bên dưới để mời bot MyMirai vào server Discord." },
    { icon: Link2, title: "Dùng lệnh /login", desc: "Trong Discord, gõ /login hoặc ?login để nhận link đăng nhập MyMirai." },
    { icon: CheckCircle, title: "Liên kết tài khoản", desc: "Đăng nhập trên web, bot sẽ xác nhận thành công ngay trên Discord." },
  ];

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
          <div className={`inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 ${isDark ? "bg-amber-500/10" : "bg-amber-500/10"}`}>
            <Construction className="w-10 h-10 text-amber-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">Tính năng đang phát triển</h2>
          <p className={`text-sm max-w-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Tính năng Discord Bot hiện đang trong quá trình phát triển. Vui lòng quay lại sau!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-gray-950 text-gray-100" : "bg-gray-50 text-gray-900"}`}>
      {/* Full-screen background to prevent overscroll bleed */}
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

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Hero */}
        <div className="text-center py-4">
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
            <Bot className="w-8 h-8 text-[#5865F2]" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Kết nối Discord bot MyMirai</h2>
          <p className={`text-sm max-w-md mx-auto ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Thêm bot vào server Discord để liên kết tài khoản, nhận thông báo và sử dụng các tính năng từ Discord.
          </p>
        </div>

        {/* Steps */}
        <div className="space-y-3">
          {steps.map((step, i) => (
            <div key={i} className={`flex items-start gap-4 p-4 rounded-xl ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
              <div className={`flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${isDark ? "bg-[#5865F2]/20" : "bg-[#5865F2]/10"}`}>
                <step.icon className="w-5 h-5 text-[#5865F2]" />
              </div>
              <div>
                <p className="font-semibold text-sm">Bước {i + 1}: {step.title}</p>
                <p className={`text-xs mt-1 ${isDark ? "text-gray-400" : "text-gray-500"}`}>{step.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Add bot button */}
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

        {isSuperAdmin && (<>
        {/* API Endpoints */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pt-4">
            <Code2 className={`h-5 w-5 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
            <h3 className="font-bold text-lg">API Endpoints</h3>
          </div>

          {/* Base URL */}
          <div className={`rounded-xl p-4 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#5865F2]" />
                <span className="text-xs font-semibold uppercase tracking-wide">Base URL</span>
              </div>
              <button
                onClick={() => copyToClipboard(BASE_URL, "base")}
                className={`p-1.5 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
              >
                {copied === "base" ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <code className={`text-xs break-all block ${isDark ? "text-green-400" : "text-green-700"}`}>{BASE_URL}</code>
          </div>

          {/* Header */}
          <div className={`rounded-xl p-4 ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
            <div className="flex items-center gap-2 mb-2">
              <Key className="h-4 w-4 text-amber-500" />
              <span className="text-xs font-semibold uppercase tracking-wide">Required Headers</span>
            </div>
            <div className={`text-xs space-y-1 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
              <div className="flex items-center gap-2">
                <code className={`px-1.5 py-0.5 rounded ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>apikey</code>
                <span>: Supabase Anon Key</span>
                <button
                  onClick={() => copyToClipboard(ANON_KEY, "key")}
                  className={`p-1 rounded transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                >
                  {copied === "key" ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <code className={`px-1.5 py-0.5 rounded ${isDark ? "bg-gray-800" : "bg-gray-100"}`}>Content-Type</code>
                <span>: application/json (cho POST)</span>
              </div>
            </div>
          </div>

          {/* Endpoints list */}
          {endpoints.map((ep, i) => (
            <div key={i} className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
              <div className={`px-4 py-3 flex items-center gap-3 ${isDark ? "border-b border-gray-800" : "border-b border-gray-100"}`}>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  ep.method === "GET"
                    ? "bg-green-500/20 text-green-500"
                    : "bg-blue-500/20 text-blue-500"
                }`}>
                  {ep.method}
                </span>
                <span className="font-semibold text-sm flex-1">{ep.label}</span>
              </div>
              <div className="px-4 py-3 space-y-3">
                <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>{ep.desc}</p>

                {ep.path && (
                  <div>
                    <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Path</span>
                    <code className={`block text-xs mt-1 px-3 py-2 rounded-lg ${isDark ? "bg-gray-800 text-gray-300" : "bg-gray-50 text-gray-700"}`}>
                      {BASE_URL}{ep.path}
                    </code>
                  </div>
                )}

                {ep.body && (
                  <div>
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Request Body</span>
                      <button
                        onClick={() => copyToClipboard(ep.body!, `body-${i}`)}
                        className={`p-1 rounded transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                      >
                        {copied === `body-${i}` ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                    <pre className={`text-xs mt-1 px-3 py-2 rounded-lg overflow-x-auto ${isDark ? "bg-gray-800 text-green-400" : "bg-gray-50 text-green-700"}`}>
                      {ep.body}
                    </pre>
                  </div>
                )}

                <div>
                  <span className={`text-[10px] font-semibold uppercase ${isDark ? "text-gray-500" : "text-gray-400"}`}>Response</span>
                  <pre className={`text-xs mt-1 px-3 py-2 rounded-lg overflow-x-auto ${isDark ? "bg-gray-800 text-amber-400" : "bg-gray-50 text-amber-700"}`}>
                    {ep.response}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bot code snippet */}
        <div className={`rounded-xl overflow-hidden ${isDark ? "bg-gray-900 border border-gray-800" : "bg-white border border-gray-200 shadow-sm"}`}>
          <div className={`px-4 py-3 flex items-center justify-between ${isDark ? "border-b border-gray-800" : "border-b border-gray-100"}`}>
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-[#5865F2]" />
              <span className="font-semibold text-sm">Code mẫu bot (Node.js)</span>
            </div>
            <button
              onClick={() => copyToClipboard(botCode, "bot")}
              className={`p-1.5 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
            >
              {copied === "bot" ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
          <pre className={`px-4 py-3 text-xs overflow-x-auto ${isDark ? "text-green-400" : "text-green-700"}`}>
            {botCode}
          </pre>
        </div>
        </>)}

        <div className="pb-8" />
      </div>
    </div>
  );
};

const botCode = `// bot.js - Discord bot MyMirai
const { Client, GatewayIntentBits } = require('discord.js');
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const API_URL = '<BASE_URL>';
const API_KEY = '<SUPABASE_ANON_KEY>';

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;

  if (msg.content === '?login') {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: API_KEY,
      },
      body: JSON.stringify({
        action: 'generate-login-link',
        discordUserId: msg.author.id,
        discordUsername: msg.author.username,
      }),
    });
    const data = await res.json();
    if (data.loginUrl) {
      msg.reply('Để liên kết tài khoản MyMirai, truy cập:\\n' + data.loginUrl);

      // Poll for login completion
      const interval = setInterval(async () => {
        const check = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: API_KEY,
          },
          body: JSON.stringify({
            action: 'check-login-status',
            state: data.state,
          }),
        });
        const result = await check.json();
        if (result.status === 'completed') {
          clearInterval(interval);
          msg.reply('✅ Đăng nhập thành công! Tài khoản đã được liên kết.');
        }
      }, 5000); // Poll every 5 seconds

      // Stop polling after 10 minutes
      setTimeout(() => clearInterval(interval), 10 * 60 * 1000);
    }
  }
});

client.login('<YOUR_BOT_TOKEN>');`;

export default Discord;
