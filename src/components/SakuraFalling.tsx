import { useEffect, useState } from 'react';

interface Petal {
  id: number;
  left: number;
  animationDuration: number;
  animationDelay: number;
  size: number;
}

const SakuraFalling = () => {
  const [petals, setPetals] = useState<Petal[]>([]);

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

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {petals.map((petal) => (
        <div
          key={petal.id}
          className="absolute animate-sakura-fall"
          style={{
            left: `${petal.left}%`,
            animationDuration: `${petal.animationDuration}s`,
            animationDelay: `${petal.animationDelay}s`,
            fontSize: `${petal.size}rem`,
          }}
        >
          🌸
        </div>
      ))}
    </div>
  );
};

export default SakuraFalling;
