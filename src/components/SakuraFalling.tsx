import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface Petal {
  id: number;
  left: number;
  top: number;
  animationDuration: number;
  animationDelay: number;
  size: number;
}

interface FallingEffectSettings {
  type: 'sakura' | 'pandoru';
  enabled: boolean;
}

interface ThemeSettings {
  theme: 'default' | 'christmas' | 'f1';
}

const SakuraFalling = () => {
  const [petals, setPetals] = useState<Petal[]>([]);

  // Fetch falling effect settings
  const { data: fallingSettings } = useQuery<FallingEffectSettings>({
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
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  // Fetch system theme settings
  const { data: themeSettings } = useQuery<ThemeSettings>({
    queryKey: ['system-settings', 'system_theme'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .eq('key', 'system_theme')
        .single();

      if (error) throw error;
      return data.value as unknown as ThemeSettings;
    },
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnMount: true,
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
      
      return data.map((image) => 
        supabase.storage
          .from('pandoru-images')
          .getPublicUrl(image.name).data.publicUrl
      );
    },
    enabled: fallingSettings?.type === 'pandoru' && themeSettings?.theme === 'default',
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const isF1Theme = themeSettings?.theme === 'f1';
    const count = isF1Theme ? 8 : 20; // Fewer cars for F1

    const newPetals: Petal[] = Array.from({ length: count }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      top: isF1Theme ? 10 + Math.random() * 70 : 0, // Random vertical position for F1 cars
      animationDuration: isF1Theme ? 3 + Math.random() * 4 : 10 + Math.random() * 10,
      animationDelay: isF1Theme ? Math.random() * 8 : Math.random() * 5,
      size: 0.5 + Math.random() * 1,
    }));
    setPetals(newPetals);
  }, [themeSettings?.theme]);

  // Don't render if falling effect is disabled
  if (!fallingSettings?.enabled) {
    return null;
  }

  const currentTheme = themeSettings?.theme || 'default';

  // F1 Theme - Racing cars
  if (currentTheme === 'f1') {
    return (
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
        {petals.map((petal) => (
          <div
            key={petal.id}
            className="absolute animate-f1-race"
            style={{
              top: `${petal.top}%`,
              animationDuration: `${petal.animationDuration}s`,
              animationDelay: `${petal.animationDelay}s`,
            }}
          >
            <span 
              className="text-2xl"
              style={{ transform: `scale(${petal.size})` }}
            >
              🏎️
            </span>
          </div>
        ))}
      </div>
    );
  }

  // Christmas Theme - Snowfall
  if (currentTheme === 'christmas') {
    return (
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
        {petals.map((petal) => (
          <div
            key={petal.id}
            className="absolute animate-snow-fall"
            style={{
              left: `${petal.left}%`,
              animationDuration: `${petal.animationDuration}s`,
              animationDelay: `${petal.animationDelay}s`,
              fontSize: `${petal.size}rem`,
            }}
          >
            ❄️
          </div>
        ))}
      </div>
    );
  }

  // Default Theme - Sakura or Pandoru
  // Don't render pandoru if no images uploaded
  if (fallingSettings?.type === 'pandoru' && (!pandoruImages || pandoruImages.length === 0)) {
    return null;
  }

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {petals.map((petal) => {
        const content =
          fallingSettings?.type === 'pandoru' && pandoruImages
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
              fontSize: fallingSettings?.type === 'sakura' ? `${petal.size}rem` : undefined,
            }}
          >
            {fallingSettings?.type === 'pandoru' ? (
              <img
                src={content as string}
                alt="pandoru"
                className="w-8 h-8 object-contain"
                style={{
                  transform: `scale(${petal.size})`,
                }}
                onError={(e) => {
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
