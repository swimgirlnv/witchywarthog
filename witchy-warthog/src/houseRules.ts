import type { GameState } from './contexts/GameStateContext';

export type HouseRuleId = 'wildNights' | 'cursedDungeon' | 'restlessMarket';

export interface HouseRule {
  id: HouseRuleId;
  name: string;
  description: string;
}

export const HOUSE_RULES: HouseRule[] = [
  { id: 'wildNights', name: 'Wild magic nights', description: 'Some rounds bring a full moon, when familiars cost half, or a meteor shower, when your gather card gives everything on it twice.' },
  { id: 'cursedDungeon', name: 'Cursed dungeon', description: 'Gold in the dungeon is worth double, but a single hit defeats you.' },
  { id: 'restlessMarket', name: 'Restless market', description: 'The wizards and spells on offer change after every round.' },
];

export const hasRule = (state: Pick<GameState, 'houseRules'>, id: HouseRuleId) => Boolean(state.houseRules?.includes(id));
