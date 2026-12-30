import {
  drawnHits,
  type DungeonCard, type GameState, type Player, type ResourceOptions, type Spell,
} from '../contexts/GameStateContext';
import { REAGENTS, TRACK_MAX, noReagents } from '../cardLists/reagents';
import { TRAP_HITS } from '../cardLists/dungeon';
import { variableCost } from '../cardLists/spells';
import { castCount, hasCast, hitsToDefeat, payReagents, reagentTotal } from '../rules';
import type { Achievement } from '../components/Achievements/achievementsData';
import { SECRET_QUEST_VP, secretQuestOf, secretQuestProgress } from '../secretQuests';
import { achievementProgress, largestSchoolCount, ownedCards, scorePlayer } from '../scoring';

// How an AI player judges a position, in VP. The numbers are rules of thumb, not rules of the game.

// The planning copy of a game. It has points that the cards don't show yet, such as an average dungeon trip.
export interface View extends GameState {
  extraVp?: number;
  // How much the player who is planning cares about having mana to spend later.
  manaWeight?: number;
}

// Mana is secret by the rulebook (page 14), so rivals are guessed to have this much, whatever the board shows.
export const ASSUMED_RIVAL_MANA = 15;
export const UNKNOWN_SPELL_VP = 1.5;
const ITEM_VP = 2;
const TILE_WORTH = 3;
const QUEST_WORTH = 5;
// From this many turns before the end, holding on to what a quest asks for starts to matter.
const SAVING_TURNS = 6;
const UNDEAD_VP = 3;

// What an ongoing spell brings per turn that is left. Spells that score at the end are not listed, because scorePlayer counts them.
const WORTH_PER_TURN: Record<string, number> = {
  adeptConversion: 0.4, bloom: 0.25, controlUndead: 0.3, crystalBall: 0.12, divination: 0.6, energize: 0.45, inexpensive: 0.25,
  manaGarden: 0.45, maximumGather: 0.3, miracle: 0.12, perfectReagent: 0.15, powerfulHelper: 0.35, rootCellar: 0.08,
  spiritShield: 0.25, summonHelper: 0.5, transform: 0.1, treasure: 0.25,
  blockDenizens: 0.2, blockGiant: 0.2, blockGoblin: 0.2, blockUndead: 0.2,
};
// These pay for what anyone does, so they are worth more with more players.
const WORTH_PER_PLAYER_TURN: Record<string, number> = { energyCircle: 0.15, manaFountain: 0.15, manaLeak: 0.15 };
const MAX_ONGOING_VP = 8;

const ongoingWorth = ({ effect }: Spell, playerCount: number, turnsLeft: number) => {
  if (effect === 'spellShield') return Math.min(1.5, 0.3 * turnsLeft);
  if (effect === 'secretSociety') return Math.min(0.5, 0.1 * turnsLeft);
  return Math.min(MAX_ONGOING_VP, turnsLeft * ((WORTH_PER_TURN[effect] ?? 0) + playerCount * (WORTH_PER_PLAYER_TURN[effect] ?? 0)));
};

const rivalsOf = (state: GameState, player: Player) => state.players.filter(other => other.id !== player.id);

const dungeonLootVp = (card: DungeonCard) => (card.type === 'treasure' ? card.value ?? 0 : card.type === 'item' ? ITEM_VP : 0);

// What casting a one-time spell will bring, before its target is chosen.
const oneTimeWorth = (state: GameState, player: Player, spell: Spell, turnsLeft: number): number => {
  const rivals = rivalsOf(state, player);
  const rivalsOwn = (key: 'wizards' | 'towers' | 'familiars' | 'spells') => rivals.some(rival => rival[key].length > 0);
  const needsWizard = player.towers.length > player.wizards.length;
  switch (spell.effect) {
    case 'charm': return rivalsOwn('wizards') ? 7 : 0;
    case 'creation': return 6;
    case 'demonicPossession': return rivalsOwn('familiars') ? 7 : 0;
    case 'destroyCard': return rivalsOwn('wizards') || rivalsOwn('towers') ? 3 : 0;
    case 'earthquake': return rivalsOwn('towers') ? 3 : 0;
    case 'energyPulse': return rivals.filter(rival => castCount(rival, 'spellShield') > 0).length - 1.5 * castCount(player, 'spellShield');
    case 'evolve': return player.familiars.length === 0 ? 0 : needsWizard ? 5 : 1;
    case 'haste': return turnsLeft < 0 ? 0 : 4;
    case 'invisibilityPotion': return Math.min(player.resources.eyeOfNewt, Math.max(0, ...rivals.map(rival => rival.resources.gold))) * 1.2;
    case 'manaDrain': return rivals.length > 0 ? Math.min(3.5, turnsLeft * 1.5) : 0;
    case 'obscure': return rivals.length > 0 ? Math.min(1, 0.3 * turnsLeft) : 0;
    case 'rise': return player.familiars.length > 0 ? 6 : 0;
    case 'scribe': return state.spellsOnOffer.length > 0 ? 5 : 0;
    case 'scryDungeon': {
      const { length } = state.dungeonDeck;
      return length === 0 ? 0 : (Math.min(10, length) / length) * state.dungeonDeck.reduce((sum, card) => sum + dungeonLootVp(card), 0);
    }
    case 'scryFamiliar': return 4;
    case 'scryTower':
    case 'scryWizard': return 6;
    case 'swapo': return (player.wizards.length > 0 && rivalsOwn('wizards')) || (player.towers.length > 0 && rivalsOwn('towers')) ? 3 : 0;
    case 'timeShift':
    case 'trap': return 0.2;
    case 'transmute': return Math.max(0, reagentTotal(player.resources) - reagentTotal(spell.cost) - (turnsLeft > 0 ? 5 : 0)) / 2;
    case 'wandTax': return 2 * largestSchoolCount(ownedCards(player));
    default: return 0;
  }
};

// Marks a spell as cast without asking for its target, and counts what it should bring. Doesn't change the given state.
export const planCast = (state: View, player: Player, spell: Spell, turnsLeft: number): View => {
  const resources = { ...player.resources };
  payReagents(resources, spell.cost);
  const anyNumberOf = variableCost(spell);
  if (anyNumberOf) resources[anyNumberOf] = 0;
  const caster = { ...player, resources, spells: player.spells.map(card => (card.id === spell.id ? { ...card, isCast: true } : card)) };
  return {
    ...state,
    players: state.players.map(other => (other.id === player.id ? caster : other)),
    extraVp: (state.extraVp ?? 0) + (spell.duration === 'once' ? oneTimeWorth(state, player, spell, turnsLeft) : 0),
  };
};

// How many of each reagent the player's uncast spells still ask for.
export const neededReagents = (player: Player): ResourceOptions => {
  const needed = noReagents();
  player.spells.filter(spell => !spell.isCast).forEach(spell => {
    REAGENTS.forEach(reagent => { needed[reagent] = Math.max(needed[reagent], spell.cost[reagent]); });
  });
  return needed;
};

// Picks the most useful reagents to take, or the least useful ones to give up.
export const pickReagents = (
  player: Player, values: ResourceOptions, from: ResourceOptions, count: number, order: 'best' | 'worst',
): ResourceOptions => {
  const needed = neededReagents(player);
  const units = REAGENTS.flatMap(reagent => Array.from({ length: from[reagent] }, (_, index) => {
    const position = order === 'best' ? player.resources[reagent] + index : index;
    return { reagent, worth: values[reagent] + (position < needed[reagent] ? TRACK_MAX : 0) };
  }));
  units.sort((a, b) => (order === 'best' ? b.worth - a.worth : a.worth - b.worth));
  const picked = noReagents();
  units.slice(0, count).forEach(({ reagent }) => { picked[reagent] += 1; });
  return picked;
};

const uncastWorth = (state: GameState, player: Player, spell: Spell, turnsLeft: number, scoreNow: number) => {
  const spells = player.spells.map(card => (card.id === spell.id ? { ...card, isCast: true } : card));
  const onceCast = scorePlayer({ ...player, spells }, state.players).total - scoreNow +
    (spell.duration === 'once' ? oneTimeWorth(state, player, spell, turnsLeft - 1) : ongoingWorth(spell, state.players.length, turnsLeft - 1));
  const cost = Math.max(1, reagentTotal(spell.cost));
  const held = REAGENTS.reduce((sum, reagent) => sum + Math.min(player.resources[reagent], spell.cost[reagent]), 0);
  // The closer it is to being paid for, the likelier that it gets cast.
  return Math.max(0, onceCast - 0.5 * (cost - held)) * (0.35 + 0.3 * (held / cost));
};

// The pieces that a position's worth is made of, in VP.
export interface WorthParts {
  // What it scores today, and points that the cards don't show yet.
  score: number;
  mana: number;
  reagents: number;
  pairs: number;
  harvest: number;
  // Per spell, cast or not.
  spells: { spell: Spell; worth: number }[];
  // Per achievement tile still on offer.
  tiles: { tile: Achievement; worth: number }[];
  // Their secret quest, met or not.
  quest: number;
}

// Nobody can get there first, so every step counts.
const questWorth = (player: Player, turnsLeft: number, future: number) => {
  const quest = secretQuestOf(player);
  if (!quest) return 0;
  const progress = secretQuestProgress(player);
  const worth = progress >= 1 ? SECRET_QUEST_VP : future * QUEST_WORTH * progress ** 2;
  return quest.isSpent ? worth * Math.max(0, 1 - Math.max(0, turnsLeft) / SAVING_TURNS) : worth;
};

export const worthParts = (state: View, turnsLeft: number): WorthParts => {
  const player = state.players[state.currentPlayerIndex];
  const scoreNow = scorePlayer(player, state.players).total;
  const score = scoreNow + (state.extraVp ?? 0);
  const { mana } = player.resources;
  const future = Math.min(1, turnsLeft / 4);
  const quest = questWorth(player, turnsLeft, Math.max(0, future));
  if (future <= 0) return { score, mana: mana * 0.001, reagents: 0, pairs: 0, harvest: 0, spells: [], tiles: [], quest };

  const reagents = reagentTotal(player.resources);
  const manaWorth = (state.manaWeight ?? 1) * (0.3 * Math.min(mana, 15) + 0.12 * Math.min(Math.max(mana - 15, 0), 25));
  const reagentWorth = (0.6 * Math.min(reagents, 6) + 0.2 * Math.min(Math.max(reagents - 6, 0), 6) +
    0.03 * REAGENTS.reduce((sum, reagent) => sum + player.resources[reagent] * state.resources[reagent], 0));
  // A lone wizard or tower is halfway to a pair.
  const loneCards = Math.abs(player.wizards.length - player.towers.length);
  const spells = player.spells.map(spell => ({
    spell,
    worth: !spell.isCast ? uncastWorth(state, player, spell, turnsLeft, scoreNow)
      : spell.duration === 'ongoing' || spell.effect === 'spellShield' ? ongoingWorth(spell, state.players.length, turnsLeft) : 0,
  }));
  return {
    score,
    mana: future * manaWorth,
    reagents: future * reagentWorth,
    pairs: future * 2.5 * Math.min(loneCards, 2),
    // Each wizard brings a reagent on every gather.
    harvest: future * 0.1 * Math.min(turnsLeft, 10) * player.wizards.length,
    spells,
    // The last steps toward a tile count for most, because someone else may get there first.
    tiles: state.achievementsOnOffer.map(tile => ({ tile, worth: future * TILE_WORTH * achievementProgress(tile, player) ** 3 })),
    quest,
  };
};

const sumOf = (parts: { worth: number }[]) => parts.reduce((sum, { worth }) => sum + worth, 0);

// What a position is worth to the active player: the VP it scores today, plus a guess at what the rest will turn into.
export const evaluate = (state: View, turnsLeft: number) => {
  const { score, mana, reagents, pairs, harvest, spells, tiles, quest } = worthParts(state, turnsLeft);
  return score + mana + reagents + pairs + harvest + sumOf(spells) + sumOf(tiles) + quest;
};

// How far a rival is, without looking at their mana.
export const rivalStanding = (state: GameState, rival: Player) =>
  scorePlayer({ ...rival, resources: { ...rival.resources, mana: ASSUMED_RIVAL_MANA } }, state.players).total;

interface Odds {
  loot: number;
  // Cards that give one hit, and traps.
  monsters: number;
  traps: number;
  safe: number;
}

const lootOf = (player: Player, card: DungeonCard) => {
  const isHunted = card.type === 'item' && player.secretQuest?.startsWith('relic-hunter') && secretQuestProgress(player) < 1;
  if (card.type !== 'monster') return dungeonLootVp(card) + (isHunted ? SECRET_QUEST_VP / 2 : 0);
  if (drawnHits(player, card) > 0) return 0;
  return card.monsterKind === 'Undead' && hasCast(player, 'controlUndead') ? UNDEAD_VP : 1;
};

// Which cards are left is public. Their order is not, so only totals are used here.
const dungeonOdds = (player: Player, deck: DungeonCard[]): Odds => {
  const hits = deck.map(card => drawnHits(player, card));
  return {
    loot: deck.reduce((sum, card) => sum + lootOf(player, card), 0),
    monsters: hits.filter(count => count === 1).length,
    traps: hits.filter(count => count >= TRAP_HITS).length,
    safe: hits.filter(count => count === 0).length,
  };
};

// Average VP from an expedition that stops at the right time.
export const expectedDungeonVp = (player: Player, deck: DungeonCard[]) => {
  const { loot, monsters, traps, safe } = dungeonOdds(player, deck);
  if (safe === 0) return 0;
  const average = loot / safe;
  const maxHits = hitsToDefeat(player);

  const explore = (found: number, met: number): number => {
    const now = found * average;
    const cardsLeft = safe - found + monsters - met + traps;
    if (cardsLeft === 0) return now;
    const nextSafe = found < safe ? (safe - found) * explore(found + 1, met) : 0;
    const nextMonster = met + 1 < maxHits && met < monsters ? (monsters - met) * explore(found, met + 1) : 0;
    const nextTrap = met + TRAP_HITS < maxHits && traps > 0 ? traps * explore(found, met + TRAP_HITS) : 0;
    return Math.max(now, (nextSafe + nextMonster + nextTrap) / cardsLeft);
  };
  return explore(0, 0);
};

// The VP that one more card adds on average: what it may bring, less the loot that may be lost.
export const worthOfDrawing = (player: Player, deck: DungeonCard[]) => {
  if (deck.length === 0) return 0;
  const { loot, monsters, traps } = dungeonOdds(player, deck);
  const hitsLeft = hitsToDefeat(player) - player.dungeonHits;
  const deadly = (hitsLeft <= 1 ? monsters : 0) + (hitsLeft <= TRAP_HITS ? traps : 0);
  const atRisk = player.dungeonDrawnThisExpedition.reduce((sum, card) => sum + lootOf(player, card), 0);
  return (loot - deadly * atRisk) / deck.length;
};

// Whether one more card is likelier to add to the loot than to lose it.
export const isWorthDrawing = (player: Player, deck: DungeonCard[]) => worthOfDrawing(player, deck) > 0;
