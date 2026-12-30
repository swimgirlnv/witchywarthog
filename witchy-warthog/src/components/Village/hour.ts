import { useSyncExternalStore } from 'react';
import { previewed } from '../../preview';

export const PARTS_OF_DAY = ['dawn', 'day', 'dusk', 'night'] as const;
export type PartOfDay = typeof PARTS_OF_DAY[number];

export const partOfDay = (hour: number): PartOfDay => {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
};

const CHECK_MS = 60 * 1000;
const PREVIEW = previewed('time', PARTS_OF_DAY);

const now = () => PREVIEW ?? partOfDay(new Date().getHours());
const everyMinute = (check: () => void) => {
  const timer = setInterval(check, CHECK_MS);
  return () => clearInterval(timer);
};

// Follows the player's own clock, for as long as the page stays open.
export const usePartOfDay = () => useSyncExternalStore(everyMinute, now);
