import type { AiAction } from '../ai/aiPlayer';
import { finishAiAction, playAiStep } from '../ai/aiPlayer';
import { achievementsPool } from '../components/Achievements/achievementsData';
import { dungeonCards } from '../cardLists/dungeon';
import { allFamiliars } from '../cardLists/familiars';
import { noReagents, type ReagentBundle } from '../cardLists/reagents';
import { resourceDeck } from '../cardLists/resources';
import { schoolNamed } from '../cardLists/schools';
import { allSpells } from '../cardLists/spells';
import { allTowers } from '../cardLists/towers';
import { allWizards } from '../cardLists/wizards';
import { applyPlayerAction, buildInitialGameState, SOLO_PLAYER_ID, type GameState } from '../contexts/GameStateContext';
import type { ActionType } from '../components/PlayerActions/actions';

// A short game against one friendly rival for people who have never played. The decks are stacked, so that each of the
// player's six turns uses another action, and each one pays for the next. The rules are the real ones, except that the
// decks are small. The tests play it through, so they notice when a change to the rules or the cards breaks it.

const RIVAL = 'Pip Thistledown';
const KINGDOM = 'The Emerald Enclave';
// Every card for the player is of this school, so that they all score together.
const SCHOOL = 'Druidry';

const pick = <T extends { id: string }>(cards: T[], isIt: (card: T) => boolean): T => {
  const card = cards.find(isIt);
  if (!card) throw new Error('A card of the first game is missing.');
  return card;
};
const byId = <T extends { id: string }>(cards: T[], id: string) => pick(cards, card => card.id === id);
const ofSchool = <T extends { id: string; cost: number; power: { name: string } }>(cards: T[], school: string, cost: number) =>
  pick(cards, card => card.power.name === school && card.cost === cost);
const reagents = (some: Partial<ReagentBundle>): ReagentBundle => ({ ...noReagents(), ...some });
const spell = (effect: string) => pick(allSpells, card => card.effect === effect);

const PLAYER_GATHERS = byId(resourceDeck, 'gather31'); // 2 Toadstool, Horn and Foxglove. Horn goes up.
const PIP_GATHERS = [
  byId(resourceDeck, 'gather8'), // Foxglove, Mandrake, Toadstool and Nightshade. Horn goes up twice.
  byId(resourceDeck, 'gather11'), // Foxglove, Sulphur and Toadstool. Horn goes up.
  byId(resourceDeck, 'gather15'),
];
const PLAYER_SPELL = spell('potentServant');
const PIP_SPELL = spell('orderOfTheWand');
const PLAYER_FAMILIAR = ofSchool(allFamiliars, SCHOOL, 15);
const PIP_FAMILIAR = ofSchool(allFamiliars, 'Enchantment', 10);
const PLAYER_WIZARD = { ...pick(allWizards, card => card.name === 'Dragon Druid'), power: schoolNamed(SCHOOL) };
const PLAYER_TOWER = ofSchool(allTowers, SCHOOL, 3);
const PIP_TOWER = ofSchool(allTowers, 'Sorcery', 2);
const DUNGEON = ['dungeon-gold-2-1', 'dungeon-gold-1-1', 'dungeon-goblin'];

const without = <T extends { id: string }>(cards: T[], ...taken: { id: string }[]) =>
  cards.filter(card => !taken.some(({ id }) => id === card.id));

export const buildFirstGame = (displayName?: string): GameState => {
  const state = buildInitialGameState([
    { uid: SOLO_PLAYER_ID, name: KINGDOM, displayName },
    { uid: 'ai-1', name: RIVAL, aiDifficulty: 'medium' },
  ]);
  const [player, pip] = state.players;
  const gatherCards = without(resourceDeck, PLAYER_GATHERS, ...PIP_GATHERS);
  const spells = without(allSpells, PLAYER_SPELL, PIP_SPELL);
  const familiars = without(allFamiliars, PLAYER_FAMILIAR, PIP_FAMILIAR);
  const wizards = without(allWizards, PLAYER_WIZARD).filter(({ power }) => power.name !== SCHOOL);
  // Cards are drawn from the end.
  const dungeon = DUNGEON.map(id => byId(dungeonCards, id));
  return {
    ...state,
    isFirstGame: true,
    players: [
      {
        ...player,
        resources: { ...player.resources, ...reagents({ toadstool: 1, horn: 1 }) },
        resourceCards: [gatherCards[0], PLAYER_GATHERS, gatherCards[1]],
      },
      {
        ...pip,
        resources: { ...pip.resources, ...reagents({ mandrake: 1, nightshade: 1 }) },
        resourceCards: PIP_GATHERS,
      },
    ],
    resourceDeck: gatherCards.slice(2),
    // The last tower ends the game.
    towersOnOffer: [PIP_TOWER],
    towerDeck: [PLAYER_TOWER],
    wizardsOnOffer: [wizards[0], PLAYER_WIZARD],
    wizardDeck: wizards.slice(1, 9),
    familiarsOnOffer: [PIP_FAMILIAR, PLAYER_FAMILIAR],
    familiarDeck: familiars.slice(-9),
    spellsOnOffer: [PIP_SPELL, spells[0], PLAYER_SPELL, spells[1]],
    spellDeck: spells.slice(2),
    dungeonDeck: [...without(dungeonCards, ...dungeon), ...[...dungeon].reverse()],
    // Out of reach in six turns.
    achievementsOnOffer: ['tile-wizards', 'tile-familiars', 'tile-spells', 'tile-mana'].map(id => byId(achievementsPool, id)),
    prompts: [],
  };
};

// What Pip does in each round. One of every kind of turn, and nothing that takes a card the player needs.
const PIP_TURNS: AiAction[] = [
  { action: 'gatherResources', payload: { cardId: PIP_GATHERS[0].id, take: reagents({ foxglove: 1, mandrake: 1, nightshade: 1 }) } },
  { action: 'gatherResources', payload: { cardId: PIP_GATHERS[1].id } },
  { action: 'researchSpell', payload: { spellId: PIP_SPELL.id } },
  { action: 'summonFamiliar', payload: { familiarId: PIP_FAMILIAR.id, action: 'scoreSchool' } },
  { action: 'createTower', payload: { towerId: PIP_TOWER.id, paymentMethod: 'reagents' } },
  { action: 'gatherResources', payload: { cardId: PIP_GATHERS[2].id } },
];

export const playFirstGameStep = (state: GameState): GameState => {
  const pip = state.players[state.currentPlayerIndex];
  const move = PIP_TURNS[state.turnNumber - 1];
  if (!move || state.duel || !pip.aiDifficulty) return playAiStep(state);
  const { nextState, result } = applyPlayerAction(state, pip.id, move.action, move.payload);
  return result.ok ? finishAiAction(nextState, result.message) : playAiStep(state);
};

// Something to press inside an action's window, by its data-guide.
export interface Pick {
  key: string;
  // For a button that has to be pressed until its data-count gets this high.
  until?: number;
  line?: string;
}

export interface Lesson {
  action: ActionType;
  // What the warthog says before the window is open, and once everything in it has been picked.
  line: string;
  picks: Pick[];
  confirmLine?: string;
}

// What the player does in each round.
export const LESSONS: Lesson[] = [
  {
    action: 'gatherResources',
    line: 'Welcome to the coven! First, ingredients.',
    picks: [
      { key: `card-${PLAYER_GATHERS.id}`, line: 'Ooh, toadstools. Trust me.' },
      { key: 'more-toadstool', until: 2, line: 'Two toadstools…' },
      { key: 'more-horn', until: 1, line: '…and a horn for later.' },
    ],
    confirmLine: 'Into the sack!',
  },
  {
    action: 'researchSpell',
    line: 'Three toadstools! That smells like a spell.',
    picks: [{ key: `card-${PLAYER_SPELL.id}`, line: 'This one eats toadstools.' }],
    confirmLine: 'Say it with a snort!',
  },
  {
    action: 'summonFamiliar',
    line: 'Every witch needs a friend with teeth.',
    picks: [
      { key: `card-${PLAYER_FAMILIAR.id}`, line: 'Good dog. Druidry, like your spell.' },
      { key: 'power-enterDungeon', line: 'I smell gold down there.' },
    ],
    confirmLine: 'Off you go!',
  },
  {
    action: 'convertResourcesToMana',
    line: 'Out of mana? Horn sells for 5 today.',
    picks: [{ key: 'reagent-horn', line: 'Pip drove the price up. Thanks, Pip!' }],
    confirmLine: 'Sold!',
  },
  {
    action: 'recruitWizard',
    line: 'Now hire some help.',
    picks: [
      { key: `card-${PLAYER_WIZARD.id}`, line: 'A Druidry dragon. Just your type.' },
      { key: 'more', until: 5, line: 'Pip has 5 mana. Bid 5 and win!' },
    ],
    confirmLine: 'Pip looks nervous. Do it!',
  },
  {
    action: 'createTower',
    line: 'A Druidry tower for your Druidry wizard! A matching pair is worth 10 points.',
    picks: [],
    confirmLine: 'The last tower. That ends the game!',
  },
];

export const dungeonLine = (cardsDrawn: number, hits: number) =>
  hits > 0 ? 'Ouch! One more bite and you drop it all. Run!' : ['Go on. What could go wrong?', 'Gold! Deeper!'][cardsDrawn] ?? 'More, more!';
