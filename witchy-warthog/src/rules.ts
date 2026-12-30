import type { DungeonCard, Familiar, GameState, Player, ResourceOptions, Spell, Tower } from './contexts/GameStateContext';
import { REAGENTS, noReagents, reagentBundle, type Reagent } from './cardLists/reagents';
import { SCHOOL_REAGENTS } from './cardLists/schools';
import { SPELL_RESEARCH_COST, variableCost } from './cardLists/spells';
import { hasRule } from './houseRules';
import { wildMagic, type WildMagic } from './wildMagic';

// What a player can do and what it costs them, with their ongoing spells taken into account.
// Page numbers refer to the official rulebook linked in the README.

export const castCount = (player: Player, effect: string) =>
  player.spells.filter(spell => spell.isCast && spell.effect === effect).length;

export const hasCast = (player: Player, effect: string) => castCount(player, effect) > 0;

export const reagentTotal = (bundle: ResourceOptions) => REAGENTS.reduce((total, reagent) => total + bundle[reagent], 0);

export const canPay = (have: ResourceOptions, cost: ResourceOptions) => REAGENTS.every(reagent => have[reagent] >= cost[reagent]);

export const payReagents = (have: ResourceOptions, cost: ResourceOptions) => {
  REAGENTS.forEach(reagent => { have[reagent] -= cost[reagent]; });
};

export const canCastSpell = (player: Player, spell: Spell) => {
  const anyNumberOf = variableCost(spell);
  return !spell.isCast && canPay(player.resources, spell.cost) && (!anyNumberOf || player.resources[anyNumberOf] > 0);
};

// What is left after paying for several spells. Goes below 0 when the player can't pay for them all.
export const reagentsAfterCasting = (player: Player, spells: Spell[]): ResourceOptions =>
  reagentBundle(reagent => spells.reduce((left, spell) => left - spell.cost[reagent], player.resources[reagent]));

export const canCastTogether = (player: Player, spells: Spell[]) => {
  const left = reagentsAfterCasting(player, spells);
  return spells.every(spell => !spell.isCast) && REAGENTS.every(reagent =>
    left[reagent] >= spells.filter(spell => variableCost(spell) === reagent).length);
};

// Page 10: 10 reagents, 1 more for each tower, and 10 more for Root Cellar.
export const storageLimit = (player: Player) => 10 + player.towers.length + 10 * castCount(player, 'rootCellar');

// Page 9.
export const handSize = (player: Player) => (hasCast(player, 'crystalBall') ? 5 : 3);

// The night that changes this round, in games with a house rule for it. Otherwise they are only for looks.
export const wildNight = (state: GameState) => (hasRule(state, 'wildNights') || hasRule(state, 'fireworks') ? wildMagic(state) : null);

const givesDouble = (state: GameState) => ['meteors', 'fireworks'].includes(wildNight(state) ?? '');

export const NIGHT_EFFECTS: Record<WildMagic, { name: string; effect: string }> = {
  'full-moon': { name: 'Full moon', effect: 'Familiars cost half this round.' },
  meteors: { name: 'Meteor shower', effect: 'Gather cards give everything twice this round.' },
  fireworks: { name: 'Fireworks', effect: 'Gather cards give everything twice this round.' },
};

// What a gather card gives. A meteor shower or fireworks double it.
export const shownReagents = (state: GameState, half: ResourceOptions): ResourceOptions =>
  (givesDouble(state) ? reagentBundle(reagent => 2 * half[reagent]) : half);

const GATHER_LIMIT = 3;
export const gatherLimit = (state: GameState, player: Player, shown: ResourceOptions) =>
  (hasCast(player, 'maximumGather') || givesDouble(state) ? reagentTotal(shown) : Math.min(GATHER_LIMIT, reagentTotal(shown)));

// Page 10: each wizard brings 1 extra reagent of their school when you gather.
export const wizardReagents = (player: Player): ResourceOptions =>
  reagentBundle(reagent => player.wizards.filter(wizard => SCHOOL_REAGENTS[wizard.power.name] === reagent).length);

// The most valuable reagents a player can take from a card.
export const bestTake = (shown: ResourceOptions, limit: number, worth: Record<Reagent, number>): ResourceOptions => {
  const take = noReagents();
  let left = limit;
  [...REAGENTS].sort((a, b) => worth[b] - worth[a]).forEach(reagent => {
    take[reagent] = Math.min(shown[reagent], left);
    left -= take[reagent];
  });
  return take;
};

export const towerPrice = (player: Player, tower: Tower): { gold: number; reagents: ResourceOptions } => {
  const reagents = { ...tower.reagentCost };
  let discount = castCount(player, 'perfectReagent');
  REAGENTS.forEach(reagent => {
    const saved = Math.min(discount, reagents[reagent]);
    reagents[reagent] -= saved;
    discount -= saved;
  });
  return { gold: Math.max(0, tower.cost - castCount(player, 'inexpensive')), reagents };
};

// A full moon halves it, before any discount from spells.
export const familiarCost = (state: GameState, familiar: Familiar) =>
  (wildNight(state) === 'full-moon' ? Math.ceil(familiar.cost / 2) : familiar.cost);

export const familiarPrice = (state: GameState, player: Player, familiar: Familiar) =>
  Math.max(0, familiarCost(state, familiar) - 5 * castCount(player, 'summonHelper'));

// Page 12: a second hit defeats you.
export const hitsToDefeat = (player: Player) => (player.hitsAllowed ?? 2) + castCount(player, 'spiritShield');

const isTreasure = (card: DungeonCard) => card.type === 'treasure' || card.type === 'item';

// Page 13: nobody can enter once all the treasure is gone.
export const dungeonIsOpen = (state: GameState) => state.dungeonDeck.some(isTreasure);

// Without a familiar, as an action of its own.
export const canDelve = (state: GameState, player: Player) =>
  (hasCast(player, 'divination') || hasRule(state, 'openDungeon')) && dungeonIsOpen(state);

export const researchCost = (state: GameState) => (hasRule(state, 'freeResearch') ? 0 : SPELL_RESEARCH_COST);

// A deck is depleted once its face-up cards are taken too.
const isDeckDepleted = (state: GameState) =>
  state.wizardDeck.length + state.wizardsOnOffer.length === 0 ||
  state.towerDeck.length + state.towersOnOffer.length === 0 ||
  state.spellDeck.length + state.spellsOnOffer.length === 0 ||
  state.familiarDeck.length + state.familiarsOnOffer.length === 0;

// The rounds still to come after this one, in a game that ends after a set number of them.
export const roundsUntilTimeIsUp = ({ roundLimit, turnNumber }: GameState) =>
  (roundLimit ? Math.max(0, roundLimit - turnNumber) : Infinity);

// Everyone finishes the round, and then the game ends.
export const isFinalRound = (state: GameState) => isDeckDepleted(state) || roundsUntilTimeIsUp(state) === 0;

export const gainGold = (player: Player, amount: number) => {
  player.resources.gold += amount;
  player.goldEarnedThisTurn += amount;
};

// The gold that blocked monsters paid on a trip through the dungeon.
export const bountyOf = (cards: DungeonCard[]) => cards.reduce((sum, { bounty = 0 }) => sum + bounty, 0);

// All gold of a trip: the treasure, and what blocked monsters paid.
export const dungeonGold = (cards: DungeonCard[]) =>
  cards.reduce((sum, { type, value = 0 }) => sum + (type === 'treasure' ? value : 0), bountyOf(cards));

// Pays everyone whose cast spell answers something that any player did.
const payOwners = (state: GameState, effect: string) => {
  state.players.forEach(player => { player.resources.mana += 5 * castCount(player, effect); });
};
export const onWizardRecruited = (state: GameState) => payOwners(state, 'manaLeak');
export const onTowerBuilt = (state: GameState) => payOwners(state, 'manaFountain');
export const onFamiliarSummoned = (state: GameState) => payOwners(state, 'energyCircle');

// Cards are drawn from the end of a deck's array.
export const removeCardFromOffer = <T extends { id: string }>(offer: T[], deck: T[], selectedId: string) => {
  const nextOffer = offer.filter(card => card.id !== selectedId);
  const nextDeck = [...deck];
  const nextCard = nextDeck.pop();
  if (nextCard) nextOffer.push(nextCard);
  return { nextOffer, nextDeck };
};
