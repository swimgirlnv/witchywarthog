import type { GameState, Player } from '../contexts/GameStateContext';
import type { Duel } from '../duel';
import { emptyDeck } from '../progress';
import { calculateFinalScores } from '../scoring';
import { characterOf, type Occasion } from './characters';

// What the AI rivals say, and when. Everything is worked out from the game itself, so a reload, or another player's
// screen in an online game, shows the same line.

export interface Remark {
  playerId: string;
  line: string;
}

// Turns a text into a number from 0 up to 1 that looks random.
const roll = (text: string) => {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
};

const momentKey = (state: GameState) => `${state.startedAt ?? ''} ${state.turnNumber} ${state.currentPlayerIndex}`;

const say = (state: GameState, player: Player, occasion: Occasion, detail = ''): Remark | null => {
  const lines = characterOf(player)?.lines[occasion];
  if (!lines) return null;
  return { playerId: player.id, line: lines[Math.floor(roll(`${momentKey(state)} ${player.id} ${occasion} ${detail}`) * lines.length)] };
};

// Everyday events only get a remark now and then, or five rivals would never stop talking.
const CHATTY = 0.4;
const isInTheMood = (state: GameState, player: Player) => roll(`${momentKey(state)} ${player.id} mood`) < CHATTY;

const find = (state: GameState, id?: string) => state.players.find(player => player.id === id);

// The rival who has most to say about what somebody else did.
const heckler = (state: GameState, exceptId?: string) => {
  const rivals = state.players.filter(player => player.id !== exceptId && characterOf(player));
  return rivals[Math.floor(roll(`${momentKey(state)} heckler`) * rivals.length)];
};

const onDuel = (state: GameState): Remark | null => {
  const { lastDuel } = state;
  const winner = find(state, lastDuel?.winnerId);
  if (!lastDuel?.duel || !winner) return null;
  const { bids } = lastDuel.duel;
  const wasContested = Object.keys(bids).length > 1;
  if (characterOf(winner)) return wasContested || isInTheMood(state, winner) ? say(state, winner, 'duelWon', lastDuel.id) : null;
  const [runnerUp] = Object.entries(bids).filter(([id]) => id !== winner.id && characterOf(find(state, id))).sort(([, a], [, b]) => b - a);
  return runnerUp ? say(state, find(state, runnerUp[0])!, 'duelLost', lastDuel.id) : null;
};

const onTurnEnd = (before: GameState, after: GameState): Remark | null => {
  const id = before.players[before.currentPlayerIndex].id;
  const was = find(before, id)!;
  const is = find(after, id);
  const character = characterOf(is);
  if (!is || !character) return null;
  if (before.turnNumber === 1) return say(before, is, 'hello');
  if (after.aiMoves?.find(move => move.playerId === id)?.message.includes('was defeated')) return say(before, is, 'defeat');
  if (!isInTheMood(before, is)) return null;
  if (is.dungeonTreasures.length > was.dungeonTreasures.length) return say(before, is, 'treasure');

  const didFavorite = {
    grumbleroot: is.reagentsConverted > was.reagentsConverted || is.resourceCards.some(card => !was.resourceCards.some(old => old.id === card.id)),
    croak: is.wizards.length > was.wizards.length,
    wisp: is.spells.length > was.spells.length,
    snaggle: is.resources.gold > was.resources.gold,
    nocturne: is.familiars.length > was.familiars.length,
    grimm: is.towers.length > was.towers.length,
  }[character.id];
  return didFavorite ? say(before, is, 'pride') : null;
};

// What one of the rivals has to say about the last change to the game, if anything. The most special event wins.
export const remarkOn = (before: GameState, after: GameState): Remark | null => {
  if (after.gameEnded) return null;
  if (emptyDeck(after) && !emptyDeck(before)) {
    const speaker = heckler(after);
    return speaker ? say(after, speaker, 'finalRound') : null;
  }
  const decorated = after.players.find(player => player.achievements.length > (find(before, player.id)?.achievements.length ?? 0));
  if (decorated) {
    if (characterOf(decorated)) return say(after, decorated, 'medal');
    const speaker = heckler(after, decorated.id);
    return speaker ? say(after, speaker, 'rivalMedal') : null;
  }
  if (after.lastDuel && after.lastDuel.id !== before.lastDuel?.id) return onDuel(after);
  if (after.currentPlayerIndex !== before.currentPlayerIndex || after.turnNumber !== before.turnNumber) return onTurnEnd(before, after);
  return null;
};

// What the rival with the highest bid says while the duel goes on.
export const bidRemark = (state: GameState, duel: Duel): Remark | null => {
  const leader = find(state, duel.leaderId);
  return leader ? say(state, leader, 'bid', `${duel.wizardId} ${duel.highestBid}`) : null;
};

// The last word: a winning rival gloats. Otherwise the best of the rivals has to take it.
export const lastWord = (state: GameState): Remark | null => {
  const best = calculateFinalScores(state).find(({ player }) => characterOf(player));
  return best ? say(state, best.player, best.rank === 1 ? 'victory' : 'loss') : null;
};
