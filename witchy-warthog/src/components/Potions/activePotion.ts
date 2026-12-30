import { useSyncExternalStore } from 'react';
import { POTION_LASTS_MS, potionOf } from '../../potions';

// The potion that was drunk on this device, until it wears off.
export interface ActivePotion {
  id: string;
  until: number;
}

const KEY = 'witchyWarthog.potion';

const read = (): ActivePotion | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved && potionOf(saved.id) && saved.until > Date.now() && saved.until <= Date.now() + POTION_LASTS_MS ? saved : null;
  } catch {
    return null;
  }
};

let active = read();
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const apply = (next: ActivePotion | null) => {
  active = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => apply(read()), next.until - Date.now() + 50);
  listeners.forEach(listener => listener());
};
apply(active);

window.addEventListener('storage', event => { if (event.key === KEY) apply(read()); });
// Timers stand still while a computer sleeps.
document.addEventListener('visibilitychange', () => { if (active && active.until <= Date.now()) apply(null); });

const save = (next: ActivePotion | null) => {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Then it only lasts for this visit.
  }
  apply(next);
};

export const drink = (id: string) => save({ id, until: Date.now() + POTION_LASTS_MS });
export const takeAntidote = () => save(null);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useActivePotion = () => useSyncExternalStore(subscribe, () => active);
