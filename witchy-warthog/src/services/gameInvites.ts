import { db } from '../firebaseConfig';
import { collection, deleteDoc, doc, query, setDoc, where } from 'firebase/firestore';
import { friendshipId } from './friends';
import { gamesCollection } from './gameRooms';
import { listenToQuery } from './live';

export interface GameInvite {
  // Which set of games the code belongs to, so test and live games stay apart.
  collection: string;
  code: string;
  from: string;
  to: string;
  friendshipId: string;
  createdAt: number;
}

// Matches how long the cleanup job keeps a lobby that nobody is using.
const INVITE_TTL_MS = 12 * 60 * 60 * 1000;

const inviteRef = (code: string, to: string) => doc(db, 'gameInvites', `${code}_${to}`);

export const sendGameInvite = (code: string, from: string, to: string): Promise<void> => {
  const invite: GameInvite = {
    collection: gamesCollection,
    code,
    from,
    to,
    friendshipId: friendshipId(from, to),
    createdAt: Date.now(),
  };
  return setDoc(inviteRef(code, to), invite);
};

export const deleteGameInvite = (code: string, to: string): Promise<void> => deleteDoc(inviteRef(code, to));

export const subscribeToGameInvites = (
  uid: string,
  callback: (invites: GameInvite[]) => void,
  onError: (error: Error) => void,
): (() => void) =>
  listenToQuery(
    query(
      collection(db, 'gameInvites'),
      where('to', '==', uid),
      where('collection', '==', gamesCollection),
    ),
    snap => {
      const oldest = Date.now() - INVITE_TTL_MS;
      const invites = snap.docs.map(docSnap => docSnap.data() as GameInvite);
      invites
        .filter(invite => invite.createdAt < oldest)
        .forEach(invite => {
          // An expired invite stays hidden either way.
          deleteGameInvite(invite.code, uid).catch(() => {});
        });
      callback(invites
        .filter(invite => invite.createdAt >= oldest)
        .sort((a, b) => b.createdAt - a.createdAt));
    },
    onError,
  );
