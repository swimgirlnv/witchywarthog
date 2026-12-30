import { arrayUnion, collection, doc, limit, orderBy, query, runTransaction, updateDoc, type Transaction } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { gamesCollection } from './gameRooms';
import { listenToDoc, listenToQuery } from './live';
import type { CurioShelf } from '../merchant';
import type { Drink } from '../potions';
import { companionOf, type CompanionId } from '../profile/familiars';
import { growFamiliar, growthOf } from '../profile/growth';
import { wonKeepsakes } from '../profile/keepsakes';
import type { Outfit, Slot } from '../profile/outfit';
import { earnedBadges, renownOf } from '../profile/rewards';
import { applyResult, emptyStats, gameIdFor, type GameResult, type PlayerStats } from '../profile/stats';

export const MAX_NAME_LENGTH = 24;
export const MAX_BIO_LENGTH = 160;

export interface ProfileEdits {
  displayName: string;
  avatar: string;
  title: string;
  bio: string;
  favoriteKingdom: string | null;
  // Ids from profile/flair.ts. Profiles saved before these existed do not have them.
  cardBack?: string;
  circle?: string;
  // An id from profile/familiars.ts, or empty for none.
  familiar?: string;
}

// Any signed-in player can read a profile, so it must never hold an email address.
export interface Profile extends ProfileEdits {
  friendCode: string;
  createdAt: number;
  updatedAt: number;
  // Ids from profile/secrets.ts. Missing until the first one is found.
  secrets?: string[];
  // Ids from potions.ts. Missing until the first one is brewed.
  potions?: string[];
  // The last potion they drank, for others to see. Missing until the first one.
  hex?: Drink;
  // What the familiar wears, see profile/outfit.ts. Missing until it was dressed up.
  outfit?: Outfit;
  // The merchant's gifts, from merchant.ts. Missing until the first one.
  curios?: CurioShelf;
}

export interface GameReward {
  badgeIds: string[];
  renown: number;
  // Ids from profile/keepsakes.ts. Missing when there are none.
  keepsakeIds?: string[];
  // The familiar that was along, and its level before and after. Missing without one, and on games saved before they could grow.
  familiar?: { id: CompanionId; from: number; to: number };
}

export interface SavedGame extends GameResult {
  finishedAt: number;
}

const profileRef = (uid: string) => doc(db, 'players', uid);
const statsRef = (uid: string) => doc(db, 'playerStats', uid);

// No 0, O, 1, I or L, because people read these codes out to each other.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const generateFriendCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(8)), value => CODE_ALPHABET[value % CODE_ALPHABET.length]).join('');

// If the same thing is saved twice at once, such as from two tabs, the rules refuse the slower save.
// Running it again finds what the first one saved.
const runOnceOnly = async <T>(save: (transaction: Transaction) => Promise<T>): Promise<T> => {
  try {
    return await runTransaction(db, save);
  } catch {
    return runTransaction(db, save);
  }
};

export const ensureProfile = async (uid: string): Promise<Profile> =>
  runOnceOnly(async transaction => {
    const snap = await transaction.get(profileRef(uid));
    if (snap.exists()) return snap.data() as Profile;

    const friendCode = generateFriendCode();
    const now = Date.now();
    const profile: Profile = {
      displayName: `Wizard ${friendCode.slice(0, 4)}`,
      avatar: 'warthog',
      title: '',
      bio: '',
      favoriteKingdom: null,
      friendCode,
      createdAt: now,
      updatedAt: now,
    };
    transaction.set(doc(db, 'friendCodes', friendCode), { uid });
    transaction.set(profileRef(uid), profile);
    return profile;
  });

export const subscribeToProfile = (uid: string, callback: (profile: Profile | null) => void, onError: () => void) =>
  listenToDoc(profileRef(uid), snap => callback(snap.exists() ? (snap.data() as Profile) : null), onError);

export const subscribeToStats = (uid: string, callback: (stats: PlayerStats) => void, onError: () => void) =>
  listenToDoc(statsRef(uid), snap => callback(snap.exists() ? (snap.data().stats as PlayerStats) : emptyStats()), onError);

export const saveProfile = (uid: string, edits: ProfileEdits) =>
  updateDoc(profileRef(uid), {
    ...edits,
    displayName: edits.displayName.trim(),
    bio: edits.bio.trim(),
    updatedAt: Date.now(),
  });

export const saveSecret = (uid: string, secretId: string) =>
  updateDoc(profileRef(uid), { secrets: arrayUnion(secretId), updatedAt: Date.now() });

export const savePotion = (uid: string, potionId: string) =>
  updateDoc(profileRef(uid), { potions: arrayUnion(potionId), updatedAt: Date.now() });

// An empty id takes it off.
export const saveOutfit = (uid: string, slot: Slot | 'coat', id: string) =>
  updateDoc(profileRef(uid), { [`outfit.${slot}`]: id, updatedAt: Date.now() });

// A later one from another device stays.
export const shareDrink = (uid: string, { id, at }: Drink) =>
  runTransaction(db, async transaction => {
    const snap = await transaction.get(profileRef(uid));
    if (!snap.exists() || (snap.data().hex?.at ?? 0) >= at) return;
    transaction.update(profileRef(uid), { hex: { id, at }, updatedAt: Date.now() });
  });

export const saveCurio = (uid: string, curioId: string, day: string) =>
  updateDoc(profileRef(uid), { [`curios.${curioId}`]: day, updatedAt: Date.now() });

export const subscribeToRecentGames = (uid: string, callback: (games: SavedGame[]) => void) =>
  listenToQuery(
    query(collection(db, 'players', uid, 'games'), orderBy('finishedAt', 'desc'), limit(10)),
    snap => callback(snap.docs.map(entry => entry.data() as SavedGame)),
  );

// The game record and the new totals are saved together, and only once per game.
export const recordGame = async (uid: string, result: GameResult): Promise<GameReward> => {
  const gameId = gameIdFor(result);
  const gameRef = doc(db, 'players', uid, 'games', gameId);
  return runOnceOnly(async transaction => {
    const gameSnap = await transaction.get(gameRef);
    if (gameSnap.exists()) return gameSnap.data().reward as GameReward;

    const statsSnap = await transaction.get(statsRef(uid));
    const before = statsSnap.exists() ? (statsSnap.data().stats as PlayerStats) : emptyStats();
    const profileSnap = await transaction.get(profileRef(uid));
    const familiarId = companionOf(profileSnap.data()?.familiar)?.id;
    const after = growFamiliar(before, applyResult(before, result), familiarId);
    const alreadyEarned = earnedBadges(before).map(badge => badge.id);
    const keepsakeIds = wonKeepsakes(after).filter(({ isWon }) => !isWon(before)).map(({ id }) => id);
    const reward: GameReward = {
      badgeIds: earnedBadges(after).map(badge => badge.id).filter(id => !alreadyEarned.includes(id)),
      renown: renownOf(after) - renownOf(before),
      // Firestore rejects undefined values.
      ...(keepsakeIds.length > 0 ? { keepsakeIds } : {}),
      ...(familiarId ? { familiar: { id: familiarId, from: growthOf(before, familiarId, familiarId).level, to: growthOf(after, familiarId).level } } : {}),
    };
    transaction.set(gameRef, {
      ...result,
      roomCollection: result.mode === 'online' ? gamesCollection : null,
      reward,
      finishedAt: Date.now(),
    });
    transaction.set(statsRef(uid), { stats: after, lastGameId: gameId, updatedAt: Date.now() });
    return reward;
  });
};
