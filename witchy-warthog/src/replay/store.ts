import type { AiDifficulty } from '../ai/difficulty';

// Replays stay in this browser. They are too big for the player's profile.

export interface SavedDecision {
  action: string;
  payload: Record<string, unknown>;
  // What the game said about it.
  message: string;
  // The game when it was made, packed.
  state: string;
}

export interface SavedTurn {
  // The game when the turn began, packed.
  start: string;
  // The choices of the player whose replay this is, in order. Also their bids during the turns of others.
  decisions: SavedDecision[];
}

export interface SavedReplay {
  id: string;
  viewerId: string;
  cards: string[];
  // By turnCount in progress.ts. Turns that were played while the page was closed are missing.
  turns: Record<number, SavedTurn>;
  end?: string;
}

// Kept apart from the turns, so that a list of games doesn't load them all.
export interface ReplayInfo {
  id: string;
  // The account that played it, so that others on this computer don't see it. Null when nobody was signed in.
  ownerUid: string | null;
  savedAt: number;
  isFinished: boolean;
  hardestAi: AiDifficulty | null;
}

const MOST_REPLAYS = 12;

let opening: Promise<IDBDatabase> | null = null;
const open = () => {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('witchyWarthog.replays', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('replays', { keyPath: 'id' });
      request.result.createObjectStore('infos', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
};

const answerOf = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

// Reads, changes and saves in one step, so that two tabs with the same game can't undo each other's turns.
export const changeReplay = async (info: ReplayInfo, viewerId: string, change: (replay: SavedReplay) => void): Promise<void> => {
  const transaction = (await open()).transaction(['replays', 'infos'], 'readwrite');
  const [replays, infos] = [transaction.objectStore('replays'), transaction.objectStore('infos')];
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
  replays.get(info.id).onsuccess = event => {
    const saved = (event.target as IDBRequest<SavedReplay | undefined>).result;
    const replay = saved ?? { id: info.id, viewerId, cards: [], turns: {} };
    change(replay);
    replays.put(replay);
    infos.put(info);
    if (saved) return;
    infos.getAll().onsuccess = all => {
      (all.target as IDBRequest<ReplayInfo[]>).result
        .sort((a, b) => b.savedAt - a.savedAt)
        .slice(MOST_REPLAYS)
        .forEach(({ id }) => { replays.delete(id); infos.delete(id); });
    };
  };
  return done;
};

export const loadReplay = async (id: string): Promise<{ replay: SavedReplay; info: ReplayInfo } | null> => {
  const transaction = (await open()).transaction(['replays', 'infos']);
  const [replay, info] = await Promise.all([
    answerOf<SavedReplay | undefined>(transaction.objectStore('replays').get(id)),
    answerOf<ReplayInfo | undefined>(transaction.objectStore('infos').get(id)),
  ]);
  return replay && info ? { replay, info } : null;
};

export const listReplays = async (): Promise<ReplayInfo[]> =>
  answerOf<ReplayInfo[]>((await open()).transaction('infos').objectStore('infos').getAll());
