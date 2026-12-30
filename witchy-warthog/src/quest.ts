import type { AiDifficulty } from './ai/difficulty';
import type { GameOptions, GameState } from './contexts/GameStateContext';
import type { HouseRuleId } from './houseRules';
import { calculateFinalScores } from './scoring';

// A solo game that is set up in advance, with its own rivals and twists: a chapter of the story or a holiday's challenge.
export interface Quest {
  // Saved in player stats, so it must never change.
  id: string;
  title: string;
  // Ids from ai/characters.ts, never two from the same kingdom.
  rivals: { id: string; difficulty: AiDifficulty }[];
  // Told by the warthog.
  before: string;
  after: string;
  rules: HouseRuleId[];
  // The last round, so that a game doesn't take all evening.
  rounds: number;
  // What the rivals start with on top of the usual.
  headStart?: { mana?: number; gold?: number };
  // Extra mana for the player.
  gift?: number;
}

export const questOptions = ({ rules, rounds, headStart, gift }: Quest): GameOptions => ({
  houseRules: rules, roundLimit: rounds, headStart, gift,
});

// Whether this player, and not an AI player, won a finished game. Sharing first place counts.
export const hasWon = (state: GameState, playerId: string | null) =>
  state.gameEnded && !state.endedEarly &&
  calculateFinalScores(state).some(({ player, rank }) => rank === 1 && player.id === playerId && !player.aiDifficulty);
