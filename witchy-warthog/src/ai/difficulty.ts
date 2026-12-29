export const AI_DIFFICULTIES = ['beginner', 'medium', 'advanced', 'expert'] as const;

export type AiDifficulty = typeof AI_DIFFICULTIES[number];

export const AI_DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  beginner: 'Beginner',
  medium: 'Medium',
  advanced: 'Advanced',
  expert: 'Expert',
};

export const AI_DIFFICULTY_HINTS: Record<AiDifficulty, string> = {
  beginner: 'Picks moves at random',
  medium: 'Knows good moves but often slips up',
  advanced: 'Always takes the move that looks best right now',
  expert: 'Plans several turns ahead',
};

// Lizard Wizard seats 2 to 6 players, and one seat is the human's.
export const MIN_AI_PLAYERS = 1;
export const MAX_AI_PLAYERS = 5;
