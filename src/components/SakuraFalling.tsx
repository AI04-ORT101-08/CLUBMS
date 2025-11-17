import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface Petal {
  id: number;
  left: number;
  animationDuration: number;
  animationDelay: number;
  size: number;
}

interface FallingEffectSettings {
  type: 'sakura' | 'pandoru';
  enabled: boolean;
}

const SakuraFalling = () => {
  const [petals, setPetals] = useState<Petal[]>([]);

  // Fetch settings
  const { data: settings } = useQuery<FallingEffectSettings>({
    queryKey: ['system-settings', 'falling_effect'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .eq('key', 'falling_effect')
        .single();

      if (error) throw error;
      return data.value as unknown as FallingEffectSettings;
    },
    staleTime: 30 * 1000, // 30 seconds - keep fresh but refetch more often
    gcTime: 5 * 60 * 1000, // 5 minutes cache
    refetchOnMount: true, // Refetch when component mounts
    refetchOnWindowFocus: false,
  });

  // Fetch pandoru images
  const { data: pandoruImages } = useQuery<string[]>({
    queryKey: ['pandoru-images'],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from('pandoru-images')
        .list();

      if (error) throw error;
      
      // Get public URLs
      return data.map((image) => 
        supabase.storage
          .from('pandoru-images')
          .getPublicUrl(image.name).data.publicUrl
      );
    },
    enabled: settings?.type === 'pandoru',
    staleTime: 2 * 60 * 1000, // 2 minutes - shorter stale time
    gcTime: 10 * 60 * 1000, // 10 minutes - keep in cache
    refetchOnMount: true, // Refetch when enabled changes
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    // Create 20 petals with random properties
    const newPetals: Petal[] = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      left: Math.random() * 100, // Random horizontal position (0-100%)
      animationDuration: 10 + Math.random() * 10, // 10-20 seconds
      animationDelay: Math.random() * 5, // 0-5 seconds delay
      size: 0.5 + Math.random() * 1, // 0.5-1.5 size multiplier
    }));
    setPetals(newPetals);
  }, []);

  // Don't render if disabled
  if (!settings?.enabled) {
    return null;
  }

  // Don't render pandoru if no images uploaded
  if (settings?.type === 'pandoru' && (!pandoruImages || pandoruImages.length === 0)) {
    return null;
  }

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {petals.map((petal) => {
        const content =
          settings?.type === 'pandoru' && pandoruImages
            ? pandoruImages[petal.id % pandoruImages.length]
            : '🌸';

        return (
          <div
            key={petal.id}
            className="absolute animate-sakura-fall"
            style={{
              left: `${petal.left}%`,
              animationDuration: `${petal.animationDuration}s`,
              animationDelay: `${petal.animationDelay}s`,
              fontSize: settings?.type === 'sakura' ? `${petal.size}rem` : undefined,
            }}
          >
            {settings?.type === 'pandoru' ? (
              <img
                src={content as string}
                alt="pandoru"
                className="w-8 h-8 object-contain"
                style={{
                  transform: `scale(${petal.size})`,
                }}
                onError={(e) => {
                  // Fallback to emoji if image fails to load
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              content
            )}
          </div>
        );
      })}
    </div>
  );
};

export default SakuraFalling;
