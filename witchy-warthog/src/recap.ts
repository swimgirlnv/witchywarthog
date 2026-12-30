import type { DungeonCard, GameState, Player, Wizard } from './contexts/GameStateContext';
import { REAGENT_LABELS, type Reagent } from './cardLists/reagents';
import { dungeonGold, reagentTotal } from './rules';
import { calculateFinalScores, scorePlayer, spellVp } from './scoring';

// The best moments of a game, for the recap after the final scores.
// Most of them can't be told from the cards on the table at the end, so each player carries their records along.

export interface Feats {
  // This player's points when their turn began.
  turnStartVp?: number;
  turn?: { vp: number; round: number };
  // The deepest trip into the dungeon that they walked out of.
  run?: { cards: number; hits: number; gold: number; items: number };
  // The defeat that cost them the most.
  defeat?: { gold: number; items: number; foe: string; image: string };
  bid?: { mana: number; wizard: string; image: string; rivals: number };
  trade?: { mana: number; sold: string };
}

type FeatName = 'turn' | 'run' | 'defeat' | 'bid' | 'trade';

// How feats compare. The first number counts most, and the next ones break ties.
const RANKS: { [Name in FeatName]: (feat: NonNullable<Feats[Name]>) => number[] } = {
  turn: ({ vp }) => [vp],
  run: ({ cards, hits, gold, items }) => [cards, hits, gold + items],
  defeat: ({ gold, items }) => [gold + items, items],
  bid: ({ mana, rivals }) => [mana, rivals],
  trade: ({ mana }) => [mana],
};

const beats = (one: number[], other: number[]) => {
  const index = one.findIndex((value, i) => value !== other[i]);
  return index !== -1 && one[index] > other[index];
};

// Replaces the feats instead of changing them, because copies of a player share them.
const keepBest = <Name extends FeatName>(player: Player, name: Name, feat: NonNullable<Feats[Name]>) => {
  const best = player.feats?.[name] as NonNullable<Feats[Name]> | undefined;
  if (!best || beats(RANKS[name](feat), RANKS[name](best))) player.feats = { ...player.feats, [name]: feat };
};

const lootOf = (cards: DungeonCard[]) => ({
  gold: cards.reduce((sum, card) => sum + (card.value ?? 0), 0),
  items: cards.filter(card => card.type === 'item').length,
});

export const noteRun = (player: Player, drawn: DungeonCard[]) => {
  if (drawn.length > 0) keepBest(player, 'run', { cards: drawn.length, hits: player.dungeonHits, ...lootOf(drawn), gold: dungeonGold(drawn) });
};

export const noteDefeat = (player: Player, drawn: DungeonCard[], foe: DungeonCard) => {
  const loot = lootOf(drawn);
  if (loot.gold + loot.items === 0) return;
  keepBest(player, 'defeat', { ...loot, foe: foe.type === 'trap' ? 'a trap' : foe.description, image: foe.image });
};

export const noteBid = (player: Player, wizard: Wizard, mana: number, rivals: number) =>
  keepBest(player, 'bid', { mana, wizard: wizard.name, image: wizard.image, rivals });

export const noteTrade = (player: Player, mana: number, sales: { resource: Reagent; quantity: number }[]) =>
  keepBest(player, 'trade', { mana, sold: sales.map(({ resource, quantity }) => `${quantity} ${REAGENT_LABELS[resource]}`).join(', ').replace(/, ([^,]*)$/, ' and $1') });

// Call with the state in which the turn ends, before it is the next player's turn.
export const noteTurnEnd = (state: GameState, nextPlayerIndex: number) => {
  const player = state.players[state.currentPlayerIndex];
  // A game saved before this existed doesn't know what the points were, except at the very start.
  const before = player.feats?.turnStartVp ?? (state.turnNumber === 1 ? 0 : undefined);
  const gained = before === undefined ? 0 : scorePlayer(player, state.players).total - before;
  if (gained > 0) keepBest(player, 'turn', { vp: gained, round: state.turnNumber });
  const next = state.players[nextPlayerIndex];
  next.feats = { ...next.feats, turnStartVp: scorePlayer(next, state.players).total };
};

export type RecapId = 'spell' | FeatName;

export interface RecapMoment {
  id: RecapId;
  title: string;
  headline: string;
  detail: string;
  player: Player;
  // The address of a card's art, if a card is what it is about.
  image?: string;
}

const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;
const loot = ({ gold, items }: { gold: number; items: number }) =>
  [...(gold > 0 ? [`${gold} gold`] : []), ...(items > 0 ? [count(items, 'item')] : [])].join(' and ');

const biggestSpell = (players: Player[]): RecapMoment | null => {
  const cast = players.flatMap(player => player.spells.filter(spell => spell.isCast).map(spell => {
    const vp = spellVp(spell, player, players);
    const gold = spell.goldGained ?? 0;
    return { player, spell, vp, gold, rank: [vp + gold, reagentTotal(spell.cost)] };
  }));
  if (cast.length === 0) return null;
  const { player, spell, vp, gold } = cast.reduce((best, other) => (beats(other.rank, best.rank) ? other : best));
  const worth = [...(vp > 0 ? [`${vp} VP at the end`] : []), ...(gold > 0 ? [`${gold} gold when cast`] : [])].join(' and ');
  const cost = reagentTotal(spell.cost);
  return {
    id: 'spell',
    title: 'Biggest spell',
    headline: spell.name,
    detail: worth ? `Brought in ${worth}.` : cost > 0 ? `Took ${count(cost, 'reagent')} to cast.` : 'Cast when it counted.',
    player,
    image: spell.power.image,
  };
};

const bestFeat = <Name extends FeatName>(
  players: Player[], name: Name, describe: (feat: NonNullable<Feats[Name]>) => Omit<RecapMoment, 'id' | 'player'>,
): RecapMoment | null => {
  const holders = players.flatMap(player => {
    const feat = player.feats?.[name] as NonNullable<Feats[Name]> | undefined;
    return feat ? [{ player, feat }] : [];
  });
  if (holders.length === 0) return null;
  const { player, feat } = holders.reduce((best, other) => (beats(RANKS[name](other.feat), RANKS[name](best.feat)) ? other : best));
  return { id: name, player, ...describe(feat) };
};

// Leaves out what nobody did. In a tie, the player who finished higher gets the moment.
export const recapMoments = (state: GameState): RecapMoment[] => {
  const players = calculateFinalScores(state).map(({ player }) => player);
  return [
    biggestSpell(players),
    bestFeat(players, 'run', run => ({
      title: 'Bravest dungeon run',
      headline: `${count(run.cards, 'card')} deep`,
      detail: `Took ${run.hits === 0 ? 'no hits' : count(run.hits, 'hit')} and got out with ${loot(run) || 'nothing but a story'}.`,
    })),
    bestFeat(players, 'turn', ({ vp, round }) => ({
      title: 'Biggest turn', headline: `+${vp} VP`, detail: `All in one turn, in round ${round}.`,
    })),
    bestFeat(players, 'bid', ({ mana, wizard, image, rivals }) => ({
      title: 'Highest bid',
      headline: `${mana} mana`,
      detail: `Won ${wizard}${rivals > 0 ? ` against ${count(rivals, 'other bidder')}` : ', and nobody bid against it'}.`,
      image,
    })),
    bestFeat(players, 'trade', ({ mana, sold }) => ({
      title: 'Sharpest trade', headline: `${mana} mana`, detail: `For ${sold}.`,
    })),
    bestFeat(players, 'defeat', ({ foe, image, ...lost }) => ({
      title: 'So close!', headline: `Lost ${loot(lost)}`, detail: `The last blow in the dungeon came from ${foe}.`, image,
    })),
  ].filter(moment => moment !== null) as RecapMoment[];
};

export const roundsPlayed = (state: GameState) => Math.max(1, state.turnNumber - 1);

