import type { Step } from './ai/stepAdvice';
import { reasonText, type Reason } from './ai/advice';
import { REAGENTS, REAGENT_LABELS, reagentBundle, type Reagent } from './cardLists/reagents';
import { SCHOOL_REAGENTS } from './cardLists/schools';
import { drawnHits, type GameState } from './contexts/GameStateContext';
import { duelWizard } from './duel';
import { bundleText, listed, POWER_ANSWERS, wordsFor } from './familiarHints';
import { callName } from './names';
import { hitsToDefeat } from './rules';
import { promptFor, type FamiliarPowerId } from './spellEffects';

// Learning mode: the next step in words, and why.
export interface Lesson {
  step: string;
  why: string;
  // What to light up, by its data-guide, in this order.
  lights: string[];
}

const REASONS_SHOWN = 2;

// Compared with doing nothing, more of something means that this turn brings it.
const reasonLine = (reason: Reason) => {
  if (reason.kind === 'mana' && reason.amount > 0) return `Brings you ${reason.amount} mana for wizards, spells and familiars.`;
  if (reason.kind === 'reagents' && reason.amount > 0) return `Brings you ${reason.amount} reagent${reason.amount === 1 ? '' : 's'} to cast, build or convert with.`;
  return reasonText(reason);
};

const turnReasons = (state: GameState, { advice: { move }, reasons }: Extract<Step, { kind: 'turn' }>) => {
  const lines = reasons.slice(0, REASONS_SHOWN).map(reasonLine);
  const { resource, spellId, mix } = move.payload;
  const spell = state.spellsOnOffer.find(({ id }) => id === spellId);
  if (spell) return [spell.description, ...lines.slice(0, 1)].join(' ');
  if (move.action === 'convertResourcesToMana' && !mix) {
    return [`${REAGENT_LABELS[resource as Reagent]} is at ${state.resources[resource as Reagent]} mana each now.`, ...lines].join(' ');
  }
  return lines.join(' ');
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const article = (word: string) => (/^[AEIOU]/.test(word) ? 'An' : 'A');
const ownCount = (cards: { power: { name: string } }[], school: string) => cards.filter(card => card.power.name === school).length;

const bidLesson = (state: GameState, amount: number | null): Lesson => {
  const wizard = duelWizard(state)!;
  const { highestBid, bidderId } = state.duel!;
  const player = state.players.find(({ id }) => id === bidderId)!;
  if (amount === null) {
    return { step: `Pass on ${wizard.name}.`, why: `Going over ${highestBid} mana costs you more than this wizard would bring you.`, lights: ['pass'] };
  }
  const school = wizard.power.name;
  const why = ownCount(player.towers, school) > ownCount(player.wizards, school)
    ? `${article(school)} ${school} wizard and your ${school} tower make a pair worth 10 VP.`
    : player.towers.length > player.wizards.length ? 'You have a tower without a wizard, and a pair is worth at least 5 VP.'
    : `${article(school)} ${school} wizard brings you 1 more ${REAGENT_LABELS[SCHOOL_REAGENTS[school]]} every time you gather.`;
  // The window starts at the lowest bid.
  return { step: `Bid ${amount} mana.`, why, lights: amount === highestBid + 1 ? ['confirm'] : [] };
};

const dungeonLesson = (state: GameState, draw: boolean): Lesson => {
  const player = state.players[state.currentPlayerIndex];
  const left = state.dungeonDeck.length;
  const hitsLeft = hitsToDefeat(player) - player.dungeonHits;
  const deadly = state.dungeonDeck.filter(card => drawnHits(player, card) >= hitsLeft).length;
  const odds = deadly === 0 ? 'None of the cards left can beat you yet.' : `${deadly} of the ${left} cards left would beat you.`;
  if (draw) return { step: player.dungeonDrawnThisExpedition.length === 0 ? 'Draw a card.' : 'Go deeper.', why: deadly === 0 ? odds : `The odds are still good. ${odds}`, lights: ['confirm'] };
  return { step: 'Leave the dungeon now.', why: left === 0 ? 'There is nothing left to find.' : `${odds} You would lose what you found.`, lights: ['dungeon-leave'] };
};

const startLesson = (state: GameState, reagents: Record<string, number>): Lesson => {
  const picked = REAGENTS.filter(reagent => reagents[reagent] > 0);
  const player = state.players[state.currentPlayerIndex];
  // A spell that one gather card can finish.
  const helped = state.spellsOnOffer.find(spell => picked.some(reagent => spell.cost[reagent] > 0) && player.resourceCards.some(card =>
    REAGENTS.every(reagent => spell.cost[reagent] <= reagents[reagent] + card.gather[reagent])));
  return {
    step: `Start with ${bundleText(reagentBundle(reagent => reagents[reagent]))}.`,
    why: helped ? `With these, one of your gather cards brings the rest of what ${helped.name} needs.` : 'They fit best with your gather cards and what is on offer.',
    lights: [...picked.map(reagent => `reagent-${reagent}`), 'confirm'],
  };
};

const chooseLesson = (state: GameState, { choiceId, reagents }: Extract<Step, { kind: 'choose' }>): Lesson => {
  const question = promptFor(state);
  if (reagents) {
    const amount = bundleText(reagents as never);
    if (question?.prompt.kind === 'storage') {
      return { step: `Put back ${amount}.`, why: state.players[state.currentPlayerIndex].spells.some(spell => !spell.isCast) ? 'Your spells need the others more, or they sell for more.' : 'The others sell for more.', lights: [] };
    }
    return { step: amount ? `Give up ${amount}.` : 'Give up nothing.', why: 'The rest is worth more to you if you keep it.', lights: [] };
  }
  const choice = question?.choices.find(({ id }) => id === choiceId);
  const lights = choice?.card ? [`card-${choice.card.card.id}`, 'confirm'] : [`choice-${choiceId}`, 'confirm'];
  if (question?.prompt.kind === 'familiar') {
    return { step: `${capital(POWER_ANSWERS[choiceId as FamiliarPowerId] ?? choice?.label ?? '')}.`, why: 'That brings you the most right now.', lights };
  }
  const victim = state.players.find((player, seat) => seat !== state.currentPlayerIndex && choiceId?.startsWith(player.id));
  return {
    step: `Choose ${choice?.label ?? 'this one'}.`,
    why: victim ? `Of everything you could pick, it changes the race with ${callName(victim)} the most in your favor.` : 'Of everything you could pick, it is worth the most to you.',
    lights,
  };
};

export const lessonFor = (state: GameState, step: Step): Lesson => {
  const { spells } = state.players[state.currentPlayerIndex];
  switch (step.kind) {
    case 'turn': {
      const { answer, nudge, lights } = wordsFor(state, step.advice);
      return { step: answer, why: turnReasons(state, step) || nudge, lights: [...lights, `action-${step.advice.move.action}`] };
    }
    case 'bid': return bidLesson(state, step.amount);
    case 'dungeon': return dungeonLesson(state, step.draw);
    case 'start': return startLesson(state, { ...step.reagents });
    case 'keepSpell': {
      const spell = state.spellsOnOffer.find(({ id }) => id === step.spellId)!;
      return { step: `Keep ${spell.name}.`, why: spell.description, lights: [`card-${spell.id}`, 'confirm'] };
    }
    case 'cast': {
      const cast = step.spellIds.flatMap(id => spells.filter(spell => spell.id === id));
      if (cast.length === 0) return { step: 'Don’t cast anything now.', why: 'Your reagents are worth more to you than the spell would be.', lights: ['choice-skip', 'confirm'] };
      return {
        step: `Cast ${listed(cast.map(({ name }) => name))}.`,
        why: cast.length === 1 ? cast[0].description : 'You can pay for them together, and it costs no extra action.',
        lights: [...cast.map(({ id }) => `card-${id}`), 'confirm'],
      };
    }
    default: return chooseLesson(state, step);
  }
};
