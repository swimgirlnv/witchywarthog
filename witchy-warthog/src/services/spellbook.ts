import { collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { playedCards, wonQuests, type Spellbook } from '../profile/spellbook';
import { listenToDoc } from './live';

const PAST_GAMES = 30;

const bookRef = (uid: string) => doc(db, 'spellbooks', uid);

// Null when this player has no book yet.
export const subscribeToSpellbook = (uid: string, callback: (book: Spellbook | null) => void, onError?: () => void) =>
  listenToDoc(bookRef(uid), snap => callback(snap.exists() ? (snap.data().cards as Spellbook) : null), onError);

// Each card keeps the time it was first played, so the server refuses to change one that is already there.
export const addToSpellbook = (uid: string, ids: string[]) => {
  const now = Date.now();
  return setDoc(bookRef(uid), { cards: Object.fromEntries(ids.map(id => [id, now])) }, { merge: true });
};

// Online games that ended before the book existed are still in their rooms. Solo games were never kept.
const cardsFromPastGames = async (uid: string): Promise<Spellbook> => {
  const games = await getDocs(query(collection(db, 'players', uid, 'games'), orderBy('finishedAt', 'desc'), limit(PAST_GAMES)));
  const books = await Promise.all(games.docs.map(async (entry): Promise<Spellbook> => {
    try {
      const { mode, roomCollection, roomCode, startedAt, finishedAt } = entry.data();
      if (mode !== 'online') return {};
      const gameState = (await getDoc(doc(db, roomCollection, roomCode))).data()?.gameState;
      const player = gameState?.players.find((other: { id: string }) => other.id === uid);
      if (!player || (gameState.startedAt ?? 0) !== startedAt) return {};
      return Object.fromEntries([...playedCards(player), ...wonQuests(gameState, player)].map(id => [id, finishedAt]));
    } catch {
      // One game that can't be read must not cost the player the others.
      return {};
    }
  }));
  // Newest first, so that the earliest game a card was in has the last word.
  return Object.assign({}, ...books);
};

export const startSpellbook = async (uid: string) => {
  const cards = await cardsFromPastGames(uid);
  await runTransaction(db, async transaction => {
    if (!(await transaction.get(bookRef(uid))).exists()) transaction.set(bookRef(uid), { cards });
  });
};
