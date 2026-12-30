import type { Advice } from './ai/advice';
import { REAGENTS, REAGENT_LABELS, reagentBundle } from './cardLists/reagents';
import type { GameState, Player, ResourceOptions, Tower, Wizard } from './contexts/GameStateContext';
import type { CompanionId } from './profile/familiars';
import { RANKS, renownOf } from './profile/rewards';
import type { PlayerStats } from './profile/stats';
import { reagentTotal } from './rules';
import type { FamiliarPowerId } from './spellEffects';

// A familiar helps its wizard out until they reach this rank.
export const HINTS_UNTIL = RANKS.find(rank => rank.name === 'Bristleback Mage')!;

// Only against AI players. A hint would be unfair to people, and to everyone else who plays the daily challenge.
export const isHintGame = (state: GameState, roomCode: string | null) =>
  !roomCode && !state.daily && !state.isFirstGame && !state.isLearning && state.players.some(player => player.aiDifficulty);

// Players without an account have no stats, and are new here.
export const needsHints = (stats: PlayerStats | null) => stats === null || renownOf(stats) < HINTS_UNTIL.renown;

const VOICES: Record<CompanionId, string> = {
  cat: 'Mrrp.', fox: 'Yip!', owl: 'Hoo.', serpent: 'Sss.', deer: 'Snff.', wolf: 'Awoo.', phoenix: 'Fwoosh.', raven: 'Caw.',
};

export const OUTGROWN = 'You know these woods better than I do now.';

export interface Hint {
  // What to do and why, for a player who wants to work out the rest.
  nudge: string;
  // The whole move.
  answer: string;
  // What to light up with each, by its data-guide. The first one on screen gets the light.
  nudgeLights: string[];
  answerLights: string[];
}

export const listed = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export const bundleText = (bundle: ResourceOptions) =>
  listed(REAGENTS.filter(reagent => bundle[reagent] > 0).map(reagent => `${bundle[reagent]} ${REAGENT_LABELS[reagent]}`));

const activePlayer = (state: GameState) => state.players[state.currentPlayerIndex];

// Whether a card finds a partner of its own school, one of another school, or none.
const partnerFor = (school: string, others: (Wizard | Tower)[], own: (Wizard | Tower)[]) => {
  const count = (cards: (Wizard | Tower)[]) => cards.filter(card => card.power.name === school).length;
  if (count(others) > count(own)) return 'match';
  return others.length > own.length ? 'mixed' : 'none';
};

export const POWER_ANSWERS: Record<FamiliarPowerId, string> = {
  scoreSchool: 'have it score its school',
  gatherResourcesAndCastSpells: 'have it gather and cast',
  newResearch: 'have it find new spells',
  enterDungeon: 'take it into the dungeon',
};

const POWER_NUDGES: Record<FamiliarPowerId, string> = {
  scoreSchool: 'A friend of the right school would bring you gold.',
  gatherResourcesAndCastSpells: 'A friend with full paws could help you with your spells.',
  newResearch: 'I would like some company. And some new spells to read.',
  enterDungeon: 'I smell treasure below. Don’t go alone.',
};

const nameOf = (cards: { id: string; name: string }[], id: unknown) => cards.find(card => card.id === id)?.name ?? '';

const gatherWords = (state: GameState, player: Player, { cardId, take, bonus, swapHalves }: Record<string, any>) => {
  const uncast = player.spells.filter(spell => !spell.isCast);
  // The spell that this brings closest to being cast.
  const missing = (bundle: ResourceOptions, cost: ResourceOptions) => reagentTotal(reagentBundle(reagent => Math.max(0, cost[reagent] - bundle[reagent])));
  const held = reagentBundle(reagent => player.resources[reagent]);
  const then = reagentBundle(reagent => held[reagent] + (take?.[reagent] ?? 0));
  const [closest] = uncast
    .filter(spell => missing(then, spell.cost) < missing(held, spell.cost))
    .sort((a, b) => missing(then, a.cost) - missing(then, b.cost));
  const hasBloom = player.spells.some(spell => spell.isCast && spell.effect === 'bloom');
  return {
    nudge: closest
      ? missing(then, closest.cost) === 0 ? `You could cast ${closest.name} if you went foraging first.` : `${closest.name} still needs ingredients.`
      : 'The shelves look empty. Let’s go foraging.',
    answer: `Take ${bundleText(take)}${hasBloom && bonus ? `, and 1 more ${REAGENT_LABELS[bonus as keyof typeof REAGENT_LABELS]}` : ''}.${swapHalves ? ' Swap the halves of the card first.' : ''}`,
    lights: [`card-${cardId}`],
  };
};

const convertWords = (state: GameState, { mix, resource, quantity, second, transform }: Record<string, any>) => {
  if (mix) {
    return { nudge: 'You have more jars than you need. Mana would do you more good.', answer: `Trade in ${bundleText(mix)}, all in one mix.`, lights: ['convert-way-mix'] };
  }
  const label = (reagent: keyof typeof REAGENT_LABELS) => REAGENT_LABELS[reagent];
  const sold = listed([{ resource, quantity }, ...(second ? [second] : [])].map(sale => `${sale.quantity} ${label(sale.resource)}`));
  const best = Math.max(...REAGENTS.map(reagent => state.resources[reagent]));
  return {
    nudge: state.resources[resource as keyof ResourceOptions] === best && best > 1
      ? 'Something on your shelf fetches a very good price today.'
      : 'Some of those reagents would do you more good as mana.',
    answer: `${transform ? `Trade ${2 * transform.count} ${label(transform.from)} for ${transform.count} ${label(transform.to)}, then convert` : 'Convert'} ${sold}.`,
    // The window starts with all that the player has of it.
    lights: [`reagent-${resource}`, ...(!second && !transform && quantity === activePlayer(state).resources[resource as keyof ResourceOptions] ? ['confirm'] : [])],
  };
};

// Against one rival the opening bid is the only one. Otherwise start low.
const recruitWords = (state: GameState, player: Player, { wizardId, bidAmount: price }: Record<string, any>, limit = price) => {
  const isOnlyBid = state.players.length === 2;
  const bidAmount = isOnlyBid ? price : Math.ceil(price / 3);
  const wizard = state.wizardsOnOffer.find(card => card.id === wizardId)!;
  const partner = partnerFor(wizard.power.name, player.towers, player.wizards);
  return {
    nudge: partner === 'match' ? `One of your towers is waiting for a ${wizard.power.name} wizard.`
      : partner === 'mixed' ? 'You have a tower standing empty. Someone should live there.'
      : 'One of those wizards would be good company.',
    answer: `Duel for ${wizard.name}. ${isOnlyBid ? `Bid ${bidAmount} mana.` : `Open with ${bidAmount} mana, and stop at ${limit}.`}`,
    lights: [`card-${wizardId}`, ...(bidAmount === 1 ? ['confirm'] : [])],
  };
};

const buildWords = (state: GameState, player: Player, { towerId, paymentMethod }: Record<string, any>) => {
  const tower = state.towersOnOffer.find(card => card.id === towerId)!;
  const partner = partnerFor(tower.power.name, player.wizards, player.towers);
  return {
    nudge: partner === 'match' ? `Your ${tower.power.name} wizard would love a tower of their own school.`
      : partner === 'mixed' ? 'One of your wizards has no roof over their hat.'
      : 'Somewhere to put things would be nice.',
    answer: `Build ${tower.name}, and pay with ${paymentMethod === 'gold' ? 'gold' : 'reagents'}.`,
    lights: [`card-${towerId}`, `pay-${paymentMethod}`, 'confirm'],
  };
};

// What to do, a reason for it, and what to light up, in this order.
export const wordsFor = (state: GameState, { move: { action, payload }, limit }: Pick<Advice, 'move' | 'limit'>): { nudge: string; answer: string; lights: string[] } => {
  const player = activePlayer(state);
  switch (action) {
    case 'gatherResources': return gatherWords(state, player, payload);
    case 'convertResourcesToMana': return convertWords(state, payload);
    case 'recruitWizard': return recruitWords(state, player, payload, limit);
    case 'createTower': return buildWords(state, player, payload);
    case 'researchSpell': return {
      nudge: payload.castNow ? 'There is a spell over there that you could cast right now.' : 'One of those spells would suit you.',
      answer: `Research ${nameOf(state.spellsOnOffer, payload.spellId)}, and ${payload.castNow ? 'cast it right away' : 'keep it for later'}.`,
      lights: [`card-${payload.spellId}`, ...(payload.castNow ? ['confirm'] : [])],
    };
    case 'summonFamiliar': {
      const power = payload.action as FamiliarPowerId;
      return {
        nudge: POWER_NUDGES[power],
        answer: `Summon ${nameOf(state.familiarsOnOffer, payload.familiarId)}, and ${POWER_ANSWERS[power]}.`,
        lights: [`card-${payload.familiarId}`, `power-${power}`, 'confirm'],
      };
    }
    default: return { nudge: 'I smell treasure below.', answer: 'Go down into the dungeon.', lights: [] };
  }
};

// Puts a move in the words of a familiar.
export const hintFor = (state: GameState, advice: Pick<Advice, 'move' | 'limit' | 'after'>, voice: CompanionId): Hint => {
  const { move, after } = advice;
  const { nudge, answer, lights } = wordsFor(state, advice);
  const claimed = activePlayer(after).achievements.slice(activePlayer(state).achievements.length);
  const action = `action-${move.action}`;
  return {
    nudge: `${VOICES[voice]} ${claimed.length > 0 ? `The tile for ${claimed[0].title} is within reach.` : nudge}`,
    answer,
    nudgeLights: [action],
    answerLights: [...lights, action],
  };
};
