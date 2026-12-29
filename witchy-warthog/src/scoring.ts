import type { GameState, Player } from './contexts/GameStateContext';
import type { Achievement } from './components/Achievements/achievementsData';

// VP values from the official Lizard Wizard rulebook:
// https://c.tabletopia.com/games/lizard-wizard/rules/lizardwizard-rulebook-tt/en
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
  achievements: number;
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

// GUESS: players tied for the most each get the bonus, as the rulebook does for dungeon items.
const mostOf = (key: 'towers' | 'wizards'): SpellEffect => (player, allPlayers) =>
  player[key].length === Math.max(...allPlayers.map(other => other[key].length)) ? 3 : 0;

// Keyed by the spell ids in cardLists/spells.ts.
// spell3 (Impostoro) is absent because it pays gold when cast. See impostoroGold.
const SPELL_EFFECTS: Record<string, SpellEffect> = {
  spell1: player => player.towers.length,
  spell2: player => 3 * countSchool([...player.wizards, ...player.familiars], 'Necromancy'),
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

export const IMPOSTORO_ID = 'spell3';

// "Gain 1 Gold / Card of a School of Magic of your choice." Gold is the only effect,
// so the school with the most cards is always the best choice and is picked for the player.
// GUESS: every owned card counts, including Impostoro itself and uncast spells.
export const impostoroGold = (player: Player) => largestSchoolCount(ownedCards(player));

export const scorePlayer = (player: Player, allPlayers: Player[]): ScoreBreakdown => {
  const castSpells = player.spells.filter(spell => spell.isCast);
  const towers = countBySchool(player.towers);
  const wizards = countBySchool(player.wizards);

  // Dungeon gold is already in resources.gold, so treasure cards score nothing more here.
  const score = {
    gold: player.resources.gold,
    pairs: scorePairs(player),
    matchedSpells: MATCHED_SPELL_VP * castSpells.filter(spell => wizards[spell.power.name] && towers[spell.power.name]).length,
    spellEffects: sum(castSpells.map(spell => SPELL_EFFECTS[spell.id]?.(player, allPlayers) ?? 0)),
    achievements: sum((player.achievements ?? []).map(achievement => achievement.points)),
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

export const calculateFinalScores = (state: GameState): FinalScore[] => {
  const ranked = rankScores(state.players.map(player => ({ player, score: scorePlayer(player, state.players) })));

  // Last Stand depends on who won, so it can only be awarded once the other scores are known.
  const lastStand = state.achievementsOnOffer.find(achievement => achievement.id === LAST_STAND_ID);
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
  resources.mandrake + resources.nightshade + resources.foxglove + resources.toadstool + resources.horn;

// Every achievement except Last Stand, which calculateFinalScores awards.
const ACHIEVEMENT_CONDITIONS: Record<string, (player: Player, state: GameState) => boolean> = {
  'achv-school-mastery': player => largestSchoolCount([...player.wizards, ...player.towers, ...player.spells]) >= 7,
  'achv-wizard-collector': player => player.wizards.length >= 6,
  'achv-tower-collector': player => player.towers.length >= 6,
  'achv-spells-cast': player => player.spells.filter(spell => spell.isCast).length >= 7,
  'achv-reagent-hoarder': player => totalReagents(player) >= 20,
  'achv-mana-reserve': player => player.resources.mana >= 50,
  'achv-gold-hoarder': player => player.resources.gold >= 30,
  'achv-dungeon-master': player => player.dungeonTreasures.length >= 3,
  'achv-familiar-friend': player => player.familiars.length >= 5,
  'achv-diverse-collector': player => Object.keys(countBySchool(ownedCards(player))).length >= 5,
  // GUESS: the tile gives no number. "Cards" is plural, so this asks for two.
  'achv-necromancer': player => countSchool(ownedCards(player), 'Necromancy') >= 2,
  'achv-resource-manager': player => player.reagentsConverted >= 30,
  // GUESS: "in hand" means spells that have not been cast yet.
  'achv-arcane-scholar': player => player.spells.filter(spell => !spell.isCast).length >= 8,
  // GUESS: "protecting you" means owning at least one tower, counting the turn it was built.
  'achv-defensive-lines': (player, state) =>
    player.towerBuiltOnTurns.length > 0 && state.turnNumber - player.towerBuiltOnTurns[0] + 1 >= 4,
  'achv-speedy-builder': ({ towerBuiltOnTurns }) =>
    towerBuiltOnTurns.some((turn, index) => index >= 3 && turn - towerBuiltOnTurns[index - 3] < 4),
  'achv_economic_power': player => player.goldEarnedThisTurn >= 10,
  'achv_spell_synergy': player => largestSchoolCount(player.spells.filter(spell => spell.isCast)) >= 3,
  'achv_family_business': player => largestSchoolCount(player.familiars) >= 3,
  'achv_versatile_wizard': player => Object.keys(countBySchool(player.wizards)).length >= 4,
};

// The rulebook lets a player take a tile on their turn once they meet it, so the first to qualify keeps it.
// Claiming never costs anything, so it happens automatically. Mutates the given state.
export const claimAchievements = (state: GameState, player: Player): Achievement[] => {
  const claimed = state.achievementsOnOffer.filter(
    achievement => ACHIEVEMENT_CONDITIONS[achievement.id]?.(player, state) ?? false,
  );
  player.achievements.push(...claimed);
  state.achievementsOnOffer = state.achievementsOnOffer.filter(achievement => !claimed.includes(achievement));
  return claimed;
};
