// The seven reagents (rulebook page 3), in the order of the tracks on the game board.
export const REAGENTS = ['mandrake', 'eyeOfNewt', 'nightshade', 'sulphur', 'foxglove', 'toadstool', 'horn'] as const;
export type Reagent = typeof REAGENTS[number];
export type ReagentBundle = Record<Reagent, number>;

export const REAGENT_LABELS: Record<Reagent, string> = {
  mandrake: 'Mandrake',
  eyeOfNewt: 'Eye of Newt',
  nightshade: 'Nightshade',
  sulphur: 'Sulphur',
  foxglove: 'Foxglove',
  toadstool: 'Toadstool',
  horn: 'Horn',
};

export const reagentBundle = (amountOf: (reagent: Reagent) => number): ReagentBundle =>
  Object.fromEntries(REAGENTS.map(reagent => [reagent, amountOf(reagent)])) as ReagentBundle;

export const noReagents = () => reagentBundle(() => 0);

// The top of each value track on the game board (rulebook page 9).
export const TRACK_MAX = 12;
