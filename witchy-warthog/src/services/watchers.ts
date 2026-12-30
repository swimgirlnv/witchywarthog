import { collection, doc, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { roomRef } from './gameRooms';
import { listenToQuery } from './live';

// Friends who watch a started game without playing in it. See firestore.rules for who may.

export interface Watcher {
  uid: string;
  name: string;
  isHere: boolean;
}

export const SAY_WATCHING_MS = 60 * 1000;
// Two missed messages and a bit.
const GONE_MS = 150 * 1000;
const CHECK_MS = 15 * 1000;

const watchersRef = (code: string) => collection(roomRef(code), 'watchers');

// The game only opens for a friend once this has been saved.
export const sayWatching = (code: string, uid: string, friendId: string, name: string): Promise<void> =>
  setDoc(doc(watchersRef(code), uid), { friendId, name, seenAt: serverTimestamp() });

export const sayStoppedWatching = (code: string, uid: string, friendId: string, name: string): Promise<void> =>
  setDoc(doc(watchersRef(code), uid), { friendId, name, seenAt: serverTimestamp(), left: true });

// Everyone who has watched this game, also those who are gone, because the chat still needs their names.
export const subscribeToWatchers = (code: string, onWatchers: (watchers: Watcher[]) => void): (() => void) => {
  const known = new Map<string, { name: string; seenAt: number; heardAt: number; left: boolean }>();
  const report = () => onWatchers([...known].map(([uid, { name, heardAt, left }]) =>
    ({ uid, name, isHere: !left && Date.now() - heardAt < GONE_MS })));

  const stop = listenToQuery(watchersRef(code), snap => {
    snap.docs.forEach(entry => {
      const { name, seenAt, left } = entry.data({ serverTimestamps: 'estimate' });
      const seen = (seenAt as Timestamp).toMillis();
      const previous = known.get(entry.id);
      // This computer's clock can be wrong, so only the first time comes from the server. After that, news means now.
      const heardAt = !previous ? Math.min(seen, Date.now()) : previous.seenAt === seen ? previous.heardAt : Date.now();
      known.set(entry.id, { name, seenAt: seen, heardAt, left: Boolean(left) });
    });
    report();
  }, error => {
    // The game plays on without it, for example while the database rules for it are not live yet.
    if ((error as { code?: string }).code === 'permission-denied') stop();
  });
  const timer = setInterval(() => { if (known.size > 0) report(); }, CHECK_MS);
  return () => { clearInterval(timer); stop(); };
};
