import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { DailyEntry } from '../daily';
import { db } from '../firebaseConfig';
import { listenToDoc } from './live';

const entryRef = (day: string, uid: string) => doc(db, 'dailyScores', day, 'players', uid);

// Null when this player hasn't started that day's challenge.
export const subscribeToDailyEntry = (
  day: string, uid: string, callback: (entry: DailyEntry | null) => void, onError?: () => void,
) => listenToDoc(entryRef(day, uid), snap => callback(snap.exists() ? (snap.data() as DailyEntry) : null), onError);

// Returns false when this player has already finished that day's challenge.
export const enterDaily = (day: string, uid: string): Promise<boolean> =>
  runTransaction(db, async transaction => {
    const snap = await transaction.get(entryRef(day, uid));
    if (snap.exists()) return !snap.data().finishedAt;
    transaction.set(entryRef(day, uid), { startedAt: serverTimestamp() });
    return true;
  });

// Only the first result of the day counts. The score is null for a game that was ended early.
export const saveDailyResult = (day: string, uid: string, result: { score: number | null; rank: number }): Promise<void> =>
  runTransaction(db, async transaction => {
    const snap = await transaction.get(entryRef(day, uid));
    if (snap.data()?.finishedAt) return;
    transaction.update(entryRef(day, uid), { ...result, finishedAt: serverTimestamp() });
  });
