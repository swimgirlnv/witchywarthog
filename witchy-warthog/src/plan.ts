import type { GameState, ResourceOptions } from './contexts/GameStateContext';
import { callName } from './names';
import { applyPlayerAction } from './contexts/GameStateContext';
import type { ActionType } from './components/PlayerActions/actions';
import { REAGENTS, REAGENT_LABELS } from './cardLists/reagents';
import { emptyDeck } from './progress';
import { canCastSpell } from './rules';
import type { FamiliarPowerId } from './spellEffects';

// A move that a player lines up while they wait. It stays on their own screen until they play it.
export interface Plan {
  action: ActionType;
  payload: Record<string, any>;
  // Goes after the result once it is played.
  note: string;
  // The card on offer that it needs.
  card?: { id: string; name: string };
  // The mana that a conversion would have brought when it was planned.
  mana?: number;
}

const POWER_NAMES: Record<FamiliarPowerId, string> = {
  scoreSchool: 'score its school',
  gatherResourcesAndCastSpells: 'gather and cast',
  newResearch: 'find new spells',
  enterDungeon: 'enter the dungeon',
};

const CARD_IDS: Partial<Record<ActionType, string>> = {
  recruitWizard: 'wizardId', researchSpell: 'spellId', createTower: 'towerId', summonFamiliar: 'familiarId',
};

const offerFor = (state: GameState, action: ActionType): { id: string; name: string }[] => ({
  recruitWizard: state.wizardsOnOffer,
  researchSpell: state.spellsOnOffer,
  createTower: state.towersOnOffer,
  summonFamiliar: state.familiarsOnOffer,
  gatherResources: [],
  convertResourcesToMana: [],
}[action]);

// The game as it would be if this player's turn began now.
const onTheirTurn = (state: GameState, playerId: string): GameState => ({
  ...state,
  currentPlayerIndex: state.players.findIndex(({ id }) => id === playerId),
  hasActed: false, bonusActions: 0, duel: null, lastDuel: null, prompts: [], pendingResearch: null,
});

const tryPlan = (state: GameState, playerId: string, { action, payload }: Pick<Plan, 'action' | 'payload'>) => {
  const { nextState, result } = applyPlayerAction(onTheirTurn(state, playerId), playerId, action, payload);
  const manaOf = (game: GameState) => game.players.find(({ id }) => id === playerId)!.resources.mana;
  return { result, mana: manaOf(nextState) - manaOf(state) };
};

export const makePlan = (state: GameState, playerId: string, action: ActionType, payload: Plan['payload'], note = ''): Plan => {
  const cardId = CARD_IDS[action] && payload[CARD_IDS[action]!];
  const card = offerFor(state, action).find(({ id }) => id === cardId);
  return {
    action, payload, note,
    ...(card ? { card: { id: card.id, name: card.name } } : {}),
    ...(action === 'convertResourcesToMana' ? { mana: tryPlan(state, playerId, { action, payload }).mana } : {}),
  };
};

const listed = (bundle: ResourceOptions) =>
  REAGENTS.filter(reagent => bundle[reagent] > 0).map(reagent => `${bundle[reagent]} ${REAGENT_LABELS[reagent]}`).join(', ');

const describe = ({ action, payload, card }: Plan, mana: number): string => {
  switch (action) {
    case 'gatherResources': return `Gather ${listed(payload.take)}`;
    case 'convertResourcesToMana': {
      if (payload.mix) return `Convert ${listed(payload.mix)} into ${mana} mana`;
      const sales = [payload, ...(payload.second ? [payload.second] : [])] as { resource: keyof typeof REAGENT_LABELS; quantity: number }[];
      return `Convert ${sales.map(({ resource, quantity }) => `${quantity} ${REAGENT_LABELS[resource]}`).join(' and ')} into ${mana} mana`;
    }
    case 'recruitWizard': return `Start a duel for ${card?.name} with ${payload.bidAmount} mana`;
    case 'researchSpell': return `Research ${card?.name}${payload.castNow ? ' and cast it' : ''}`;
    case 'createTower': return `Build ${card?.name} with ${payload.paymentMethod}`;
    case 'summonFamiliar': return `Summon ${card?.name} and ${POWER_NAMES[payload.action as FamiliarPowerId]}`;
    default: return '';
  }
};

export interface PlanCheck {
  text: string;
  // Why it can't be played as the game stands now.
  problem?: string;
  // Still possible, but not what it was when it was planned.
  change?: string;
}

// Looks at a plan again after every move, because the others may have taken the card or changed the values.
export const checkPlan = (state: GameState, playerId: string, plan: Plan): PlanCheck => {
  const { result, mana } = tryPlan(state, playerId, plan);
  const text = describe(plan, result.ok ? mana : plan.mana ?? 0);
  const { card, action, payload } = plan;
  if (card && !offerFor(state, action).some(({ id }) => id === card.id)) {
    const taker = state.players.find(player =>
      [...player.wizards, ...player.spells, ...player.towers, ...player.familiars].some(({ id }) => id === card.id));
    return { text, problem: taker ? `${callName(taker)} took ${card.name}.` : `${card.name} is no longer on offer.` };
  }
  if (!result.ok) return { text, problem: result.message };
  if (plan.mana !== undefined && mana !== plan.mana) return { text, change: `The values have changed. It was ${plan.mana} mana when you planned it.` };
  if (action === 'researchSpell' && payload.castNow) {
    const player = state.players.find(({ id }) => id === playerId)!;
    const spell = state.spellsOnOffer.find(({ id }) => id === card?.id);
    if (spell && !canCastSpell(player, spell)) return { text, change: 'You no longer have the reagents to cast it right away.' };
  }
  return { text };
};

// Everyone gets the same number of turns, so once a deck is empty, those who already played this round are done.
export const hasTurnsLeft = (state: GameState, playerId: string) =>
  !state.gameEnded && (!emptyDeck(state) || state.players.findIndex(({ id }) => id === playerId) > state.currentPlayerIndex);
