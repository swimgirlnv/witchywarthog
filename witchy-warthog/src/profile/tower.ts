// The tower on a player's profile. It is worked out from Renown, so it is never saved.

// The Renown at which each floor is added.
const FLOORS = [0, 50, 100, 200, 300, 450, 700, 1000, 1500, 2000, 2500, 3000];

// Those at a rank's Renown (see RANKS in rewards.ts) arrive together with the rank.
const FEATURES = {
  flag: 100,
  leftTurret: 300,
  rightTurret: 700,
  dragonEgg: 700,
  crystals: 1000,
  dragon: 1500,
};

export type TowerFeature = keyof typeof FEATURES;

export interface TowerPlan {
  floors: number;
  has: Record<TowerFeature, boolean>;
}

export const towerFor = (renown: number): TowerPlan => {
  const has = Object.fromEntries(
    Object.entries(FEATURES).map(([feature, needed]) => [feature, renown >= needed]),
  ) as TowerPlan['has'];
  return {
    floors: FLOORS.filter(needed => needed <= renown).length,
    // The egg hatches into the dragon.
    has: { ...has, dragonEgg: has.dragonEgg && !has.dragon },
  };
};
