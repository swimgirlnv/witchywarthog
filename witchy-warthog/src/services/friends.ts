import { collection, deleteDoc, doc, getDoc, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { listenToQuery } from './live';

export interface Friendship {
  // Both uids, sorted.
  members: [string, string];
  requestedBy: string;
  status: 'pending' | 'accepted';
  createdAt: number;
}

export const friendshipId = (a: string, b: string) => [a, b].sort().join('_');

const friendshipRef = (a: string, b: string) => doc(db, 'friendships', friendshipId(a, b));

export const otherMember = (friendship: Friendship, uid: string) =>
  friendship.members[0] === uid ? friendship.members[1] : friendship.members[0];

export const subscribeToFriendships = (
  uid: string,
  callback: (friendships: Friendship[]) => void,
  onError: () => void,
) =>
  listenToQuery(
    query(collection(db, 'friendships'), where('members', 'array-contains', uid)),
    snap => callback(snap.docs.map(entry => entry.data() as Friendship)),
    onError,
  );

export const sendFriendRequest = (uid: string, otherUid: string) =>
  setDoc(friendshipRef(uid, otherUid), {
    members: [uid, otherUid].sort(),
    requestedBy: uid,
    status: 'pending',
    createdAt: Date.now(),
  });

export const acceptFriendRequest = (uid: string, otherUid: string) =>
  updateDoc(friendshipRef(uid, otherUid), { status: 'accepted' });

// Declines a request, takes one back, or ends a friendship.
export const removeFriendship = (uid: string, otherUid: string) => deleteDoc(friendshipRef(uid, otherUid));

export const findUidByFriendCode = async (code: string): Promise<string | null> => {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return null;
  const snap = await getDoc(doc(db, 'friendCodes', cleaned));
  return snap.exists() ? (snap.data().uid as string) : null;
};
