import type { GameState } from './contexts/GameStateContext';
import { REAGENTS, TRACK_MAX, type Reagent } from './cardLists/reagents';
import { SECRET_QUEST_VP } from './secretQuests';
import { mixed } from './wildMagic';

// Twists on the printed rules that a game can be played with. They are kept in gameState.houseRules, which a normal
// game doesn't have. Everything that a twist changes asks hasRule, so AI players follow it too.

export type HouseRuleId =
  | 'freeResearch' | 'openDungeon' | 'duelPrize' | 'familiarGifts' | 'storm' | 'richHarvest' | 'manyMedals' | 'shortGame'
  | 'wildNights' | 'cursedDungeon' | 'restlessMarket' | 'wildHat' | 'fireworks' | 'secretQuests' | 'quickGame';

export interface HouseRule {
  id: HouseRuleId;
  name: string;
  description: string;
}

export const DUEL_PRIZE_GOLD = 3;
export const FAMILIAR_GIFT_GOLD = 2;
export const SHORT_GAME_ROUNDS = 12;
export const MANY_MEDALS = 8;
export const FIREWORK_ROUNDS = 3;
export const QUICK_START_MANA = 20;

export const HOUSE_RULES: HouseRule[] = [
  { id: 'secretQuests', name: 'Secret Quests', description: `Everyone gets a hidden goal, worth ${SECRET_QUEST_VP} VP at the end.` },
  { id: 'wildNights', name: 'Wild Magic Nights', description: 'Under a full moon, familiars cost half. In a meteor shower, your gather card gives everything on it twice.' },
  { id: 'cursedDungeon', name: 'Cursed Dungeon', description: 'Gold in the dungeon is worth double, but a single hit defeats you.' },
  { id: 'restlessMarket', name: 'Restless Market', description: 'The wizards and spells on offer change after every round.' },
  { id: 'freeResearch', name: 'Open Library', description: 'Researching a spell costs no mana.' },
  { id: 'openDungeon', name: 'Open Dungeon', description: 'Anyone can enter the dungeon as their action, without a familiar.' },
  { id: 'duelPrize', name: 'Prize Duels', description: `Whoever wins a duel also gets ${DUEL_PRIZE_GOLD} gold.` },
  { id: 'familiarGifts', name: 'Midnight Presents', description: `Every familiar you summon brings you ${FAMILIAR_GIFT_GOLD} gold.` },
  { id: 'storm', name: 'Lightning Market', description: `Each round, lightning sends one reagent to ${TRACK_MAX} mana. The next round it crashes to 1.` },
  { id: 'richHarvest', name: 'Rich Harvest', description: 'Everyone starts with 1 of every reagent.' },
  { id: 'manyMedals', name: 'Medal Rush', description: `There are ${MANY_MEDALS} achievements to claim instead of 4.` },
  { id: 'shortGame', name: 'Borrowed Time', description: `The game ends after round ${SHORT_GAME_ROUNDS}, if no deck runs out first.` },
];

// Only for the last chapter of the story and for New Year, so the setup screens don't offer them.
const QUEST_RULES: HouseRule[] = [
  { id: 'wildHat', name: 'The Wild Hat', description: 'Every 2 rounds, the hat changes the rules.' },
  { id: 'fireworks', name: 'Midnight Fireworks', description: `In the last ${FIREWORK_ROUNDS} rounds, your gather card gives everything on it twice.` },
];

// The setup screens offer this one as the length of the game, not in the list of house rules.
export const QUICK_GAME: HouseRule = {
  id: 'quickGame', name: 'Quick Game', description: `About 10 minutes. Everyone starts with 1 of every reagent and ${QUICK_START_MANA} extra mana.`,
};
// A quick game already does what these do.
const PART_OF_QUICK: HouseRuleId[] = ['shortGame', 'richHarvest'];

export const isQuick = (rules: HouseRuleId[] = []) => rules.includes(QUICK_GAME.id);

export const withLength = (rules: HouseRuleId[], quick: boolean): HouseRuleId[] =>
  (quick
    ? [QUICK_GAME.id, ...rules.filter(id => id !== QUICK_GAME.id && !PART_OF_QUICK.includes(id))]
    : rules.filter(id => id !== QUICK_GAME.id));

// The house rules to choose from, next to the ones that were already chosen.
export const rulesOnOffer = (chosen: HouseRuleId[]) =>
  HOUSE_RULES.filter(({ id }) => !isQuick(chosen) || !PART_OF_QUICK.includes(id));

// Kept in the order of the list, so that the same choice is always saved the same way.
export const withRuleToggled = (rules: HouseRuleId[], id: HouseRuleId): HouseRuleId[] =>
  withLength(
    rulesOnOffer(rules).map(rule => rule.id).filter(other => (other === id ? !rules.includes(id) : rules.includes(other))),
    isQuick(rules),
  );

// How many rounds fit in about 10 minutes. A person takes some 25 seconds for a turn, or a little less at a full table,
// where there is time to plan ahead. An AI player takes 2 or 3.
export const quickRounds = (people: number, aiPlayers: number) =>
  (people > 1 ? Math.max(6, 16 - 3 * people) : 15 - aiPlayers);

export const houseRule = (id: HouseRuleId): HouseRule => [...HOUSE_RULES, ...QUEST_RULES, QUICK_GAME].find(rule => rule.id === id)!;

type RuledGame = Pick<GameState, 'houseRules' | 'turnNumber'>;

const HAT_ROUNDS = 2;
const HAT_RULES: HouseRuleId[] = ['freeResearch', 'duelPrize', 'openDungeon', 'storm', 'familiarGifts'];

// The rule that the hat has picked for a round.
export const hatRule = (round: number): HouseRuleId =>
  HAT_RULES[Math.floor((Math.max(1, round) - 1) / HAT_ROUNDS) % HAT_RULES.length];

export const hasRule = ({ houseRules, turnNumber }: RuledGame, id: HouseRuleId) =>
  Boolean(houseRules && (houseRules.includes(id) || (houseRules.includes('wildHat') && hatRule(turnNumber) === id)));

// The reagent that lightning strikes in a round. It is the same for every player, and never the same twice in a row.
export const struckReagent = (startedAt: number, round: number): Reagent => {
  const step = (seed: number) => 1 + (mixed(startedAt + seed) % (REAGENTS.length - 1));
  let index = mixed(startedAt) % REAGENTS.length;
  for (let passed = 1; passed < round; passed += 1) index = (index + step(passed)) % REAGENTS.length;
  return REAGENTS[index];
};

// Call when a round begins. Mutates the given state.
export const strikeMarket = (state: GameState) => {
  const { startedAt = 0, turnNumber } = state;
  if (turnNumber > 1 && hasRule({ ...state, turnNumber: turnNumber - 1 }, 'storm')) {
    state.resources[struckReagent(startedAt, turnNumber - 1)] = 1;
  }
  if (hasRule(state, 'storm')) state.resources[struckReagent(startedAt, turnNumber)] = TRACK_MAX;
};
