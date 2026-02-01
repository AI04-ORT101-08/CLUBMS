import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Volume2, Lock } from "lucide-react";

const Speakers = () => {
  const [selectedSpeaker, setSelectedSpeaker] = useState<any>(null);
  const [password, setPassword] = useState("");
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const { data: speakers, isLoading } = useQuery({
    queryKey: ['active-speakers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('speakers')
        .select('id, name, banner_url')
        .eq('is_active', true)
        .order('name');
      
      if (error) throw error;
      return data;
    },
  });

  const handleSpeakerClick = (speaker: any) => {
    setSelectedSpeaker(speaker);
    setPassword("");
    setShowPasswordDialog(true);
  };

  const handleVerifyPassword = async () => {
    if (!selectedSpeaker || !password) return;
    
    setIsVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-kiosk-password', {
        body: { 
          kioskId: selectedSpeaker.id, 
          password,
          type: 'speaker'
        }
      });

      if (error || !data?.valid) {
        toast.error("Mật khẩu không đúng");
        return;
      }

      // Store speaker access in sessionStorage
      sessionStorage.setItem(`speaker_${selectedSpeaker.id}`, 'true');
      
      // Navigate to speaker display page
      window.location.href = `/speaker/${selectedSpeaker.id}`;
    } catch (error) {
      console.error('Error verifying password:', error);
      toast.error("Có lỗi xảy ra");
    } finally {
      setIsVerifying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Loa Xác Nhận Thanh Toán
          </h1>
          <p className="text-muted-foreground">Chọn loa để hiển thị</p>
        </div>

        {speakers?.length === 0 ? (
          <Card className="border-primary/20">
            <CardContent className="py-12 text-center">
              <Volume2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Chưa có loa nào được tạo</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {speakers?.map((speaker) => (
              <Card 
                key={speaker.id}
                className="border-primary/20 cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02]"
                onClick={() => handleSpeakerClick(speaker)}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <Volume2 className="h-5 w-5 text-primary" />
                    {speaker.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {speaker.banner_url ? (
                    <img 
                      src={speaker.banner_url} 
                      alt={speaker.name}
                      className="w-full h-32 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-full h-32 bg-muted rounded-lg flex items-center justify-center">
                      <Volume2 className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Nhập mật khẩu cho {selectedSpeaker?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVerifyPassword()}
            />
            <Button 
              onClick={handleVerifyPassword} 
              className="w-full"
              disabled={isVerifying || !password}
            >
              {isVerifying ? "Đang xác thực..." : "Xác nhận"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Speakers;
