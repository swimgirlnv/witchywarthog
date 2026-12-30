import type { GameState } from '../contexts/GameStateContext';
import { calculateFinalScores, scorePlayer } from '../scoring';
import { turnRecap } from '../progress';
import { isPickingStart } from '../spellEffects';
import { isTeamGame } from '../team';
import { unpackState } from './pack';
import type { SavedReplay } from './store';

// A recorded game as a list of steps to go through, one for each turn and one for the end.

export interface Decision {
  action: string;
  payload: Record<string, any>;
  message: string;
  state: GameState;
}

export interface Step {
  // The game when the turn began, or once it was over.
  state: GameState;
  // Whose turn it is. Null at the end.
  playerId: string | null;
  // What they did, in the words of the game.
  story: string;
  // The card they took from the table.
  takenId?: string;
  decisions: Decision[];
  // How many turns are missing between this one and the next.
  missing: number;
  // Everyone's points when the turn began, by player id.
  points: Record<string, number>;
}

const OFFERS = [['wizardsOnOffer', 'wizards'], ['towersOnOffer', 'towers'], ['familiarsOnOffer', 'familiars'], ['spellsOnOffer', 'spells']] as const;

const takenBetween = (before: GameState, after: GameState, playerId: string) => {
  const player = after.players.find(({ id }) => id === playerId);
  return OFFERS.flatMap(([offer, own]) => before[offer].filter(card => player?.[own].some(({ id }) => id === card.id)))[0]?.id;
};

export const stepsOf = ({ turns, end, cards, viewerId }: SavedReplay): Step[] => {
  const keys = Object.keys(turns).map(Number).sort((a, b) => a - b);
  const states = [...keys.map(key => unpackState(turns[key].start, cards)), ...(end ? [unpackState(end, cards)] : [])];
  return states.map((state, index) => {
    const isEnd = index === keys.length;
    const next = states[index + 1];
    const { id } = state.players[state.currentPlayerIndex];
    const isPick = !isEnd && isPickingStart(state);
    const missing = index + 1 < keys.length ? keys[index + 1] - keys[index] - 1 : 0;
    const decisions = isEnd ? [] : turns[keys[index]].decisions.map(decision => ({ ...decision, state: unpackState(decision.state, cards) }));
    const said = id === viewerId
      ? decisions.map(({ message }) => message)
      // The last word on an AI player's turn is in the next state.
      : [missing === 0 ? next?.aiMoves?.find(move => move.playerId === id && state.players[state.currentPlayerIndex].aiDifficulty)?.message : ''];
    const recap = next && missing === 0 && !isPick ? turnRecap(state, next, id) : [];
    return {
      state,
      playerId: isEnd ? null : id,
      story: isEnd ? '' : isPick ? 'Everyone picks 2 starting reagents.' : said.filter(Boolean).join(' ') || recap.join(', '),
      takenId: next && !isPick && missing === 0 ? takenBetween(state, next, id) : undefined,
      decisions,
      missing,
      points: isEnd && !state.endedEarly
        // Some points are only given at the very end.
        ? Object.fromEntries(calculateFinalScores(state).map(({ player, score }) => [player.id, score.total]))
        : Object.fromEntries(state.players.map(player => [player.id, scorePlayer(player, state.players).total])),
    };
  });
};

// The turn after which the winner stayed ahead until the end. Null when nobody won, or when they led all along.
export const decidingStep = (steps: Step[]): { index: number; winnerId: string } | null => {
  const last = steps[steps.length - 1];
  if (!last || last.playerId !== null || last.state.endedEarly || isTeamGame(last.state)) return null;
  const winners = calculateFinalScores(last.state).filter(({ rank }) => rank === 1);
  if (winners.length !== 1) return null;
  const { id } = winners[0].player;
  const isAhead = ({ points }: Step) => Object.entries(points).every(([other, vp]) => other === id || vp < points[id]);
  let index = steps.length - 1;
  while (index > 0 && isAhead(steps[index - 1])) index -= 1;
  return index > 0 ? { index: index - 1, winnerId: id } : null;
};
