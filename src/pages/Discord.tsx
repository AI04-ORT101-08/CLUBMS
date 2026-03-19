import { useState } from "react";
import { Bot, ExternalLink, Link2, CheckCircle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";

const Discord = () => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleAddBot = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("discord-bot-api", {
        body: null,
        method: "GET",
      });

      // Use query params approach
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/discord-bot-api?action=invite-url`,
        {
          headers: {
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
        }
      );
      const result = await res.json();

      if (result.url) {
        window.open(result.url, "_blank");
      } else {
        toast({
          title: "Lỗi",
          description: "Không thể lấy link mời bot",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Lỗi",
        description: "Không thể kết nối server",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    {
      icon: Bot,
      title: "Thêm bot vào server",
      desc: "Bấm nút bên dưới để mời bot MyMirai vào server Discord của bạn.",
    },
    {
      icon: Link2,
      title: "Dùng lệnh /login",
      desc: "Trong Discord, gõ /login hoặc ?login để nhận link đăng nhập MyMirai.",
    },
    {
      icon: CheckCircle,
      title: "Liên kết tài khoản",
      desc: "Đăng nhập trên web, bot sẽ xác nhận thành công ngay trên Discord.",
    },
  ];

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container max-w-3xl mx-auto px-4 pt-24 pb-16">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#5865F2]/20 mb-4">
            <Bot className="w-8 h-8 text-[#5865F2]" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Kết nối Discord bot MyMirai
          </h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Thêm bot MyMirai vào server Discord để liên kết tài khoản, nhận thông báo và sử dụng các tính năng trực tiếp từ Discord.
          </p>
        </div>

        {/* Steps */}
        <div className="grid gap-4 mb-8">
          {steps.map((step, i) => (
            <Card key={i} className="bg-card/60 backdrop-blur border-border/50">
              <CardContent className="flex items-start gap-4 p-5">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 shrink-0 mt-0.5">
                  <step.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">
                    Bước {i + 1}: {step.title}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">{step.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Add bot button */}
        <div className="flex justify-center">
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

        {/* Bot code snippet for external hosting */}
        <Card className="mt-12 bg-card/60 backdrop-blur border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-muted-foreground" />
              Hướng dẫn cho developer
            </CardTitle>
            <CardDescription>
              Code mẫu discord.js để chạy bot trên server riêng (Node.js)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="bg-black/40 rounded-lg p-4 text-xs text-green-400 overflow-x-auto whitespace-pre">
{`// bot.js - Discord bot MyMirai
const { Client, GatewayIntentBits } = require('discord.js');
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const API_URL = 'https://${import.meta.env.VITE_SUPABASE_PROJECT_ID || '<PROJECT_ID>'}.supabase.co/functions/v1/discord-bot-api';
const API_KEY = '<SUPABASE_ANON_KEY>';

client.on('messageCreate', async (msg) => {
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
    }
  }
});

client.login('<YOUR_BOT_TOKEN>');`}
            </pre>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Discord;
