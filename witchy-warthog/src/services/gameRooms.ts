import { db } from '../firebaseConfig';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  type Transaction,
  updateDoc,
  where,
} from 'firebase/firestore';

export interface RoomPlayer {
  uid: string;
  displayName: string;
  kingdomId: string | null;
  kingdomName: string | null;
}

export type RoomVisibility = 'public' | 'private';

export interface GameRoom {
  code: string;
  hostUid: string;
  status: 'lobby' | 'playing';
  // Rooms created before this field existed count as private.
  visibility?: RoomVisibility;
  createdAt: number;
  updatedAt?: number;
  startedAt?: number;
  players: RoomPlayer[];
  gameState: any | null;
}

const roomNamespace = import.meta.env.VITE_GAME_NAMESPACE || 'default';
export const gamesCollection = `games_${roomNamespace}`;
export const roomRef = (code: string) => doc(db, gamesCollection, code);

export const MAX_ROOM_PLAYERS = 4;
// An open lobby checks in this often while its host is on the page.
export const LOBBY_CHECK_IN_MS = 60 * 1000;
// A lobby that has not checked in for this long is treated as abandoned.
const LOBBY_STALE_MS = 5 * 60 * 1000;

const LOBBY_WRITE_ATTEMPTS = 5;

// When two players change a lobby at the same moment, the rules see the slower
// write as undoing the other player's change and refuse it. Firestore does not
// retry a refused write, so try again with the latest room.
const runLobbyTransaction = async <T>(update: (transaction: Transaction) => Promise<T>): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await runTransaction(db, update);
    } catch (error: any) {
      if (error?.code !== 'permission-denied' || attempt === LOBBY_WRITE_ATTEMPTS) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.random() * 100 * attempt));
    }
  }
};

const generateCode = (): string =>
  Math.random().toString(36).substring(2, 8).toUpperCase();

export const createRoom = async (
  hostUid: string,
  displayName: string,
  visibility: RoomVisibility = 'private',
): Promise<string> => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateCode();
    const created = await runTransaction(db, async transaction => {
      const ref = roomRef(code);
      const snap = await transaction.get(ref);
      if (snap.exists()) return false;

      const room: GameRoom = {
        code,
        hostUid,
        status: 'lobby',
        visibility,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        players: [{ uid: hostUid, displayName, kingdomId: null, kingdomName: null }],
        gameState: null,
      };
      transaction.set(ref, room);
      return true;
    });

    if (created) return code;
  }

  throw new Error('Could not create a unique room code.');
};

export const joinRoom = async (
  code: string,
  uid: string,
  displayName: string,
): Promise<{ ok: boolean; error?: string }> => {
  const join = runLobbyTransaction(async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) return { ok: false, error: 'Game not found. Check the code and try again.' };

    const room = snap.data() as GameRoom;
    // A player who opens the game's link again goes back to their game.
    if (room.status === 'playing' && room.players.some(player => player.uid === uid)) return { ok: true };
    if (room.status !== 'lobby') return { ok: false, error: 'This game has already started.' };
    if (room.players.length >= MAX_ROOM_PLAYERS && !room.players.some(player => player.uid === uid)) {
      return { ok: false, error: 'This game is full (max 4 players).' };
    }

    const alreadyIn = room.players.some(player => player.uid === uid);
    if (!alreadyIn) {
      const updatedPlayers: RoomPlayer[] = [
        ...room.players,
        { uid, displayName, kingdomId: null, kingdomName: null },
      ];
      transaction.update(ref, { players: updatedPlayers, updatedAt: Date.now() });
    }

    return { ok: true };
  });

  return join.catch(error => {
    // Once a game starts, only its players can read it.
    if (error?.code === 'permission-denied') {
      return { ok: false, error: 'This game has already started.' };
    }
    throw error;
  });
};

export const setRoomVisibility = (code: string, visibility: RoomVisibility): Promise<void> =>
  updateDoc(roomRef(code), { visibility, updatedAt: Date.now() });

export const checkInLobby = (code: string): Promise<void> =>
  updateDoc(roomRef(code), { updatedAt: Date.now() });

// Used when a player leaves, and when the host removes someone.
export const removeFromLobby = async (code: string, uid: string): Promise<void> => {
  await runLobbyTransaction(async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) return;

    const room = snap.data() as GameRoom;
    if (room.status !== 'lobby') throw new Error('This game has already started.');
    const players = room.players.filter(player => player.uid !== uid);
    if (players.length === room.players.length) return;
    transaction.update(ref, { players, updatedAt: Date.now() });
  });
};

export const closeRoom = (code: string): Promise<void> => deleteDoc(roomRef(code));

// Lobbies a player can join now, newest first.
export const joinablePublicRooms = (rooms: GameRoom[], uid: string, now: number): GameRoom[] =>
  rooms
    .filter(room =>
      now - (room.updatedAt ?? room.createdAt) < LOBBY_STALE_MS &&
      (room.players.length < MAX_ROOM_PLAYERS || room.players.some(player => player.uid === uid)))
    .sort((a, b) => b.createdAt - a.createdAt);

export const subscribeToPublicRooms = (
  callback: (rooms: GameRoom[]) => void,
  onError: (error: Error) => void,
): (() => void) =>
  onSnapshot(
    query(
      collection(db, gamesCollection),
      where('visibility', '==', 'public'),
      where('status', '==', 'lobby'),
      limit(200),
    ),
    snap => callback(snap.docs.map(docSnap => docSnap.data() as GameRoom)),
    onError,
  );

export const selectKingdom = async (
  code: string,
  uid: string,
  kingdomId: string,
  kingdomName: string,
): Promise<void> => {
  await runLobbyTransaction(async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) return;

    const room = snap.data() as GameRoom;
    if (room.status !== 'lobby') return;

    const takenByOther = room.players.some(player => player.uid !== uid && player.kingdomId === kingdomId);
    if (takenByOther) {
      throw new Error('That kingdom is already taken.');
    }

    const updatedPlayers = room.players.map(player =>
      player.uid === uid ? { ...player, kingdomId, kingdomName } : player,
    );
    transaction.update(ref, { players: updatedPlayers, updatedAt: Date.now() });
  });
};

export const startGame = async (code: string, starterUid: string, initialGameState: any): Promise<void> => {
  await runTransaction(db, async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) {
      throw new Error('Game room not found.');
    }

    const room = snap.data() as GameRoom;
    if (room.status !== 'lobby') {
      throw new Error('This game has already started.');
    }
    if (room.hostUid !== starterUid) {
      throw new Error('Only the host can start the game.');
    }
    if (room.players.length < 1) {
      throw new Error('You need at least one player.');
    }
    if (!room.players.every(player => player.kingdomId)) {
      throw new Error('All players must choose a kingdom before starting.');
    }

    transaction.update(ref, {
      status: 'playing',
      startedAt: Date.now(),
      updatedAt: Date.now(),
      gameState: initialGameState,
    });
  });
};

export const subscribeToRoom = (
  code: string,
  callback: (room: GameRoom) => void,
  onClosed?: () => void,
): (() => void) =>
  onSnapshot(roomRef(code), snap => {
    if (snap.exists()) callback(snap.data() as GameRoom);
    // A cached miss only means the room has not loaded yet.
    else if (!snap.metadata.fromCache) onClosed?.();
  });

export const getRoom = async (code: string): Promise<GameRoom | null> => {
  const snap = await getDoc(roomRef(code));
  return snap.exists() ? (snap.data() as GameRoom) : null;
};

export const updateRoomGameState = async <T>(
  code: string,
  updater: (room: GameRoom) => { room: GameRoom; result: T },
): Promise<T> => {
  return runTransaction(db, async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) {
      throw new Error('Game room not found.');
    }

    const room = snap.data() as GameRoom;
    const updated = updater(room);
    // The server's own clock, because firestore.rules uses movedAt to tell when a bidder has run out of time.
    transaction.update(ref, { ...updated.room, updatedAt: Date.now(), movedAt: serverTimestamp() });
    return updated.result;
  });
};
