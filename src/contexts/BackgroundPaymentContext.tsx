import { createContext, useContext, useEffect, useRef, useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface PendingPayment {
  id: string;
  type: "event" | "fund" | "speaker" | "donation";
  payload: Record<string, any>;
  registeredAt: number;
  isActive: boolean; // true = page is open (fast polling handled by page), false = background
}

const BACKGROUND_POLL_INTERVAL = 60_000; // 1 minute
const BACKGROUND_MAX_DURATION = 30 * 60_000; // 30 minutes
const STORAGE_KEY = "pending_payments";

interface BackgroundPaymentContextType {
  registerPayment: (id: string, type: PendingPayment["type"], payload: Record<string, any>) => void;
  unregisterPayment: (id: string) => void;
  markActive: (id: string) => void;
  markInactive: (id: string) => void;
  removePayment: (id: string) => void;
  manualConfirm: (payment: PendingPayment) => Promise<boolean>;
  pendingCount: number;
  pendingPayments: PendingPayment[];
}

const BackgroundPaymentContext = createContext<BackgroundPaymentContextType>({
  registerPayment: () => {},
  unregisterPayment: () => {},
  markActive: () => {},
  markInactive: () => {},
  removePayment: () => {},
  manualConfirm: async () => false,
  pendingCount: 0,
  pendingPayments: [],
});

export const useBackgroundPayment = () => useContext(BackgroundPaymentContext);

function loadFromStorage(): PendingPayment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const items: PendingPayment[] = JSON.parse(raw);
    // Keep all payments (don't filter expired - admin may need to manually confirm)
    return items;
  } catch {
    return [];
  }
}

function saveToStorage(payments: PendingPayment[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
}

async function verifyEventPayment(payload: Record<string, any>) {
  const { data, error } = await supabase.functions.invoke("verify-event-payment", {
    body: { registration_id: payload.registrationId },
  });
  if (error) throw error;
  return data?.verified === true;
}

async function verifyFundPayment(payload: Record<string, any>) {
  const { data, error } = await supabase.functions.invoke("verify-payment", {
    body: { transaction_code: payload.transactionCode },
  });
  if (error) throw error;
  return data?.verified && data.verified.length > 0;
}

async function verifySpeakerPayment(payload: Record<string, any>) {
  const { data, error } = await supabase.functions.invoke("verify-speaker-payment", {
    body: { transactionCode: payload.transactionCode },
  });
  if (error) throw error;
  return data?.verified === true;
}

async function verifyDonationPayment(payload: Record<string, any>) {
  const { data, error } = await supabase.functions.invoke("verify-donation-payment", {
    body: { donation_id: payload.donationId },
  });
  if (error) throw error;
  return data?.verified === true;
}

export function BackgroundPaymentProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const paymentsRef = useRef<PendingPayment[]>(loadFromStorage().map(p => ({ ...p, isActive: false })));
  const [, forceUpdate] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sync = useCallback(() => {
    saveToStorage(paymentsRef.current);
    forceUpdate(n => n + 1);
  }, []);

  const registerPayment = useCallback((id: string, type: PendingPayment["type"], payload: Record<string, any>) => {
    const existing = paymentsRef.current.find(p => p.id === id);
    if (existing) return;
    paymentsRef.current.push({ id, type, payload, registeredAt: Date.now(), isActive: true });
    sync();
  }, [sync]);

  const unregisterPayment = useCallback((id: string) => {
    paymentsRef.current = paymentsRef.current.filter(p => p.id !== id);
    sync();
  }, [sync]);

  const markActive = useCallback((id: string) => {
    const p = paymentsRef.current.find(p => p.id === id);
    if (p) p.isActive = true;
  }, []);

  const markInactive = useCallback((id: string) => {
    const p = paymentsRef.current.find(p => p.id === id);
    if (p) p.isActive = false;
    sync();
  }, [sync]);

  const removePayment = useCallback((id: string) => {
    paymentsRef.current = paymentsRef.current.filter(p => p.id !== id);
    sync();
  }, [sync]);

  const handleVerificationSuccess = useCallback((payment: PendingPayment) => {
    removePayment(payment.id);
    
    if (payment.type === "event") {
      queryClient.invalidateQueries({ queryKey: ["registration-counts"] });
      toast({
        title: "Thanh toán vé thành công! ✅",
        description: "Vé đã được tạo và gửi đến email của bạn.",
      });
    } else if (payment.type === "fund") {
      queryClient.invalidateQueries({ queryKey: ["club-funds"] });
      queryClient.invalidateQueries({ queryKey: ["user-fund-payments"] });
      toast({
        title: "Thanh toán quỹ thành công! ✅",
        description: "Đã xác nhận thanh toán quỹ CLB.",
      });
    } else if (payment.type === "speaker") {
      queryClient.invalidateQueries({ queryKey: ["speakers"] });
      queryClient.invalidateQueries({ queryKey: ["pending-speaker-payments"] });
      toast({
        title: "Thanh toán loa thành công! ✅",
        description: "Đã xác nhận thanh toán.",
      });
    } else if (payment.type === "donation") {
      queryClient.invalidateQueries({ queryKey: ["donate-leaderboard"] });
      toast({
        title: "Donate thành công! 💖",
        description: "Cảm ơn bạn đã ủng hộ MiraiKohi.",
      });
    }
  }, [removePayment, queryClient, toast]);

  const manualConfirm = useCallback(async (payment: PendingPayment): Promise<boolean> => {
    try {
      const { data, error } = await supabase.functions.invoke("manual-confirm-payment", {
        body: { type: payment.type, payload: payment.payload },
      });
      if (error) throw error;
      if (data?.success) {
        handleVerificationSuccess(payment);
        return true;
      }
      return false;
    } catch (err) {
      console.error("Manual confirm error:", err);
      toast({
        title: "Lỗi xác nhận thủ công",
        description: err instanceof Error ? err.message : "Không thể xác nhận",
        variant: "destructive",
      });
      return false;
    }
  }, [handleVerificationSuccess, toast]);

  // Background polling for inactive payments (only non-expired)
  useEffect(() => {
    const pollInactive = async () => {
      const now = Date.now();
      const toCheck = paymentsRef.current.filter(
        p => !p.isActive && now - p.registeredAt < BACKGROUND_MAX_DURATION
      );

      for (const payment of toCheck) {
        try {
          let verified = false;
          if (payment.type === "event") {
            verified = await verifyEventPayment(payment.payload);
          } else if (payment.type === "fund") {
            verified = await verifyFundPayment(payment.payload);
          } else if (payment.type === "speaker") {
            verified = await verifySpeakerPayment(payment.payload);
          } else if (payment.type === "donation") {
            verified = await verifyDonationPayment(payment.payload);
          }

          if (verified) {
            handleVerificationSuccess(payment);
          }
        } catch (err) {
          console.error(`Background verify error for ${payment.type}:`, err);
        }
      }
    };

    intervalRef.current = setInterval(pollInactive, BACKGROUND_POLL_INTERVAL);
    pollInactive();

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [handleVerificationSuccess, sync]);

  return (
    <BackgroundPaymentContext.Provider value={{ registerPayment, unregisterPayment, markActive, markInactive, removePayment, manualConfirm, pendingCount: paymentsRef.current.length, pendingPayments: paymentsRef.current }}>
      {children}
    </BackgroundPaymentContext.Provider>
  );
}
