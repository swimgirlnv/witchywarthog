import { setDoc, updateDoc } from 'firebase/firestore';
import { useSyncExternalStore } from 'react';
import { SOLO_PLAYER_ID, useGameState, type GameState } from '../contexts/GameStateContext';
import { hideSecretQuests } from '../secretQuests';
import { changedParts, roomRef, type GameRoom } from './gameRooms';

// A game against AI players is saved in the player's browser. So that friends can watch it, the game has a room of its own too.
// The room stays empty until someone watches, and nothing in it ever comes back into the game.

export interface SharedSolo {
  code: string;
  uid: string;
  isWatched: boolean;
}

// firestore.rules reads the player and the day from the code. Each game has a room of its own, and so a chat of its own.
export const soloCode = (state: GameState, uid: string) =>
  `${state.daily ? `daily-${state.daily.day}` : 'solo'}-${uid}-${state.startedAt ?? 0}`;

// The day of the daily challenge that is played in a room, or null for any other game.
export const dailyDayOf = (code: string): string | null => /^daily-(\d{4}-\d{2}-\d{2})-/.exec(code)?.[1] ?? null;

// The game as the others see it, where the player goes by their account and quests are secret until the end. Firestore rejects undefined values, and JSON drops them.
export const asShared = (state: GameState, uid: string): GameState =>
  JSON.parse(JSON.stringify(state.gameEnded ? state : { ...state, players: hideSecretQuests(state.players) }).split(JSON.stringify(SOLO_PLAYER_ID)).join(JSON.stringify(uid)));

let shared: SharedSolo | null = null;
const listeners = new Set<() => void>();

export const getSharedSolo = () => shared;

export const setSharedSolo = (next: SharedSolo | null) => {
  shared = next;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const useSharedSolo = () => useSyncExternalStore(subscribe, getSharedSolo);

// The room that other people can look into, and who this person is in it. An online game, or a shared solo game.
export const useTable = (): { code: string | null; uid: string | null; isWatched: boolean } => {
  const { activeRoomCode, viewerPlayerId, watcherUid } = useGameState();
  const solo = useSharedSolo();
  if (activeRoomCode) return { code: activeRoomCode, uid: viewerPlayerId ?? watcherUid, isWatched: true };
  return solo ?? { code: null, uid: null, isWatched: false };
};

export const openSoloRoom = (code: string, uid: string, displayName: string): Promise<void> => {
  const room: GameRoom = {
    code,
    hostUid: uid,
    status: 'solo',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: [{ uid, displayName, kingdomId: null, kingdomName: null }],
    gameState: null,
  };
  return setDoc(roomRef(code), room);
};

// Sends only what is new since the state that was sent before.
export const showSoloGame = (code: string, before: GameState | null, after: GameState): Promise<void> => {
  const now = Date.now();
  const isWhole = !before || Object.keys(before).some(key => !(key in after));
  const changes = isWhole ? { gameState: after } : changedParts(before, after);
  return updateDoc(roomRef(code), { ...changes, moveNumber: now, updatedAt: now });
};

export const hideSoloGame = (code: string): Promise<void> =>
  updateDoc(roomRef(code), { gameState: null, updatedAt: Date.now() });
