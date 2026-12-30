import { useEffect, useState } from 'react';

export type PartOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export const partOfDay = (hour: number): PartOfDay => {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
};

const CHECK_MS = 60 * 1000;

// Follows the player's own clock, for as long as the page stays open.
export const usePartOfDay = () => {
  const [part, setPart] = useState(() => partOfDay(new Date().getHours()));
  useEffect(() => {
    const timer = setInterval(() => setPart(partOfDay(new Date().getHours())), CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  return part;
};
