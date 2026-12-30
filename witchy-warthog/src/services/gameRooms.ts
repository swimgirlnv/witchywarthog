import { db } from '../firebaseConfig';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  type Timestamp,
  type Transaction,
  type UpdateData,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { GameState } from '../contexts/GameStateContext';
import type { HouseRuleId } from '../houseRules';
import type { QueenMood } from '../team';
import { onWake, reconnect } from './connection';
import { listenToConnection, listenToDoc, listenToQuery } from './live';

export { onWake };

// Firestore's limit for one batch.
const MOST_WRITES = 500;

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
  // 'solo' is a game against AI players that friends can watch, see soloShare.ts.
  status: 'lobby' | 'playing' | 'solo';
  // Rooms created before this field existed count as private.
  visibility?: RoomVisibility;
  // Chosen by the host in the lobby.
  houseRules?: HouseRuleId[];
  // Played without the harmful spells. The host decides.
  friendly?: boolean;
  // Set when the players take on Queen Glitterhoof together. The host decides.
  queen?: QueenMood | null;
  createdAt: number;
  updatedAt?: number;
  startedAt?: number;
  players: RoomPlayer[];
  gameState: any | null;
  // Set by every move. Games started before these existed do not have them.
  moveNumber?: number;
  lastMoveId?: string;
  // Something one player wants to do that takes everyone who is there.
  proposal?: Proposal | null;
  // Set while the game is paused.
  paused?: { by: string; at: Timestamp } | null;
}

export interface Proposal {
  kind: 'pause' | 'end';
  by: string;
  agreed: string[];
  at: Timestamp;
}

const roomNamespace = import.meta.env.VITE_GAME_NAMESPACE || 'default';
export const gamesCollection = `games_${roomNamespace}`;
export const roomRef = (code: string) => doc(db, gamesCollection, code);

export const MAX_ROOM_PLAYERS = 4;
// An open lobby checks in this often while its host is on the page.
export const LOBBY_CHECK_IN_MS = 60 * 1000;
// A lobby that has not checked in for this long is treated as abandoned.
const LOBBY_STALE_MS = 5 * 60 * 1000;

const ROOM_CHECK_MS = 20 * 1000;
// How long the live connection gets to deliver what the server already has.
const CONNECTION_GRACE_MS = 2 * 1000;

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

export const setHouseRules = (code: string, houseRules: HouseRuleId[]): Promise<void> =>
  updateDoc(roomRef(code), { houseRules, updatedAt: Date.now() });

export const setRoomFriendly = (code: string, friendly: boolean): Promise<void> =>
  updateDoc(roomRef(code), { friendly, updatedAt: Date.now() });

export const setRoomQueen = (code: string, queen: QueenMood | null): Promise<void> =>
  updateDoc(roomRef(code), { queen, updatedAt: Date.now() });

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

// Deleting a room leaves its chat behind, so that goes first.
const clearChat = async (code: string): Promise<void> => {
  const { docs } = await getDocs(collection(roomRef(code), 'messages'));
  for (let start = 0; start < docs.length; start += MOST_WRITES) {
    const batch = writeBatch(db);
    docs.slice(start, start + MOST_WRITES).forEach(message => batch.delete(message.ref));
    await batch.commit();
  }
};

export const closeRoom = async (code: string): Promise<void> => {
  // The room must close even if the chat can't be cleared.
  await clearChat(code).catch(error => console.error('Could not clear the chat:', error));
  await deleteDoc(roomRef(code));
};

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
  listenToQuery(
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
      // Lets the others play on if the first player never shows up.
      movedAt: serverTimestamp(),
    });
  });
};

// Every save of a game changes this, so two copies with the same version are the same.
export const roomVersion = (room: Pick<GameRoom, 'lastMoveId' | 'updatedAt'>) =>
  `${room.lastMoveId ?? ''}|${room.updatedAt ?? 0}`;

// Pausing and voting are not moves, so they don't change the version of the game.
const listenerVersionOf = (room: GameRoom) =>
  JSON.stringify([roomVersion(room), room.proposal?.kind, room.proposal?.by, room.proposal?.agreed, room.paused?.by]);

interface RoomListener {
  // fromServer is false for a copy saved in this browser, which can be out of date.
  onRoom: (room: GameRoom, fromServer: boolean) => void;
  // The room was deleted, or this player can't open it.
  onClosed?: () => void;
  onConnection?: (connected: boolean) => void;
}

// Follows a room live. As a safety net it also asks the server directly, right after the page wakes up
// and every so often, so that a connection that has silently stopped can't leave a player behind.
export const subscribeToRoom = (code: string, { onRoom, onClosed, onConnection }: RoomListener): (() => void) => {
  let stopped = false;
  let lastVersion: string | null = null;
  let listenerVersion: string | null = null;
  let checkStartedAt = 0;

  const take = (room: GameRoom, fromServer: boolean) => {
    lastVersion = listenerVersionOf(room);
    onRoom(room, fromServer);
  };

  const stopRoom = listenToDoc(roomRef(code), snap => {
    if (snap.exists()) {
      const room = snap.data() as GameRoom;
      listenerVersion = listenerVersionOf(room);
      take(room, !snap.metadata.fromCache);
    } else if (!snap.metadata.fromCache) {
      // A cached miss only means the room has not loaded yet.
      onClosed?.();
    }
  }, error => {
    if ((error as { code?: string }).code === 'permission-denied') onClosed?.();
  });

  const stopConnection = onConnection && listenToConnection(roomRef(code), onConnection);

  const check = async () => {
    if (document.visibilityState === 'hidden') return;
    const startedAt = Date.now();
    checkStartedAt = startedAt;
    const versionBefore = lastVersion;
    try {
      const { fetchDoc } = await import('./liteDb');
      const room = await fetchDoc(`${gamesCollection}/${code}`) as GameRoom | null;
      // Anything that came in meanwhile, or a later check, is newer than this answer.
      if (stopped || !room || checkStartedAt !== startedAt || lastVersion !== versionBefore || listenerVersionOf(room) === versionBefore) return;
      take(room, true);
      const version = listenerVersionOf(room);
      const versionHeard = listenerVersion;
      setTimeout(() => {
        if (!stopped && listenerVersion === versionHeard && listenerVersion !== version) reconnect();
      }, CONNECTION_GRACE_MS);
    } catch {
      // The next check tries again.
    }
  };
  const timer = setInterval(check, ROOM_CHECK_MS);
  const stopWaking = onWake(check);

  return () => {
    stopped = true;
    clearInterval(timer);
    stopWaking();
    stopRoom();
    stopConnection?.();
  };
};

export interface Move {
  id: string;
  at: number;
  // The version of the room that nextState was worked out from. Null when it has to be worked out again.
  basedOn: string | null;
  nextState?: GameState;
  // Makes the move on a saved game. Null when the move is no longer possible.
  apply: (saved: GameState) => GameState | null;
}

export class MoveRefused extends Error {}

// Not a refusal: the move is kept and goes through once the game goes on.
class GameIsPaused extends Error {}

// A game is over 100 KB, mostly decks. Sending only what changed makes a move much quicker to save.
export const changedParts = (before: GameState, after: GameState) => Object.fromEntries(
  Object.entries(after)
    .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof GameState]))
    .map(([key, value]) => [`gameState.${key}`, value]),
);

// Saves a move and returns the room with it. Saving the same move twice is harmless, so it can be retried
// when the connection drops before the answer arrives.
export const saveMove = (code: string, move: Move): Promise<GameRoom> =>
  runTransaction(db, async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new MoveRefused('Game room not found.');

    const room = snap.data() as GameRoom;
    if (room.lastMoveId === move.id) return room;
    if (room.gameState?.endedEarly) throw new MoveRefused('The game was ended.');
    if (room.paused) throw new GameIsPaused('The game is paused.');

    const gameState = move.nextState && move.basedOn === roomVersion(room) ? move.nextState : move.apply(room.gameState);
    if (!gameState) throw new MoveRefused('The game has moved on.');

    const saved = {
      gameState, lastMoveId: move.id, moveNumber: (room.moveNumber ?? 0) + 1, updatedAt: move.at,
    };
    transaction.update(ref, {
      ...changedParts(room.gameState, gameState),
      lastMoveId: saved.lastMoveId,
      moveNumber: saved.moveNumber,
      updatedAt: saved.updatedAt,
      // The server's own clock, because firestore.rules uses movedAt to tell when a bidder has run out of time.
      movedAt: serverTimestamp(),
    });
    return { ...room, ...saved };
  });

// Changes something about a started game other than its moves. Does nothing if update returns null.
const updateTable = (code: string, update: (room: GameRoom) => UpdateData<GameRoom> | null): Promise<void> =>
  runLobbyTransaction(async transaction => {
    const ref = roomRef(code);
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new Error('Game room not found.');
    const room = snap.data() as GameRoom;
    const changes = room.gameState?.gameEnded ? null : update(room);
    if (changes) transaction.update(ref, changes);
  });

// If someone else was a moment quicker with the same idea, this agrees with them.
export const propose = (code: string, uid: string, kind: Proposal['kind']): Promise<void> =>
  updateTable(code, room => {
    if (kind === 'pause' && room.paused) return null;
    if (room.proposal?.kind === kind) return agreeing(room.proposal, uid);
    if (room.proposal) throw new Error('Answer the question that is already open first.');
    return { proposal: { kind, by: uid, agreed: [uid], at: serverTimestamp() } };
  });

const agreeing = (proposal: Proposal, uid: string) =>
  (proposal.agreed.includes(uid) ? null : { 'proposal.agreed': [...proposal.agreed, uid] });

const isSame = (room: GameRoom, proposal: Proposal) =>
  room.proposal?.kind === proposal.kind && room.proposal.by === proposal.by && room.proposal.at.isEqual(proposal.at);

export const agree = (code: string, uid: string, proposal: Proposal): Promise<void> =>
  updateTable(code, room => (isSame(room, proposal) ? agreeing(room.proposal!, uid) : null));

// Used both to decline and to take a proposal back.
export const dropProposal = (code: string, proposal: Proposal): Promise<void> =>
  updateTable(code, room => (isSame(room, proposal) ? { proposal: null } : null));

// Pauses or ends the game. The server refuses this until everyone who is there has agreed.
export const carryOut = (code: string, proposal: Proposal): Promise<void> =>
  updateTable(code, room => {
    if (!isSame(room, proposal)) return null;
    if (proposal.kind === 'pause') return { proposal: null, paused: { by: proposal.by, at: serverTimestamp() } };
    return {
      proposal: null,
      paused: null,
      'gameState.gameEnded': true,
      'gameState.endedEarly': true,
      lastMoveId: crypto.randomUUID(),
      moveNumber: (room.moveNumber ?? 0) + 1,
      updatedAt: Date.now(),
    };
  });

export const resumeRoom = (code: string): Promise<void> =>
  // A new movedAt gives the player to move, or to bid, their whole time again.
  updateTable(code, room => (room.paused ? { paused: null, movedAt: serverTimestamp() } : null));
