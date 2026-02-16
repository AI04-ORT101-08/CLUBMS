import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Users, Wifi, WifiOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";

interface OnlinePlayer {
  userId: string;
  fullName: string;
  email: string;
  joinedAt: string;
}

const GameManagement = () => {
  const navigate = useNavigate();
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);

  useEffect(() => {
    const channel = supabase.channel('game-presence', {
      config: { presence: { key: 'players' } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const players: OnlinePlayer[] = [];
        Object.values(state).forEach((presences: any[]) => {
          presences.forEach((p) => {
            players.push({
              userId: p.userId,
              fullName: p.fullName || 'Unknown',
              email: p.email || '',
              joinedAt: p.joinedAt || new Date().toISOString(),
            });
          });
        });
        setOnlinePlayers(players);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto px-4 py-6 max-w-2xl">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold">🎮 Quản lý trò chơi</h1>
        </div>

        {/* Online players */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-primary" />
              Người chơi đang online
              <span className="ml-auto text-sm font-normal bg-primary/10 text-primary px-2 py-1 rounded-full">
                {onlinePlayers.length} người
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {onlinePlayers.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Chưa có ai đang chơi game
              </p>
            ) : (
              <div className="space-y-3">
                {onlinePlayers.map((player, idx) => (
                  <div
                    key={player.userId + '-' + idx}
                    className="flex items-center gap-3 p-3 rounded-lg border bg-card"
                  >
                    <div className="relative">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
                        {player.fullName?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <Wifi className="h-3 w-3 text-green-500 absolute -bottom-0.5 -right-0.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{player.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">{player.email}</p>
                    </div>
                    <WifiOff className="h-4 w-4 text-green-500 hidden" />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default GameManagement;
