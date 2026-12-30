import { doc, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { roomRef } from './gameRooms';
import { listenToDoc } from './live';

// How long a player can be silent before others may move for them. firestore.rules has the same number.
export const AWAY_SECONDS = 90;
// Browsers slow timers in hidden windows down to once a minute, which still fits.
export const SAY_HERE_MS = 30 * 1000;

const presenceRef = (code: string, uid: string) => doc(roomRef(code), 'presence', uid);

export const sayHere = (code: string, uid: string): Promise<void> =>
  setDoc(presenceRef(code, uid), { seenAt: serverTimestamp() });

// Gives up the seat at once, instead of after AWAY_SECONDS. Saying you are here again takes it back.
export const sayLeft = (code: string, uid: string): Promise<void> =>
  setDoc(presenceRef(code, uid), { seenAt: serverTimestamp(), left: true });

// Calls back with when the player was last there, by this computer's clock, and whether they left on purpose.
// Null when they never were there.
export const listenToPresence = (code: string, uid: string, onSeen: (at: number | null, hasLeft: boolean) => void): (() => void) => {
  let previous: number | null = null;
  return listenToDoc(presenceRef(code, uid), snap => {
    // A miss that didn't come from the server only means that nothing has loaded yet.
    if (!snap.exists()) {
      if (!snap.metadata.fromCache) onSeen(null, false);
      return;
    }
    const seenAt = (snap.data().seenAt as Timestamp).toMillis();
    if (seenAt === previous) return;
    // This computer's clock can be wrong, so only the first time comes from the server. After that, news means now.
    onSeen(previous === null ? Math.min(seenAt, Date.now()) : Date.now(), Boolean(snap.data().left));
    previous = seenAt;
  });
};
