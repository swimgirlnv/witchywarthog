import type { GameState } from './contexts/GameStateContext';
import { FIREWORK_ROUNDS } from './houseRules';

// Now and then the night goes wild for a round. That only changes how the board looks, unless the players chose
// a house rule that gives these nights their power, see wildNight in rules.ts.

export type WildMagic = 'full-moon' | 'meteors' | 'fireworks';

// One wild round in every five, and never the last of them, so that there is a quiet round before the next.
const CYCLE = 5;
// One in three when they change the rules.
const HOUSE_CYCLE = 3;

// A number that looks random but is the same on every player's screen.
export const mixed = (seed: number) => {
  let hash = seed | 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
};

// Follows from the game itself, so that everyone at the table sees the same without saving anything.
export const wildMagic = (state: GameState): WildMagic | null => {
  const { startedAt = 0, turnNumber, gameEnded } = state;
  // The first round is always quiet.
  const round = turnNumber - 2;
  if (gameEnded || round < 0) return null;
  // New Year's Eve has a show of its own, at the very end.
  if (state.houseRules?.includes('fireworks')) return (state.roundLimit ?? 0) - turnNumber < FIREWORK_ROUNDS ? 'fireworks' : null;
  const length = state.houseRules?.includes('wildNights') ? HOUSE_CYCLE : CYCLE;
  const cycle = Math.floor(round / length);
  const seed = mixed(startedAt);
  if (round % length !== mixed(seed + cycle) % (length - 1)) return null;
  // The two take turns, so that a game of a usual length shows both.
  return (seed + cycle) % 2 === 0 ? 'full-moon' : 'meteors';
};
