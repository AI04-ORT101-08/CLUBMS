import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const SpeakerDisplay = () => {
  const { id } = useParams<{ id: string }>();
  const [currentPayment, setCurrentPayment] = useState<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const processedPayments = useRef<Set<string>>(new Set());

  // Check access
  useEffect(() => {
    const hasAccess = sessionStorage.getItem(`speaker_${id}`);
    if (!hasAccess) {
      window.location.href = '/speaker';
    }
  }, [id]);

  const { data: speaker, isLoading } = useQuery({
    queryKey: ['speaker', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('speakers')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Subscribe to real-time payment updates
  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel(`speaker-payments-${id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'speaker_payments',
          filter: `speaker_id=eq.${id}`,
        },
        (payload) => {
          console.log('Payment update:', payload);
          if (payload.eventType === 'INSERT') {
            const payment = payload.new as any;
            if (payment.status === 'pending') {
              setCurrentPayment(payment);
            }
          } else if (payload.eventType === 'UPDATE') {
            const payment = payload.new as any;
            if (payment.status === 'completed' && !processedPayments.current.has(payment.id)) {
              processedPayments.current.add(payment.id);
              // Play success sound and announce, then hide QR
              announcePayment(payment.amount).then(() => {
                setCurrentPayment(null);
              });
            } else if (payment.status === 'cancelled' || payment.status === 'expired') {
              // Payment was cancelled or expired, return to banner
              setCurrentPayment(null);
            } else if (payment.status === 'pending') {
              setCurrentPayment(payment);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  // Check for pending payments on load
  useEffect(() => {
    const checkPendingPayments = async () => {
      if (!id) return;
      
      const { data } = await supabase
        .from('speaker_payments')
        .select('*')
        .eq('speaker_id', id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1);
      
      if (data && data.length > 0) {
        setCurrentPayment(data[0]);
      }
    };
    
    checkPendingPayments();
  }, [id]);

  const announcePayment = async (amount: number): Promise<void> => {
    const formattedAmount = new Intl.NumberFormat('vi-VN').format(amount);
    const text = `MiraiPay đã nhận ${formattedAmount} đồng`;
    
    return new Promise(async (resolve) => {
      try {
        // Use ElevenLabs TTS
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            },
            body: JSON.stringify({ text }),
          }
        );

        if (!response.ok) {
          throw new Error(`TTS request failed: ${response.status}`);
        }

        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        
        // Wait for audio to finish playing before resolving
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          toast.success(text);
          resolve();
        };
        
        audio.onerror = () => {
          URL.revokeObjectURL(audioUrl);
          toast.success(text);
          resolve();
        };
        
        await audio.play();
      } catch (error) {
        console.error('ElevenLabs TTS error:', error);
        // Fallback to Web Speech API
        if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'vi-VN';
          utterance.rate = 0.9;
          utterance.onend = () => {
            toast.success(text);
            resolve();
          };
          utterance.onerror = () => {
            toast.success(text);
            resolve();
          };
          window.speechSynthesis.speak(utterance);
        } else {
          toast.success(text);
          resolve();
        }
      }
    });
  };

  const generateQRUrl = () => {
    if (!currentPayment) return '';
    return `https://qr.sepay.vn/img?acc=VQRQAELYF2308&bank=MBBank&amount=${currentPayment.amount}&des=${encodeURIComponent(currentPayment.transaction_code)}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-pink-200 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  if (!speaker) {
    return (
      <div className="min-h-screen bg-pink-200 flex items-center justify-center text-white">
        <p>Không tìm thấy loa</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-pink-200 flex items-center justify-center overflow-hidden">
      {currentPayment ? (
        <div className="text-center p-8 animate-fade-in">
          <h2 className="text-3xl font-bold text-white mb-4">
            Thanh toán: {new Intl.NumberFormat('vi-VN').format(currentPayment.amount)} VNĐ
          </h2>
          <div className="bg-white p-4 rounded-2xl inline-block mb-4">
            <img 
              src={generateQRUrl()} 
              alt="QR Payment"
              className="w-80 h-80 object-contain"
            />
          </div>
          <p className="text-white text-lg">
            Mã giao dịch: <span className="font-mono font-bold">{currentPayment.transaction_code}</span>
          </p>
          <p className="text-gray-400 mt-2">Quét mã QR để thanh toán</p>
        </div>
      ) : (
        <div className="w-full h-screen flex items-center justify-center">
          {speaker.banner_url ? (
            <img 
              src={speaker.banner_url} 
              alt={speaker.name}
              className="max-w-full max-h-full object-contain"
            />
          ) : (
            <div className="text-center text-white">
              <h1 className="text-4xl font-bold mb-4">{speaker.name}</h1>
              <p className="text-gray-400">Đang chờ thanh toán...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SpeakerDisplay;
