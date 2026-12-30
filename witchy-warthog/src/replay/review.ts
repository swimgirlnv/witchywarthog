import {
  adviseAnswer, adviseBid, adviseDungeon, adviseSpell, adviseTurn, moveText, nextMove, rateAnswer, rateMove, reasonText, reasonsFor, weighTurn,
} from '../ai/advice';
import { estimateTurnsLeft, winWizard, type AiAction } from '../ai/aiPlayer';
import type { View } from '../ai/worth';
import { duelWizard } from '../duel';
import { isPickingStart, promptFor } from '../spellEffects';
import type { Decision, Step } from './course';

// Compares what a player did with what an expert would have done in their place, knowing only what the player could know.

export interface Lesson {
  // What the expert's choice was worth on top of the player's, in VP.
  loss: number;
  // Both go after "You" and "An expert would".
  yours: string;
  better: string;
  reasons: string[];
  // What the expert would do the turn after.
  next?: string;
  // The card on the table that the expert would go for.
  cardId?: string;
}

export interface Review {
  step: number;
  // The most costly choice of the turn. Null when there was nothing to compare.
  lesson: Lesson | null;
}

// Below this, a choice is as good as the expert's. The expert's own judgement isn't more exact than that.
export const CLOSE_VP = 1;
const MOST_KEY_TURNS = 5;
const MOST_REASONS = 2;

const words = (better: View, worse: View, turnsLeft: number) => reasonsFor(better, worse, turnsLeft).slice(0, MOST_REASONS).map(reasonText);

const cardIdOf = ({ payload }: AiAction) => [payload.wizardId, payload.spellId, payload.towerId, payload.familiarId].find(Boolean) as string | undefined;

// The duel for a wizard as it ended, if it did before the given state.
const duelEnd = (after: Step['state'] | undefined, wizardId: unknown) => (after?.lastDuel?.wizard.id === wizardId ? after?.lastDuel : undefined);

const reviewAction = ({ state, action, payload }: Decision, after: Step['state'] | undefined): Lesson | null => {
  const weighed = weighTurn(state);
  const advice = adviseTurn(state, weighed);
  if (!advice) return null;
  const move = { action, payload };
  let mine = rateMove(state, move, weighed);
  if (action === 'recruitWizard') {
    const result = duelEnd(after, payload.wizardId);
    // Losing a duel costs nothing, and the turn goes on.
    if (!result || result.winnerId !== state.players[state.currentPlayerIndex].id) return null;
    const won = winWizard(weighed.view, result.wizard, result.amount);
    mine = { move, after: won, worth: weighed.judge(won) };
  }
  if (!mine) return null;
  const next = nextMove(advice.after, weighed);
  return {
    loss: advice.worth - mine.worth,
    yours: action === 'recruitWizard' ? `${moveText(state, move)} and pay ${duelEnd(after, payload.wizardId)!.amount} mana` : moveText(state, move),
    better: advice.limit ? `${moveText(state, advice.move)} and bid up to ${advice.limit} mana` : moveText(state, advice.move),
    reasons: words(advice.after, mine.after, weighed.turnsLeft - 1),
    ...(next ? { next: moveText(advice.after, next.move) } : {}),
    cardId: cardIdOf(advice.move),
  };
};

const reviewBid = ({ state, action, payload }: Decision, after: Step['state'] | undefined): Lesson | null => {
  const advice = adviseBid(state);
  const wizard = duelWizard(state);
  if (!advice || !wizard || !state.duel) return null;
  const lowest = state.duel.highestBid + 1;
  if (action === 'passDuel') {
    if (advice.limit < lowest) return null;
    return {
      // Someone could still have gone higher.
      loss: advice.gainAt(lowest) / 2,
      yours: `leave ${wizard.name} at ${state.duel.highestBid} mana`,
      better: `bid up to ${advice.limit} mana for ${wizard.name}`,
      reasons: [],
      cardId: wizard.id,
    };
  }
  const result = duelEnd(after, wizard.id);
  if (result?.winnerId !== state.duel.bidderId || result.amount !== payload.bidAmount || result.amount <= advice.limit) return null;
  return {
    loss: -advice.gainAt(result.amount),
    yours: `pay ${result.amount} mana for ${wizard.name}`,
    better: advice.limit < lowest ? `leave ${wizard.name} to someone else` : `stop at ${advice.limit} mana`,
    reasons: ['Mana is worth more on other turns.'],
  };
};

const reviewDungeon = ({ state, action }: Decision): Lesson | null => {
  const player = state.players[state.currentPlayerIndex];
  // The first card is free.
  if (player.dungeonDrawnThisExpedition.length === 0) return null;
  const worth = adviseDungeon(state);
  const average = `${Math.abs(worth).toFixed(1)} VP`;
  return action === 'drawDungeonCard'
    ? { loss: -worth, yours: 'draw another dungeon card', better: 'leave with the loot', reasons: [`One more card would cost ${average} on average.`] }
    : { loss: worth, yours: 'leave the dungeon', better: 'draw another card', reasons: [`One more card would bring ${average} on average.`] };
};

const reviewSpell = ({ state, payload }: Decision): Lesson | null => {
  const [best, ...others] = adviseSpell(state);
  const mine = [best, ...others].find(({ spell }) => spell?.id === payload.spellId);
  if (!mine) return null;
  return {
    loss: best.worth - mine.worth, yours: `keep ${mine.spell.name}`, better: `keep ${best.spell.name}`,
    reasons: words(best.after, mine.after, estimateTurnsLeft(state)),
  };
};

const reviewAnswer = ({ state, payload }: Decision): Lesson | null => {
  const question = promptFor(state);
  // Picking reagents matters too little, and the starting ones are too early to tell.
  if (!question || question.pick || isPickingStart(state)) return null;
  const answers = adviseAnswer(state);
  const [best] = answers;
  const worth = rateAnswer(state, payload, answers);
  const chosen: string[] = payload.spellIds ?? [payload.choiceId];
  const mine = answers.find(({ payload: { choiceId } }) => chosen.includes(choiceId ?? '') || (chosen.length === 0 && choiceId === 'skip'));
  if (!best || worth === null || !mine) return null;
  const isCast = question.prompt.kind === 'cast';
  const labelOf = (id?: string) => question.choices.find(choice => choice.id === id)?.label ?? '';
  const say = (ids: (string | undefined)[]) => {
    if (!isCast) return `choose “${ids.map(labelOf).join(', ')}” for ${question.title}`;
    return ids.length === 0 || ids[0] === 'skip' ? 'cast nothing' : `cast ${ids.map(labelOf).join(' and ')}`;
  };
  return { loss: best.worth - worth, yours: say(chosen), better: say([best.payload.choiceId]), reasons: words(best.after, mine.after, estimateTurnsLeft(state) - 1) };
};

export const reviewDecision = (decision: Decision, after?: Step['state']): Lesson | null => {
  switch (decision.action) {
    case 'choose': return reviewAnswer(decision);
    case 'keepResearchedSpell': return reviewSpell(decision);
    case 'drawDungeonCard':
    case 'endDungeonExpedition': return reviewDungeon(decision);
    case 'bidInDuel':
    case 'passDuel': return reviewBid(decision, after);
    default: return reviewAction(decision, after);
  }
};

// Takes up to a tenth of a second, so review one turn at a time.
export const reviewStep = (steps: Step[], step: number): Review => {
  const lessons = steps[step].decisions.flatMap((decision, index) => {
    // A duel is over by the next choice, or by the next turn.
    const after = steps[step].decisions[index + 1]?.state ?? steps[step + 1]?.state;
    return reviewDecision(decision, after) ?? [];
  });
  return { step, lesson: lessons.length > 0 ? lessons.reduce((worst, lesson) => (lesson.loss > worst.loss ? lesson : worst)) : null };
};

export const isKeyLesson = (lesson: Lesson | null): lesson is Lesson => lesson !== null && lesson.loss >= CLOSE_VP;

// What a turn set up for later, for learning from what the others did. Points, mana and reagents are in the story already.
export const gainsOf = (before: Step['state'], after: Step['state'], playerId: string): string[] => {
  const seat = after.players.findIndex(({ id }) => id === playerId);
  return reasonsFor({ ...after, currentPlayerIndex: seat }, { ...before, currentPlayerIndex: seat }, estimateTurnsLeft(after))
    .filter(({ kind }) => kind === 'spell' || kind === 'tile' || kind === 'pair').slice(0, MOST_REASONS).map(reasonText);
};

// The turns that cost the most, in the order they were played.
export const keyTurns = (reviews: Review[]): Review[] => [...reviews]
  .filter(({ lesson }) => isKeyLesson(lesson))
  .sort((a, b) => b.lesson!.loss - a.lesson!.loss)
  .slice(0, MOST_KEY_TURNS)
  .sort((a, b) => a.step - b.step);
