import { doc, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { gamesCollection } from './gameRooms';
import { listenToDoc } from './live';

export type PlayerStatus = 'online' | 'lobby' | 'game' | 'offline';

export interface Whereabouts {
  status: PlayerStatus;
  // Of an online game, or of a solo game that friends can watch.
  gameCode?: string;
}

const statusRef = (uid: string) => doc(db, 'playerStatuses', uid);

export const sayStatus = (uid: string, { status, gameCode }: Whereabouts): Promise<void> =>
  setDoc(statusRef(uid), {
    status,
    seenAt: serverTimestamp(),
    ...(gameCode ? { gameCode, gameCollection: gamesCollection } : {}),
  });

// Null for a player who never had a status. Only friends can listen.
export const listenToStatus = (
  uid: string, onStatus: (said: (Whereabouts & { seenAt: number }) | null) => void, onError: () => void,
): (() => void) =>
  listenToDoc(statusRef(uid), snap => {
    if (!snap.exists()) {
      if (!snap.metadata.fromCache) onStatus(null);
      return;
    }
    const { status, seenAt, gameCode, gameCollection } = snap.data();
    onStatus({
      status,
      seenAt: (seenAt as Timestamp).toMillis(),
      // Test and live games stay apart.
      ...(gameCode && gameCollection === gamesCollection ? { gameCode } : {}),
    });
  }, onError);
