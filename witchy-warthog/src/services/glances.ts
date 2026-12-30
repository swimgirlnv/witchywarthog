import { doc, setDoc } from 'firebase/firestore';
import type { Glance } from '../follow';
import { roomRef } from './gameRooms';
import { listenToDoc } from './live';

// What the active player is looking at. It has a small document of its own, so that sharing it
// never sends the whole game again or gets in the way of a move that is being saved.
const glanceRef = (code: string, uid: string) => doc(roomRef(code), 'glances', uid);

export const sendGlance = (code: string, uid: string, turn: string, { action, cardId }: Glance): Promise<void> =>
  setDoc(glanceRef(code, uid), { turn, action, cardId });

export const listenToGlance = (
  code: string, uid: string, onGlance: (turn: string, glance: Glance) => void,
): (() => void) => {
  const stop = listenToDoc(glanceRef(code, uid), snap => {
    if (!snap.exists()) return;
    const { turn, action, cardId } = snap.data();
    onGlance(turn, { action, cardId });
  }, error => {
    // The game plays on without it, for example while the database rules for it are not live yet.
    if ((error as { code?: string }).code === 'permission-denied') stop();
  });
  return stop;
};
