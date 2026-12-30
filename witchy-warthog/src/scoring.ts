import type { GameState, Player, Spell } from './contexts/GameStateContext';
import { REAGENTS } from './cardLists/reagents';
import { schools, WILD } from './cardLists/schools';
import { secretQuestVp } from './secretQuests';
import type { Achievement } from './components/Achievements/achievementsData';
import { isQueen, isTeamGame } from './team';

// Page numbers in this file refer to the official Lizard Wizard rulebook:
// https://gamers-hq.de/media/pdf/85/81/62/LizardWizard-Rulebook-na.pdf
// VP values are from page 15.
const MATCHED_PAIR_VP = 10;
const MIXED_PAIR_VP = 5;
const UNPAIRED_CARD_VP = 1;
const MATCHED_SPELL_VP = 5;

const LAST_STAND_ID = 'achv_last_stand';

export interface ScoreBreakdown {
  gold: number;
  pairs: number;
  matchedSpells: number;
  spellEffects: number;
  items: number;
  achievements: number;
  // Always 0 until the game is over, because the total would give the quest away.
  secretQuest: number;
  total: number;
}

export interface FinalScore {
  player: Player;
  score: ScoreBreakdown;
  rank: number;
}

interface SchoolCard {
  power: { name: string };
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const countBySchool = (cards: SchoolCard[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  cards.forEach(card => {
    counts[card.power.name] = (counts[card.power.name] ?? 0) + 1;
  });
  return counts;
};

export const largestSchoolCount = (cards: SchoolCard[]) => Math.max(0, ...Object.values(countBySchool(cards)));

export const ownedCards = (player: Player): SchoolCard[] =>
  [...player.wizards, ...player.towers, ...player.familiars, ...player.spells];

const countSchool = (cards: SchoolCard[], school: string) => countBySchool(cards)[school] ?? 0;

// Each wizard and each tower belongs to one pair at most. Pairing same-school cards first always scores highest.
const scorePairs = (player: Player) => {
  const wizards = countBySchool(player.wizards);
  const towers = countBySchool(player.towers);
  const matched = sum(Object.keys(wizards).map(school => Math.min(wizards[school], towers[school] ?? 0)));
  const wizardsLeft = player.wizards.length - matched;
  const towersLeft = player.towers.length - matched;
  const mixed = Math.min(wizardsLeft, towersLeft);
  const unpaired = Math.abs(wizardsLeft - towersLeft);
  return matched * MATCHED_PAIR_VP + mixed * MIXED_PAIR_VP + unpaired * UNPAIRED_CARD_VP;
};

type SpellEffect = (player: Player, allPlayers: Player[]) => number;

const perSchoolCard = (school: string): SpellEffect => player => countSchool(ownedCards(player), school);

// Page 15 scores "the most items (or tied for the most items)", so a tie counts as having the most.
const mostOf = (key: 'towers' | 'wizards'): SpellEffect => (player, allPlayers) =>
  player[key].length === Math.max(...allPlayers.map(other => other[key].length)) ? 3 : 0;

// Keyed by the effect names in cardLists/spells.ts.
const SPELL_EFFECTS: Record<string, SpellEffect> = {
  archMage: player => 3 * Object.keys(countBySchool(player.wizards)).length,
  controlUndead: player => 3 * (player.undead?.length ?? 0),
  hoardMana: player => Math.floor(player.resources.mana / 7),
  masterAlchemist: player => Math.floor(player.resources.gold / 2),
  orderOfTheWand: player => 2 * player.wizards.length,
  potentServant: player => player.familiars.length,
  pulsingTowers: player => player.towers.length,
  undying: player => 3 * countSchool([...player.wizards, ...player.familiars], 'Necromancy'),
};

// The homemade spells that came before the printed ones, so that games already under way can be finished.
// They have no effect name, only an id.
const OLD_SPELL_EFFECTS: Record<string, SpellEffect> = {
  spell1: SPELL_EFFECTS.pulsingTowers,
  spell2: SPELL_EFFECTS.undying,
  spell4: player => Math.floor(player.resources.mana / 10),
  spell5: perSchoolCard('Conjuring'),
  spell6: perSchoolCard('Alchemy'),
  spell7: perSchoolCard('Sorcery'),
  spell8: perSchoolCard('Enchantment'),
  spell9: perSchoolCard('Druidry'),
  spell10: perSchoolCard('Thaumaturgy'),
  spell11: player => 2 * player.familiars.length,
  spell12: player => 2 * player.wizards.length,
  spell13: player => Math.floor(player.resources.gold / 5),
  spell14: mostOf('towers'),
  spell15: mostOf('wizards'),
};

const isWild = (card: SchoolCard) => card.power.name === WILD.name;

const effectVp = (spell: Spell, player: Player, allPlayers: Player[]) =>
  (SPELL_EFFECTS[spell.effect] ?? OLD_SPELL_EFFECTS[spell.id])?.(player, allPlayers) ?? 0;

// A spell pays extra when its owner has a wizard and a tower of its school.
const isMatchedSpell = (spell: Spell, player: Player) => {
  const towers = countBySchool(player.towers);
  const wizards = countBySchool(player.wizards);
  return isWild(spell)
    ? Object.keys(wizards).some(school => towers[school])
    : Boolean(wizards[spell.power.name] && towers[spell.power.name]);
};

// Everything that one cast spell is worth to its owner.
export const spellVp = (spell: Spell, player: Player, allPlayers: Player[]) =>
  effectVp(spell, player, allPlayers) + (isMatchedSpell(spell, player) ? MATCHED_SPELL_VP : 0);

// What a familiar's Score power pays (page 12): 1 gold for each wizard, tower, spell and familiar of the school,
// whether or not the spells are cast. Powerful Helper adds 1 for each wizard and familiar.
export const familiarGold = (player: Player, school: string) => {
  const cards = ownedCards(player);
  const helped = player.spells.some(spell => spell.isCast && spell.effect === 'powerfulHelper');
  return countSchool(cards, school) + cards.filter(isWild).length +
    (helped ? countSchool([...player.wizards, ...player.familiars], school) : 0);
};

const MOST_ITEMS_VP = 10;
const SECOND_MOST_ITEMS_VP = 5;

// Page 15: dungeon items pay whoever has the most, and whoever has the second most. Ties all score.
const scoreItems = (player: Player, allPlayers: Player[]) => {
  const itemCount = ({ dungeonTreasures }: Player) => dungeonTreasures.filter(card => card.type === 'item').length;
  const mine = itemCount(player);
  if (mine === 0) return 0;
  const [most, second] = [...new Set(allPlayers.map(itemCount))].sort((a, b) => b - a);
  if (mine === most) return MOST_ITEMS_VP;
  return mine === second ? SECOND_MOST_ITEMS_VP : 0;
};

export const scorePlayer = (player: Player, allPlayers: Player[]): ScoreBreakdown => {
  const castSpells = player.spells.filter(spell => spell.isCast);

  // Dungeon gold is already in resources.gold, so treasure cards score nothing more here.
  const score = {
    gold: player.resources.gold,
    pairs: scorePairs(player),
    matchedSpells: MATCHED_SPELL_VP * castSpells.filter(spell => isMatchedSpell(spell, player)).length,
    spellEffects: sum(castSpells.map(spell => effectVp(spell, player, allPlayers))),
    items: scoreItems(player, allPlayers),
    achievements: sum((player.achievements ?? []).map(achievement => achievement.points)),
    secretQuest: 0,
  };
  return { ...score, total: sum(Object.values(score)) };
};

// Highest VP wins, and the most mana breaks a tie. Players still level after that share a rank.
const rankScores = (entries: { player: Player; score: ScoreBreakdown }[]): FinalScore[] => {
  const sorted = [...entries].sort(
    (a, b) => b.score.total - a.score.total || b.player.resources.mana - a.player.resources.mana,
  );
  return sorted.map(entry => ({
    ...entry,
    rank: 1 + sorted.findIndex(other =>
      other.score.total === entry.score.total && other.player.resources.mana === entry.player.resources.mana),
  }));
};

// The points of both sides, from the scores of each player.
export const pointsOf = (scores: { player: Player; score: ScoreBreakdown }[]) => {
  const points = (isHers: boolean) => sum(scores.filter(({ player }) => isQueen(player) === isHers).map(({ score }) => score.total));
  return { team: points(false), queen: points(true) };
};

// The points of both sides while a team game goes on. Secret quests stay out of it, or they wouldn't be secret.
export const sidePoints = (state: GameState) => pointsOf(state.players.map(player => ({ player, score: scorePlayer(player, state.players) })));

// Teammates win or lose together. A tie goes to them.
export const isTeamAhead = ({ team, queen }: ReturnType<typeof sidePoints>) => team >= queen;

const rankSides = (scores: FinalScore[]): FinalScore[] => {
  const teamWins = isTeamAhead(pointsOf(scores));
  return scores
    .map(entry => ({ ...entry, rank: isQueen(entry.player) === teamWins ? 2 : 1 }))
    .sort((a, b) => a.rank - b.rank || b.score.total - a.score.total);
};

// Only for a game that is over, because this counts secret quests.
export const calculateFinalScores = (state: GameState): FinalScore[] => {
  const ranked = rankScores(state.players.map(player => {
    const score = scorePlayer(player, state.players);
    const secretQuest = secretQuestVp(player);
    return { player, score: { ...score, secretQuest, total: score.total + secretQuest } };
  }));

  // Last Stand depends on who won, so it can only be awarded once the other scores are known.
  const lastStand = state.achievementsOnOffer.find(achievement => achievement.id === LAST_STAND_ID);
  if (isTeamGame(state)) return rankSides(ranked);
  if (!lastStand) return ranked;
  return ranked.map(entry => {
    if (entry.rank !== 1 || entry.player.resources.gold !== 0) return entry;
    return {
      ...entry,
      score: {
        ...entry.score,
        achievements: entry.score.achievements + lastStand.points,
        total: entry.score.total + lastStand.points,
      },
    };
  });
};

const totalReagents = ({ resources }: Player) =>
  sum(REAGENTS.map(reagent => resources[reagent]));

// The homemade tiles that came before the printed ones, so that games already under way can be finished.
// calculateFinalScores awards the last one, Last Stand.
const OLD_ACHIEVEMENT_CONDITIONS: Record<string, (player: Player) => boolean> = {
  'achv-school-mastery': player => largestSchoolCount([...player.wizards, ...player.towers, ...player.spells]) >= 7,
  'achv-wizard-collector': player => player.wizards.length >= 6,
  'achv-tower-collector': player => player.towers.length >= 6,
  'achv-spells-cast': player => player.spells.filter(spell => spell.isCast).length >= 7,
  'achv-reagent-hoarder': player => totalReagents(player) >= 20,
  'achv-mana-reserve': player => player.resources.mana >= 50,
  'achv-gold-hoarder': player => player.resources.gold >= 30,
  'achv-dungeon-master': player => player.dungeonTreasures.length >= 3,
  'achv-familiar-friend': player => player.familiars.length >= 7,
  'achv-diverse-collector': player => Object.keys(countBySchool(ownedCards(player))).length >= 5,
  'achv-necromancer': player => countSchool(ownedCards(player), 'Necromancy') >= 5,
  'achv-resource-manager': player => player.reagentsConverted >= 30,
  'achv-speedy-builder': ({ towerBuiltOnTurns }) =>
    towerBuiltOnTurns.some((turn, index) => index >= 3 && turn - towerBuiltOnTurns[index - 3] < 4),
  'achv_economic_power': player => player.goldEarnedThisTurn >= 10,
  'achv_spell_synergy': player => largestSchoolCount(player.spells.filter(spell => spell.isCast)) >= 3,
  'achv_family_business': player => largestSchoolCount(player.familiars) >= 3,
  'achv_versatile_wizard': player => Object.keys(countBySchool(player.wizards)).length >= 4,
};

// The publisher ruled that uncast spells don't count toward achievements: https://boardgamegeek.com/thread/2735192
const castSpellsOf = (player: Player) => player.spells.filter(spell => spell.isCast);

interface Goal {
  goal: number;
  count: (player: Player) => number;
}

// The printed tiles, by the ids in achievementsData.ts.
const ACHIEVEMENT_GOALS: Record<string, Goal> = {
  ...Object.fromEntries(schools.map(({ id, name }) => [`tile-school-${id}`, {
    goal: 5,
    count: (player: Player) => countSchool([...player.wizards, ...player.towers, ...player.familiars, ...castSpellsOf(player)], name),
  }])),
  ...Object.fromEntries(REAGENTS.map(reagent => [`tile-reagent-${reagent}`, {
    goal: 7, count: ({ resources }: Player) => resources[reagent],
  }])),
  'tile-wizards': { goal: 5, count: player => player.wizards.length },
  'tile-towers': { goal: 7, count: player => player.towers.length },
  'tile-familiars': { goal: 7, count: player => player.familiars.length },
  'tile-spells': { goal: 7, count: player => castSpellsOf(player).length },
  'tile-gold': { goal: 10, count: ({ resources }) => resources.gold },
  'tile-mana': { goal: 100, count: ({ resources }) => resources.mana },
};

// How far a player is toward a tile, from 0 to 1.
export const achievementProgress = (tile: Achievement, player: Player) => {
  const printed = ACHIEVEMENT_GOALS[tile.id];
  if (printed) return Math.min(1, printed.count(player) / printed.goal);
  return OLD_ACHIEVEMENT_CONDITIONS[tile.id]?.(player) ? 1 : 0;
};

// Page 14 lets a player take a tile on their turn once they meet it, so the first to qualify keeps it.
// Claiming never costs anything, so it happens automatically. Mutates the given state.
export const claimAchievements = (state: GameState, player: Player): Achievement[] => {
  const claimed = state.achievementsOnOffer.filter(
    achievement => achievementProgress(achievement, player) >= 1,
  );
  player.achievements.push(...claimed);
  state.achievementsOnOffer = state.achievementsOnOffer.filter(achievement => !claimed.includes(achievement));
  return claimed;
};
