import { inviteGuests, type Character } from './ai/characters';
import type { AiDifficulty } from './ai/difficulty';
import { shuffleArray } from './cardLists/shuffle';
import { KINGDOMS } from './components/JoinGame/kingdoms';
import type { GameState } from './contexts/GameStateContext';
import { withSeed } from './random';

// The daily challenge: one solo game a day, with the same rivals, cards and luck for everyone who plays it.

const RIVALS = 2;
const LEVELS: AiDifficulty[] = ['medium', 'advanced', 'expert'];

export interface DailyChallenge {
  day: string;
  kingdom: string;
  rivals: Character[];
  difficulty: AiDifficulty;
}

// The date on the player's own clock, such as 2026-12-30. firestore.rules reads it too.
export const dayOf = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');

export const dayBefore = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  return dayOf(new Date(year, month - 1, date - 1));
};

export const dayName = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};

export const challengeOf = (day: string): DailyChallenge => withSeed(`challenge ${day}`, () => {
  const [{ name: kingdom }] = shuffleArray(KINGDOMS);
  return {
    day,
    kingdom,
    rivals: inviteGuests().filter(guest => guest.kingdom !== kingdom).slice(0, RIVALS),
    difficulty: shuffleArray(LEVELS)[0],
  };
});

// Runs a move of a daily challenge with luck that follows from the day and the state of the game.
// The same moves then always turn out the same, and reloading the page doesn't bring better luck.
export const withDailyLuck = <T,>(state: GameState, run: () => T): T => {
  if (!state.daily) return run();
  const { duel } = state;
  const moment = [
    state.daily.day, state.turnNumber, state.currentPlayerIndex, state.dungeonDeck.length,
    ...(duel ? [duel.bidderId, duel.highestBid, duel.passedIds.length] : []),
  ];
  return withSeed(moment.join(' '), run);
};

export interface DailyEntry {
  // Missing until the game is over. A game that was ended early has no score.
  finishedAt?: unknown;
  score?: number | null;
  rank?: number;
}

export interface Standing<Entry extends DailyEntry = DailyEntry> {
  uid: string;
  entry: Entry;
  // Null for players without a score.
  place: number | null;
}

// The best score first. Equal scores share a place. Whoever is still playing comes after, and then those who gave up.
export const standingsOf = <Entry extends DailyEntry>(entries: Record<string, Entry | null | undefined>): Standing<Entry>[] => {
  const played = Object.entries(entries).flatMap(([uid, entry]) => (entry ? [{ uid, entry }] : []));
  const worth = ({ score, finishedAt }: DailyEntry) => score ?? (finishedAt ? -2 : -1);
  return played
    .sort((a, b) => worth(b.entry) - worth(a.entry))
    .map(({ uid, entry }) => ({
      uid,
      entry,
      place: typeof entry.score === 'number' ? 1 + played.filter(other => (other.entry.score ?? -1) > entry.score!).length : null,
    }));
};
