export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

// By the month on the player's own clock, where January is 0.
export const seasonOf = (month: number): Season => (['winter', 'spring', 'summer', 'autumn'] as const)[Math.floor(((month + 1) % 12) / 3)];

export const SEASON = seasonOf(new Date().getMonth());
