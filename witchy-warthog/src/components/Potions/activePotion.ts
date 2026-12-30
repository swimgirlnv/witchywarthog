import { useEffect, useState, useSyncExternalStore } from 'react';
import { POTION_LASTS_MS, wearsOffAt, workingPotion, type Drink, type Potion } from '../../potions';
import { shareDrink, subscribeToProfile } from '../../services/profiles';

// What was drunk last, kept on this device and on the profile. Wherever they differ, the later one counts.
interface LocalDrink extends Drink {
  // Whose it is, because players can share a computer.
  uid?: string;
}

const KEY = 'witchyWarthog.potion';

const read = (): LocalDrink | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof saved?.id !== 'string') return null;
    // Before potions were shared, the time they wear off was saved.
    const at = saved.at ?? saved.until - POTION_LASTS_MS;
    return Number.isFinite(at) ? { id: saved.id, at, uid: saved.uid } : null;
  } catch {
    return null;
  }
};

let latest = read();
const listeners = new Set<() => void>();

const apply = (next: LocalDrink | null) => {
  latest = next;
  listeners.forEach(listener => listener());
};

window.addEventListener('storage', event => { if (event.key === KEY) apply(read()); });

const save = (next: LocalDrink | null) => {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Then it only lasts for this visit.
  }
  apply(next);
};

export const drink = (uid: string, id: string) => {
  const next = { id, at: Date.now() };
  save({ ...next, uid });
  // Without a connection others see it later, when the profile is read again.
  shareDrink(uid, next).catch(() => {});
};
export const takeAntidote = (uid: string) => drink(uid, '');

// Keeps this device and the profile the same.
export const useSharedDrink = (uid: string | undefined) => useEffect(() => {
  if (!uid) return;
  return subscribeToProfile(uid, profile => {
    if (!profile) return;
    const mine = latest && (!latest.uid || latest.uid === uid) ? latest : null;
    const shared = profile.hex;
    if (mine && mine.at > (shared?.at ?? 0)) {
      if (workingPotion(mine) || workingPotion(shared)) shareDrink(uid, { id: mine.id, at: mine.at }).catch(() => {});
    } else if (shared && (shared.at !== mine?.at || shared.id !== mine.id)) save({ ...shared, uid });
    else if (latest && !mine) save(null);
  }, () => {});
}, [uid]);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

// The potion that works on a player now, until it wears off.
export const useWorkingPotion = (last: Drink | null | undefined): Potion | undefined => {
  const [, setChecks] = useState(0);
  const potion = workingPotion(last);
  const endsAt = last && potion ? wearsOffAt(last) : null;
  useEffect(() => {
    if (endsAt === null) return;
    const check = () => setChecks(count => count + 1);
    const timer = setTimeout(check, Math.min(endsAt - Date.now() + 50, POTION_LASTS_MS));
    // Timers stand still while a computer sleeps.
    document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, [endsAt]);
  return potion;
};

export const useActivePotion = (): { id: string; until: number } | null => {
  const last = useSyncExternalStore(subscribe, () => latest);
  const potion = useWorkingPotion(last);
  return last && potion ? { id: potion.id, until: wearsOffAt(last) } : null;
};
