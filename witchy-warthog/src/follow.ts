import type { DungeonCard, GameState } from './contexts/GameStateContext';
import type { ActionType } from './components/PlayerActions/actions';
import type { ChoiceCard } from './spellEffects';
import { isInDungeon } from './spellEffects';
import { turnRecap } from './progress';
import { bountyOf, dungeonGold, hitsToDefeat } from './rules';

// What the others can see of a player's turn while it is still going on.
// The rulebook (page 15) keeps mana and gold secret, so nothing here gives away an amount, a bid or a gather card.

// The window that the active player has open, and the card on offer that they picked in it.
export interface Glance {
  action: ActionType | 'keepSpell' | '';
  cardId: string;
}

export const NO_GLANCE: Glance = { action: '', cardId: '' };

// Tells an old glance from one that belongs to the turn being played.
export const turnKey = (state: GameState) => `${state.startedAt ?? 0}-${state.turnNumber}-${state.currentPlayerIndex}`;

// Looks only among the cards that lie face up for everyone.
export const glancedCard = (state: GameState, { action, cardId }: Glance): ChoiceCard | undefined => {
  const find = <T extends { id: string }>(offer: T[]) => offer.find(({ id }) => id === cardId);
  switch (action) {
    case 'recruitWizard': { const card = find(state.wizardsOnOffer); return card && { kind: 'wizard', card }; }
    case 'createTower': { const card = find(state.towersOnOffer); return card && { kind: 'tower', card }; }
    case 'summonFamiliar': { const card = find(state.familiarsOnOffer); return card && { kind: 'familiar', card }; }
    case 'researchSpell':
    case 'keepSpell': { const card = find(state.spellsOnOffer); return card && { kind: 'spell', card }; }
    default: return undefined;
  }
};

const LOOKING: Record<Exclude<Glance['action'], ''>, string> = {
  gatherResources: 'is out in the garden, choosing what to gather',
  convertResourcesToMana: 'is weighing up reagents to turn into mana',
  recruitWizard: 'is looking over the wizards',
  researchSpell: 'is leafing through the spells',
  createTower: 'is studying tower plans',
  summonFamiliar: 'is calling for a familiar',
  keepSpell: 'found new spells and is choosing one to keep',
};

export interface Sight {
  // Goes after the player's name.
  text: string;
  card?: ChoiceCard;
  dungeon?: { cards: DungeonCard[]; hits: number; maxHits: number };
}

// What the active player is up to. The saved game knows most of it, and the glance only adds the window they have open.
export const sightOf = (state: GameState, glance: Glance): Sight => {
  const active = state.players[state.currentPlayerIndex];
  if (isInDungeon(state)) {
    const cards = active.dungeonDrawnThisExpedition;
    return {
      text: cards.length === 0 ? 'is stepping into the dungeon' : 'is in the dungeon. Deeper, or out with the loot?',
      dungeon: { cards, hits: active.dungeonHits, maxHits: hitsToDefeat(active) },
    };
  }
  const prompt = state.prompts?.[state.prompts.length - 1];
  if (!state.pendingResearch && prompt) {
    if (prompt.kind === 'start') return { text: 'is picking 2 starting reagents' };
    if (prompt.kind === 'cast') return { text: 'is deciding whether to cast a spell' };
    if (prompt.kind === 'storage') return { text: 'gathered too much and is putting some back' };
    if (prompt.kind === 'spell') return { text: `cast ${prompt.name} and is choosing what it does` };
    return { text: 'has a choice to make' };
  }
  const action = state.pendingResearch ? 'keepSpell' : glance.action;
  if (action === 'keepSpell' && !state.pendingResearch) return { text: 'is thinking' };
  if (!state.pendingResearch && state.hasActed && !state.bonusActions) return { text: 'is finishing their turn' };
  if (!action) return { text: 'is thinking' };
  const card = glancedCard(state, { ...glance, action });
  return card ? { text: `has an eye on ${card.card.name}`, card } : { text: LOOKING[action] };
};

const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;

// How a trip into the dungeon ended, or null when none did.
export const dungeonEnding = (before: GameState, after: GameState): string | null => {
  if (!isInDungeon(before)) return null;
  const was = before.players[before.currentPlayerIndex];
  const is = after.players.find(({ id }) => id === was.id);
  const isStillIn = isInDungeon(after) && after.players[after.currentPlayerIndex].id === was.id;
  if (!is || isStillIn) return null;
  const loot = was.dungeonDrawnThisExpedition.filter(({ type }) => type === 'treasure' || type === 'item');
  const bounty = bountyOf(was.dungeonDrawnThisExpedition);
  const kept = new Set(is.dungeonTreasures.map(({ id }) => id));
  const isBeaten = Boolean(is.beatenBy) || !loot.every(({ id }) => kept.has(id));
  if (loot.length === 0 && bounty === 0) return 'came out of the dungeon with nothing';
  if (loot.length === 0 && isBeaten) return `was beaten in the dungeon but kept ${bounty} gold!`;
  // A defeat only costs the treasure. What blocked monsters paid is safe.
  const gold = dungeonGold(loot) + (isBeaten ? 0 : bounty);
  const items = loot.filter(({ type }) => type === 'item').length;
  const haul = [...(gold > 0 ? [`${gold} gold`] : []), ...(items > 0 ? [count(items, 'item')] : [])].join(' and ');
  return isBeaten ? `was beaten in the dungeon and lost ${haul}!` : `got out of the dungeon with ${haul}!`;
};

// What a turn did, without the mana and gold that the rulebook keeps secret.
export const publicRecap = (before: GameState, after: GameState, playerId: string): string[] => {
  const converted = (state: GameState) => state.players.find(({ id }) => id === playerId)?.reagentsConverted ?? 0;
  const sold = converted(after) - converted(before);
  const pieces = turnRecap(before, after, playerId).filter(piece => !/^[+−]\d+ (mana|gold)$/.test(piece));
  return sold > 0 ? [`Turned ${count(sold, 'reagent')} into mana`, ...pieces.filter(piece => !/^[+−]\d+ reagents?$/.test(piece))] : pieces;
};
