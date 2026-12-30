import type { GameState } from './contexts/GameStateContext';

// Now and then the night goes wild for a round. It only changes how the board looks, never the rules.

export type WildMagic = 'full-moon' | 'meteors';

// One wild round in every five, and never the last of them, so that there is a quiet round before the next.
const CYCLE = 5;
const CHANCES = CYCLE - 1;

// A number that looks random but is the same on every player's screen.
export const mixed = (seed: number) => {
  let hash = seed | 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
};

// Follows from the game itself, so that everyone at the table sees the same without saving anything.
export const wildMagic = ({ startedAt = 0, turnNumber, gameEnded }: GameState): WildMagic | null => {
  // The first round is always quiet.
  const round = turnNumber - 2;
  if (gameEnded || round < 0) return null;
  const cycle = Math.floor(round / CYCLE);
  const seed = mixed(startedAt);
  if (round % CYCLE !== mixed(seed + cycle) % CHANCES) return null;
  // The two take turns, so that a game of a usual length shows both.
  return (seed + cycle) % 2 === 0 ? 'full-moon' : 'meteors';
};
