import { turnIsDone, type GameState, type Player } from '../contexts/GameStateContext';
import { REAGENTS, REAGENT_LABELS } from '../cardLists/reagents';
import { scorePlayer, type ScoreBreakdown } from '../scoring';
import { secretQuestProgress } from '../secretQuests';
import { isInDungeon, promptFor, type FamiliarPowerId } from '../spellEffects';
import {
  estimateTurnsLeft, hideDecks, listLegalActions, lookAhead, rankAnswers, rankMoves, startNextTurn, tryMove, weighBid, weighMoves, winWizard,
  type AiAction, type Answer, type Outlook, type Plan,
} from './aiPlayer';
import { evaluate, expectedDungeonVp, worthOfDrawing, worthParts, type View } from './worth';

// What an expert would do in someone's place, and why. It sees only what that player can see, and changes nothing.
// All worth is in VP: the points on the table plus a guess at what the rest will turn into.

const EXPERT = 'expert';
const EXPERT_TURNS_AHEAD = 2;
// Less than this isn't worth mentioning.
const NOTABLE_VP = 0.4;

export interface Advice {
  move: AiAction;
  worth: number;
  // The position the move leads to, with the average in place of what can't be known.
  after: View;
  // For a wizard: the most that is worth bidding.
  limit?: number;
}

export type Weighed = ReturnType<typeof weighMoves>;

// Only for a turn that is open. This does all the slow work, so do it once and use it for both advising and rating.
export const weighTurn = (state: GameState): Weighed => weighMoves(state, listLegalActions(state), EXPERT);

// The best action of a turn. Null when the turn isn't open, such as once it is over or with a question to answer first.
export const adviseTurn = (state: GameState, weighed?: Weighed): Advice | null => {
  if (state.duel || state.pendingResearch || state.prompts?.length || state.gameEnded || turnIsDone(state)) return null;
  const { bestOther, targets, view, judge } = weighed ?? weighTurn(state);
  // Leaves out wizards that will probably cost more than they are worth.
  const target = targets.find(({ limit, price }) => limit >= price);
  if (!target) return bestOther ?? null;
  const after = winWizard(view, target.wizard, target.price);
  return {
    move: { ...target.move, payload: { ...target.move.payload, bidAmount: target.price } }, worth: judge(after), after, limit: target.limit,
  };
};

// How good any action of the turn is, on the same scale as adviseTurn. Null when it isn't possible.
export const rateMove = (state: GameState, move: AiAction, weighed?: Weighed): Advice | null => {
  const { view, outlook, turnsLeft, judge } = weighed ?? weighTurn(state);
  if (move.action === 'recruitWizard') {
    const wizard = view.wizardsOnOffer.find(({ id }) => id === move.payload.wizardId);
    if (!wizard) return null;
    // A low opening bid seldom wins, unless nobody else wants the wizard.
    const after = winWizard(view, wizard, Math.max(Number(move.payload.bidAmount) || 1, outlook.wizardPrices[wizard.id] ?? 1));
    return { move, worth: judge(after), after };
  }
  const plan = tryMove(view, move, outlook, turnsLeft - 1);
  return plan && { ...plan, worth: lookAhead(plan.after, plan.worth, turnsLeft > 1 ? EXPERT_TURNS_AHEAD - 1 : 0, turnsLeft - 1, outlook) };
};

// What an expert would do the turn after, if nobody gets in the way.
export const nextMove = (after: View, { outlook, turnsLeft }: Weighed): Plan | null => {
  if (turnsLeft <= 1) return null;
  const next = startNextTurn(after);
  return rankMoves(next, listLegalActions(next), 1, turnsLeft - 1, outlook)[0] ?? null;
};

const outlookOf = (state: GameState): Outlook => ({
  dungeonVp: expectedDungeonVp(state.players[state.currentPlayerIndex], state.dungeonDeck), wizardPrices: {},
});
const manaMinded = (state: GameState): View => ({ ...state, manaWeight: hideDecks(state, EXPERT).manaWeight });

// The answers to the open question, best first. Empty when there is none, or in the dungeon.
export const adviseAnswer = (state: GameState): Answer[] =>
  (isInDungeon(state) ? [] : rankAnswers(manaMinded(state), estimateTurnsLeft(state) - 1, outlookOf(state)));

// What an answer that the player gave is worth. Null when it can't be told.
export const rateAnswer = (state: GameState, payload: { choiceId?: string; spellIds?: string[]; reagents?: unknown }, answers = adviseAnswer(state)): number | null => {
  const question = promptFor(state);
  if (question?.prompt.kind !== 'cast') return answers.find(answer => JSON.stringify(answer.payload) === JSON.stringify(payload))?.worth ?? null;
  const spellIds = payload.spellIds ?? (payload.choiceId && payload.choiceId !== 'skip' ? [payload.choiceId] : []);
  // Each answer already counts on casting the rest as well, so the best of them tells.
  const worths = spellIds.map(id => answers.find(answer => answer.payload.choiceId === id)?.worth);
  if (spellIds.length === 0) return answers.find(answer => answer.payload.choiceId === 'skip')?.worth ?? null;
  return worths.some(worth => worth === undefined) ? null : Math.max(...worths as number[]);
};

// The spell on offer that is best to keep after a familiar's research.
export const adviseSpell = (state: GameState) => {
  const player = state.players[state.currentPlayerIndex];
  const turnsLeft = estimateTurnsLeft(state);
  const view = hideDecks(state, EXPERT);
  return state.spellsOnOffer.map(spell => {
    const after: View = { ...view, players: state.players.map(other => (other === player ? { ...player, spells: [...player.spells, { ...spell, isCast: false }] } : other)) };
    return { spell, worth: evaluate(after, turnsLeft), after };
  }).sort((a, b) => b.worth - a.worth);
};

// The VP that one more dungeon card adds on average. Below 0 it is time to leave.
export const adviseDungeon = (state: GameState) => worthOfDrawing(state.players[state.currentPlayerIndex], state.dungeonDeck);

// For the player who is up in a duel: the most to bid, and what winning at a price adds to losing.
export const adviseBid = (state: GameState) => {
  const weighed = weighBid(state, EXPERT);
  if (!weighed) return null;
  const { view, wizard, limit, alternative, judge } = weighed;
  return { wizard, limit, gainAt: (price: number) => judge(winWizard(view, wizard, price)) - alternative };
};

export type Reason =
  // Points on the table, and the row of the score sheet that most of them are in. Without one, they are an average, such as for a spell with a target.
  | { kind: 'score'; vp: number; from: keyof Omit<ScoreBreakdown, 'total'> | null }
  // A spell that gets closer to being cast, or one that pays for the rest of the game.
  | { kind: 'spell'; vp: number; name: string; id: string; isCast: boolean; isNew: boolean }
  | { kind: 'tile'; vp: number; title: string; id: string }
  | { kind: 'mana' | 'reagents'; vp: number; amount: number }
  // A wizard or tower that waits for its other half.
  | { kind: 'pair'; vp: number }
  | { kind: 'harvest'; vp: number }
  | { kind: 'quest'; vp: number; isMet: boolean };

const seatOf = (view: View): Player => view.players[view.currentPlayerIndex];
const cardsToPair = ({ wizards, towers }: Player) => wizards.length + towers.length;
const reagentsOf = ({ resources }: Player) => REAGENTS.reduce((sum, reagent) => sum + resources[reagent], 0);

const mainSource = (better: View, worse: View) => {
  const [good, bad] = [better, worse].map(view => scorePlayer(seatOf(view), view.players));
  const [[from, vp]] = (Object.keys(good) as (keyof ScoreBreakdown)[]).filter((key): key is keyof Omit<ScoreBreakdown, 'total'> => key !== 'total')
    .map(key => [key, good[key] - bad[key]] as const).sort((a, b) => b[1] - a[1]);
  return vp > (better.extraVp ?? 0) - (worse.extraVp ?? 0) ? from : null;
};

// Why one position is better than another, the biggest reason first.
export const reasonsFor = (better: View, worse: View, turnsLeft: number): Reason[] => {
  const [good, bad] = [worthParts(better, turnsLeft), worthParts(worse, turnsLeft)];
  const [mine, other] = [seatOf(better), seatOf(worse)];
  const spells: Reason[] = good.spells.flatMap(({ spell, worth }) => {
    const had = bad.spells.find(entry => entry.spell.id === spell.id);
    // Where it was cast already, being closer to that is no gain.
    if (had?.spell.isCast && !spell.isCast) return [];
    return { kind: 'spell', vp: worth - (had?.worth ?? 0), name: spell.name, id: spell.id, isCast: spell.isCast, isNew: !had } as Reason;
  });
  const tiles: Reason[] = good.tiles.map(({ tile, worth }) => ({
    kind: 'tile', vp: worth - (bad.tiles.find(entry => entry.tile.id === tile.id)?.worth ?? 0), title: tile.title, id: tile.id,
  }));
  const reasons: Reason[] = [
    { kind: 'score', vp: good.score - bad.score, from: mainSource(better, worse) },
    { kind: 'mana', vp: good.mana - bad.mana, amount: mine.resources.mana - other.resources.mana },
    { kind: 'reagents', vp: good.reagents - bad.reagents, amount: reagentsOf(mine) - reagentsOf(other) },
    // A pair that is already complete isn't something to set up.
    { kind: 'pair', vp: cardsToPair(mine) > cardsToPair(other) ? good.pairs - bad.pairs : 0 },
    { kind: 'harvest', vp: good.harvest - bad.harvest },
    { kind: 'quest', vp: good.quest - bad.quest, isMet: secretQuestProgress(mine) >= 1 },
    ...spells, ...tiles,
  ];
  return reasons.filter(({ vp }) => vp >= NOTABLE_VP).sort((a, b) => b.vp - a.vp);
};

const listed = (bundle: Partial<Record<string, number>> = {}) => {
  const parts = REAGENTS.filter(reagent => (bundle[reagent] ?? 0) > 0).map(reagent => `${bundle[reagent]} ${REAGENT_LABELS[reagent]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? 'reagents';
};

const POWERS: Record<FamiliarPowerId, string> = {
  scoreSchool: 'score its school', gatherResourcesAndCastSpells: 'gather and cast', newResearch: 'find new spells', enterDungeon: 'enter the dungeon',
};

// An action in words that go after "you could" or "an expert would". The state is the one it was made in.
export const moveText = (state: GameState, { action, payload }: AiAction): string => {
  const named = <T extends { id: string; name: string }>(cards: T[], id: unknown) => cards.find(card => card.id === id)?.name ?? 'a card';
  switch (action) {
    case 'gatherResources': return payload.take ? `gather ${listed(payload.take as Record<string, number>)}` : 'gather';
    case 'convertResourcesToMana': {
      if (payload.mix) return `turn ${listed(payload.mix as Record<string, number>)} into mana`;
      const sales = [payload, payload.second as typeof payload | undefined].filter(Boolean) as { resource: string; quantity: number }[];
      return `turn ${listed(Object.fromEntries(sales.map(({ resource, quantity }) => [resource, Number(quantity)])))} into mana`;
    }
    case 'recruitWizard': return `duel for ${named(state.wizardsOnOffer, payload.wizardId)}`;
    case 'researchSpell': return `research ${named(state.spellsOnOffer, payload.spellId)}${payload.castNow ? ' and cast it' : ''}`;
    case 'createTower': return `build ${named(state.towersOnOffer, payload.towerId)} with ${payload.paymentMethod === 'gold' ? 'gold' : 'reagents'}`;
    case 'summonFamiliar': return `summon ${named(state.familiarsOnOffer, payload.familiarId)} to ${POWERS[payload.action as FamiliarPowerId]}`;
    case 'enterDungeon': return 'enter the dungeon';
    default: return 'do something else';
  }
};

const signed = (amount: number, noun: string) => `${amount} more ${noun}`;

const SOURCES: Record<keyof Omit<ScoreBreakdown, 'total'>, string> = {
  gold: 'More gold',
  pairs: 'Better wizard and tower pairs',
  matchedSpells: 'A spell that matches a wizard and tower pair',
  spellEffects: 'Spells that score at the end',
  items: 'More dungeon items than the others',
  achievements: 'An achievement tile',
  secretQuest: 'Your secret quest',
};

// A reason as a short sentence.
export const reasonText = (reason: Reason): string => {
  switch (reason.kind) {
    case 'score': {
      const points = `about ${Math.max(1, Math.round(reason.vp))} more VP right away`;
      return reason.from ? `${SOURCES[reason.from]}, ${points}.` : `Worth ${points}.`;
    }
    case 'spell':
      if (reason.isCast) return `${reason.name} keeps paying off for the rest of the game.`;
      return reason.isNew ? `${reason.name} can bring in a lot once it is cast.` : `Closer to casting ${reason.name}.`;
    case 'tile': return `Closer to the ${reason.title} achievement.`;
    case 'mana': return reason.amount > 0 ? `Leaves ${signed(reason.amount, 'mana')} for the next turns.` : 'Saves mana for the next turns.';
    case 'reagents': return reason.amount > 0 ? `Leaves ${signed(reason.amount, reason.amount === 1 ? 'reagent' : 'reagents')} for the next turns.` : 'Leaves more valuable reagents.';
    case 'pair': return 'Sets up a wizard and tower pair.';
    case 'quest': return reason.isMet ? 'Completes your secret quest.' : 'Closer to your secret quest.';
    case 'harvest': return 'Another wizard means an extra reagent every time you gather.';
  }
};
