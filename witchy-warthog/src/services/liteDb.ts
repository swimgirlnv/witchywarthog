import { getApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from 'firebase/firestore/lite';

// The small version of Firestore asks for a document in a request of its own,
// so it still gets an answer when the live connection has silently stopped.
const db = getFirestore(getApp());
if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') connectFirestoreEmulator(db, '127.0.0.1', 8080);

export const fetchDoc = async (path: string): Promise<Record<string, any> | null> => {
  const snap = await getDoc(doc(db, path));
  return snap.exists() ? snap.data() : null;
};
