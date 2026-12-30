import { useEffect, useState } from 'react';
import type { useGameState } from '../../contexts/GameStateContext';
import { characterById } from '../../ai/characters';
import { chapterOptions, type Chapter } from '../../campaign';
import { useAuthUser } from '../../profile/hooks';
import { subscribeToStats } from '../../services/profiles';

const WON_KEY = 'witchyWarthog.storyWon';

// Chapters won in this browser by someone who wasn't signed in. Everyone else's are in their stats.
const wonHere = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(WON_KEY) ?? '[]');
  } catch {
    return [];
  }
};

export const rememberWon = (chapter: Chapter) =>
  localStorage.setItem(WON_KEY, JSON.stringify([...new Set([...wonHere(), chapter.id])]));

// The ids of the chapters this player has won. Null until they have loaded.
export const useWonChapters = (): { won: string[] | null; failed: boolean } => {
  const user = useAuthUser();
  const uid = user?.uid;
  const [saved, setSaved] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setSaved(null);
    setFailed(false);
    if (!uid) return;
    return subscribeToStats(uid, stats => { setSaved(Object.keys(stats.campaign ?? {})); setFailed(false); }, () => setFailed(true));
  }, [uid]);
  if (user === null || failed) return { won: wonHere(), failed };
  return { won: saved && [...new Set([...saved, ...wonHere()])], failed };
};

export const startChapter = (
  startSoloGame: ReturnType<typeof useGameState>['startSoloGame'], chapter: Chapter, kingdom: string, displayName?: string,
) => startSoloGame(
  kingdom,
  chapter.rivals.map(({ id, difficulty }) => ({ name: characterById(id).name, difficulty })),
  displayName,
  chapterOptions(chapter),
);
