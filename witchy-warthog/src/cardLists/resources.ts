import type { ResourceCard } from '../contexts/GameStateContext';
import { REAGENTS, reagentBundle } from './reagents';

// The rulebook has 56 gathering cards (page 5) but doesn't list them, so these are made up. Each pattern is
// repeated once for each reagent, which makes all seven equally common to gather and to raise in value.
// Numbers are positions counted from that reagent.
const PATTERNS = [
  { gather: [0, 1, 2], increase: [0, 1] },
  { gather: [0, 1, 3], increase: [1, 4] },
  { gather: [0, 1, 4], increase: [4, 6] },
  { gather: [0, 1, 5], increase: [0, 5] },
  { gather: [0, 2, 4], increase: [2, 3] },
  { gather: [0, 1, 2], increase: [2, 5] },
  { gather: [0, 1, 3], increase: [0, 3] },
  { gather: [0, 2, 4], increase: [0, 6] },
];

export const resourceDeck: ResourceCard[] = PATTERNS.flatMap((pattern, patternIndex) =>
  REAGENTS.map((_, start) => {
    const bundle = (positions: number[]) => {
      const shown = positions.map(position => REAGENTS[(start + position) % REAGENTS.length]);
      return reagentBundle(reagent => shown.filter(name => name === reagent).length);
    };
    return {
      id: `gather${patternIndex * REAGENTS.length + start + 1}`,
      gather: bundle(pattern.gather),
      increase: bundle(pattern.increase),
    };
  }));
