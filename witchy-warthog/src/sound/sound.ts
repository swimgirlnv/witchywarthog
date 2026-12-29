import { useEffect, useSyncExternalStore } from 'react';
import type { SoundName, Synth } from './synth';

// Whether sound is on, and the way in for everything that makes one. The sounds themselves are in synth.ts.

const STORAGE_KEY = 'witchyWarthogSound';

export interface SoundSettings {
  // Silences everything.
  muted: boolean;
  // Off leaves only the sound effects.
  music: boolean;
}

const readSettings = (): SoundSettings => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { muted: saved?.muted === true, music: saved?.music !== false };
  } catch {
    // Storage can be blocked. Sound then goes back to normal on each visit.
    return { muted: false, music: true };
  }
};

let settings = readSettings();
const listeners = new Set<() => void>();
let context: AudioContext | null = null;
let synth: Promise<Synth> | null = null;
let isInGame = false;

const applySettings = () => synth?.then(loaded => {
  loaded.setMuted(settings.muted);
  loaded.setMusic(isInGame && settings.music && !settings.muted && !document.hidden);
}).catch(() => {});

// Browsers only allow sound after a click or a key press, and phones can take it away again, after a call for one.
// The audio has to be started during the click itself, so only the sounds are loaded later.
const unlock = () => {
  if (settings.muted || !window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state !== 'running') context.resume().catch(() => {});
  if (synth) return;
  const target = context;
  synth = import('./synth').then(({ createSynth }) => createSynth(target));
  // Without a connection the game is silent, and the next click tries again.
  synth.catch(() => { synth = null; });
  applySettings();
};

export const watchForFirstClick = () => {
  ['click', 'touchend', 'keydown'].forEach(event => window.addEventListener(event, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', applySettings);
};

export const changeSound = (change: Partial<SoundSettings>) => {
  settings = { ...settings, ...change };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Then it only lasts for this visit.
  }
  unlock();
  applySettings();
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useSoundSettings = () => useSyncExternalStore(subscribe, () => settings);

// Until the player has clicked something, sounds are skipped instead of saved up.
export const playSound = (name: SoundName, volume = 1, waitMs = 0) => {
  if (settings.muted || context?.state !== 'running') return;
  synth?.then(loaded => loaded.play(name, volume, waitMs / 1000)).catch(() => {});
};

// Plays the forest music for as long as the page that uses it is open.
export const useForestMusic = () => {
  useEffect(() => {
    isInGame = true;
    applySettings();
    return () => { isInGame = false; applySettings(); };
  }, []);
};

// Plays once when something opens, or some time after.
export const useOpeningSound = (name: SoundName, waitMs = 0, isOn = true) => {
  useEffect(() => {
    if (!isOn) return;
    const timer = setTimeout(() => playSound(name), waitMs);
    return () => clearTimeout(timer);
  }, [isOn, name, waitMs]);
};
