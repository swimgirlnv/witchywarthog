import { useSyncExternalStore } from 'react';
import { previewed } from '../preview';

const SKIES = ['clear', 'clouds', 'fog', 'rain', 'snow', 'storm'] as const;
export interface Weather { sky: typeof SKIES[number]; heavy: boolean }

const CHECK_MS = 20 * 60 * 1000;

const preview = previewed('weather', SKIES);

// Undefined until the first answer, and null when nobody knows, such as on localhost.
let weather: Weather | null | undefined = preview && { sky: preview, heavy: true };
let isAsking = false;
const listeners = new Set<() => void>();

const isWeather = (answer: any): answer is Weather => SKIES.includes(answer?.sky);

// The weather where the player is. api/weather.js works out the place, so the page never knows it or asks for it.
const ask = async () => {
  let answer: unknown = null;
  try {
    const response = await fetch('/api/weather');
    if (response.ok) answer = await response.json();
  } catch {
    // Offline, or not on the public site.
  }
  // After a failed check, the last known weather stays.
  if (isWeather(answer)) weather = answer;
  else weather ??= null;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!isAsking && !preview) {
    isAsking = true;
    ask();
    setInterval(() => { if (!document.hidden) ask(); }, CHECK_MS);
  }
  return () => { listeners.delete(listener); };
};

export const useWeather = () => useSyncExternalStore(subscribe, () => weather);
