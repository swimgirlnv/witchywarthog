import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { achievementsPool } from './components/Achievements/achievementsData';
import { REAGENTS, noReagents, reagentBundle } from './cardLists/reagents';
import { allSpells } from './cardLists/spells';
import {
  applyPlayerAction,
  buildInitialGameState,
  endDungeonExpeditionState,
  endTurnState,
  type GameState,
  type Player,
} from './contexts/GameStateContext';
import { calculateFinalScores, claimAchievements, scorePlayer } from './scoring';

const SCHOOLS = ['Conjuring', 'Sorcery', 'Alchemy', 'Enchantment', 'Druidry', 'Thaumaturgy', 'Necromancy'];
const free = noReagents();
const power = (name: string) => ({ id: name.toLowerCase(), name, description: '', image: '' });

let nextId = 0;
const card = (school: string) => ({
  id: `card${(nextId += 1)}`, name: school, description: '', image: '', power: power(school),
  cost: 0, reagentCost: { ...free }, gather: { ...free },
});
const cards = (...schools: string[]) => schools.map(card);
const spell = (effect: string, isCast = true, school?: string) => {
  const printed = allSpells.find(candidate => candidate.effect === effect)!;
  return { ...printed, power: school ? power(school) : printed.power, isCast, cost: { ...free } };
};
// A spell that scores nothing by itself.
const blank = (school: string, isCast = true) => ({ ...spell('haste', isCast, school), id: `blank${(nextId += 1)}` });

const newGame = (tiles: string[] = [], playerCount = 2) => {
  const state = buildInitialGameState(Array.from({ length: playerCount }, (_, i) => ({ uid: `p${i + 1}`, name: `P${i + 1}` })));
  state.achievementsOnOffer = achievementsPool.filter(tile => tiles.includes(tile.id));
  state.players.forEach(player => { player.resources.mana = 0; });
  return state;
};
const scoreOf = (changes: Partial<Player>) => {
  const state = newGame();
  Object.assign(state.players[0], changes);
  return scorePlayer(state.players[0], state.players);
};

describe('wizard and tower pairs', () => {
  it('uses each card in one pair only', () => {
    expect(scoreOf({ wizards: cards('Druidry', 'Druidry'), towers: cards('Druidry', 'Druidry') }).pairs).toBe(20);
  });

  it('scores matched, mixed and unpaired cards', () => {
    expect(scoreOf({
      wizards: cards('Druidry', 'Alchemy', 'Sorcery', 'Sorcery'), towers: cards('Conjuring', 'Druidry'),
    }).pairs).toBe(10 + 5 + 1 + 1);
    expect(scoreOf({ towers: cards('Alchemy', 'Alchemy') }).pairs).toBe(2);
  });

  it('reaches the 43 VP of the rulebook example', () => {
    const score = scoreOf({
      wizards: cards('Druidry', 'Alchemy', 'Sorcery'),
      towers: cards('Druidry', 'Alchemy', 'Conjuring', 'Conjuring', 'Conjuring', 'Conjuring'),
      spells: [blank('Druidry'), blank('Druidry'), blank('Druidry'), blank('Sorcery'), blank('Druidry', false)],
    });
    expect(score.pairs + score.matchedSpells).toBe(5 + 20 + 3 + 15);
  });
});

describe('spells that score at the end', () => {
  const effect = (name: string, changes: Partial<Player>, isCast = true) =>
    scoreOf({ ...changes, spells: [spell(name, isCast)] }).spellEffects;
  const resources = { ...free, mana: 27, gold: 13 };
  const everything = { wizards: cards(...SCHOOLS), towers: cards(...SCHOOLS), familiars: cards(...SCHOOLS), resources };

  it.each([
    ['archMage', 21], ['hoardMana', 3], ['masterAlchemist', 6], ['orderOfTheWand', 14], ['potentServant', 7], ['pulsingTowers', 7], ['undying', 6],
  ])('%s', (name, points) => {
    expect(effect(name, everything)).toBe(points);
    expect(effect(name, everything, false)).toBe(0);
  });

  it('scores nothing for the other spells, whose effects happen during the game', () => {
    const scoring = ['archMage', 'hoardMana', 'masterAlchemist', 'orderOfTheWand', 'potentServant', 'pulsingTowers', 'undying'];
    allSpells.filter(({ effect: name }) => !scoring.includes(name)).forEach(({ effect: name }) => expect(effect(name, everything)).toBe(0));
  });

  it('counts each kept undead for Control Undead', () => {
    const undead = [1, 2].map(id => ({ id: `u${id}`, type: 'monster' as const, description: '', image: '' }));
    expect(effect('controlUndead', { undead })).toBe(6);
  });

  it('counts each wizard school once for Arch-Mage, and only Necromancy cards for Undying', () => {
    expect(effect('archMage', { wizards: cards('Druidry', 'Druidry', 'Alchemy') })).toBe(6);
    expect(effect('undying', { wizards: cards('Necromancy', 'Alchemy'), towers: cards('Necromancy') })).toBe(3);
  });

  it('matches the wild Arch-Mage with any pair', () => {
    expect(scoreOf({ wizards: cards('Druidry'), towers: cards('Druidry'), spells: [spell('archMage')] }).matchedSpells).toBe(5);
    expect(scoreOf({ wizards: cards('Druidry'), towers: cards('Alchemy'), spells: [spell('archMage')] }).matchedSpells).toBe(0);
  });

  it('still scores the homemade spells of games started before the real ones', () => {
    const old = { ...blank('Sorcery'), id: 'spell12', effect: '' };
    expect(scoreOf({ wizards: cards('Druidry', 'Druidry'), spells: [old] }).spellEffects).toBe(4);
  });
});

describe('dungeon items', () => {
  it('pay 10 VP for the most, 5 for the second most, and pay ties in full', () => {
    const itemScores = (...counts: number[]) => {
      const state = newGame([], counts.length);
      state.players.forEach((player, seat) => {
        player.dungeonTreasures = Array.from({ length: counts[seat] }, (_, i) => ({ id: `${seat}-${i}`, type: 'item', description: '', image: '' }));
      });
      return state.players.map(player => scorePlayer(player, state.players).items);
    };
    expect(itemScores(3, 2, 1)).toEqual([10, 5, 0]);
    expect(itemScores(2, 2, 1)).toEqual([10, 10, 5]);
    expect(itemScores(1, 0, 0)).toEqual([10, 0, 0]);
  });
});

describe('dungeon treasure', () => {
  it('counts once', () => {
    const state = newGame();
    state.prompts = [{ kind: 'dungeon' }];
    state.players[0].dungeonDrawnThisExpedition = [
      { id: 't1', type: 'treasure', description: '', image: '', value: 5 },
      { id: 't2', type: 'treasure', description: '', image: '', value: 4 },
    ];
    const [player] = endDungeonExpeditionState(state, 'p1').players;
    expect(player.dungeonTreasures).toHaveLength(2);
    expect(scorePlayer(player, [player]).total).toBe(9);
  });
});

describe('achievements', () => {
  const resources = { ...free, mana: 0, gold: 0 };
  // Tile id, a player who just misses it, and a player who just meets it.
  const cases: [string, Partial<Player>, Partial<Player>][] = [
    ...SCHOOLS.map((school): [string, Partial<Player>, Partial<Player>] => {
      const four = { wizards: cards(school, school), towers: cards(school), familiars: cards(school) };
      return [`tile-school-${school.toLowerCase()}`, { ...four, spells: [blank(school, false), spell('archMage')] }, { ...four, spells: [blank(school)] }];
    }),
    ...REAGENTS.map((reagent): [string, Partial<Player>, Partial<Player>] => [
      `tile-reagent-${reagent}`,
      { resources: { ...resources, ...reagentBundle(other => (other === reagent ? 6 : 9)) } },
      { resources: { ...resources, [reagent]: 7 } },
    ]),
    ['tile-wizards', { wizards: cards(...SCHOOLS.slice(0, 4)) }, { wizards: cards(...SCHOOLS.slice(0, 5)) }],
    ['tile-towers', { towers: cards(...SCHOOLS.slice(0, 6)) }, { towers: cards(...SCHOOLS) }],
    ['tile-familiars', { familiars: cards(...SCHOOLS.slice(0, 6)) }, { familiars: cards(...SCHOOLS) }],
    ['tile-spells', { spells: [...SCHOOLS.slice(1).map(s => blank(s)), blank('Druidry', false)] }, { spells: SCHOOLS.map(s => blank(s)) }],
    ['tile-gold', { resources: { ...resources, gold: 9 } }, { resources: { ...resources, gold: 10 } }],
    ['tile-mana', { resources: { ...resources, mana: 99 } }, { resources: { ...resources, mana: 100 } }],
  ];

  it('covers all 20 printed tiles, worth 10 VP each', () => {
    expect(achievementsPool).toHaveLength(20);
    expect(cases.map(([id]) => id).sort()).toEqual(achievementsPool.map(({ id }) => id).sort());
    expect(achievementsPool.every(({ points }) => points === 10)).toBe(true);
    expect(buildInitialGameState([]).achievementsOnOffer).toHaveLength(4);
  });

  const claim = (state: GameState, changes: Partial<Player>) => {
    Object.assign(state.players[0], changes);
    return claimAchievements(state, state.players[0]).length;
  };

  it.each(cases)('%s', (id, misses, meets) => {
    expect(claim(newGame([id]), misses)).toBe(0);
    expect(claim(newGame([id]), meets)).toBe(1);
  });

  it('still awards the homemade tiles of games started before the printed ones', () => {
    const old = () => ({ ...newGame(), achievementsOnOffer: [{ id: 'achv-wizard-collector', title: 'Wizard Collector', description: '', points: 10 }] });
    expect(claim(old(), { wizards: cards(...SCHOOLS.slice(0, 5)) })).toBe(0);
    expect(claim(old(), { wizards: cards(...SCHOOLS.slice(0, 6)) })).toBe(1);
  });

  it('gives a tile to the first player who meets it, once, for 10 VP', () => {
    const state = newGame(['tile-mana']);
    state.players.forEach(player => { player.resources.mana = 100; });
    const gather = (current: typeof state, id: string) =>
      applyPlayerAction(current, id, 'gatherResources', { cardId: current.players.find(player => player.id === id)!.resourceCards[0].id });
    const first = gather(state, 'p1');
    expect(first.result.message).toContain('Achievement claimed: 100 Mana');
    const second = gather(endTurnState(first.nextState), 'p2').nextState;
    expect(second.players.map(player => scorePlayer(player, second.players).achievements)).toEqual([10, 0]);
    expect(second.achievementsOnOffer).toHaveLength(0);
    expect(state.achievementsOnOffer).toHaveLength(1);
  });

  it('gives a tile that was met between turns before the action spends what it takes', () => {
    const state = newGame(['tile-mana']);
    state.players[0].resources.mana = 100;
    const research = { ...state, spellsOnOffer: [{ ...allSpells[0], id: 'wanted' }] };
    const { nextState, result } = applyPlayerAction(research, 'p1', 'researchSpell', { spellId: 'wanted' });
    expect(nextState.players[0].resources.mana).toBe(95);
    expect(nextState.players[0].achievements).toHaveLength(1);
    expect(result.message).toContain('Achievement claimed: 100 Mana');
    // Nor does a bid lose it, and a refused move changes nothing.
    const [wizard] = state.wizardsOnOffer;
    expect(applyPlayerAction(state, 'p1', 'recruitWizard', { wizardId: wizard.id, bidAmount: 50 }).nextState.players[0].achievements).toHaveLength(1);
    expect(applyPlayerAction(state, 'p1', 'recruitWizard', { wizardId: wizard.id, bidAmount: 101 }).nextState).toBe(state);
    expect(state.players[0].achievements).toHaveLength(0);
  });

  it('tracks conversions, tower turns and gold earned this turn during play', () => {
    let state = newGame();
    state.players[0].resources.horn = 3;
    state = applyPlayerAction(state, 'p1', 'convertResourcesToMana', { resource: 'horn', quantity: 3 }).nextState;
    state = applyPlayerAction({ ...state, hasActed: false, towersOnOffer: cards('Druidry') }, 'p1', 'createTower', { towerId: `card${nextId}`, paymentMethod: 'gold' }).nextState;
    const familiars = cards('Druidry');
    state = applyPlayerAction({ ...state, hasActed: false, familiarsOnOffer: familiars }, 'p1', 'summonFamiliar', { familiarId: familiars[0].id, action: 'scoreSchool' }).nextState;
    expect(state.players[0]).toMatchObject({ reagentsConverted: 3, towerBuiltOnTurns: [1] });
    expect(state.players[0].goldEarnedThisTurn).toBe(state.players[0].resources.gold);
    expect(endTurnState(state).players[0].goldEarnedThisTurn).toBe(0);
  });

  it('keeps working in a room saved before achievements were scored', () => {
    const state = newGame(['tile-mana']);
    const old = state.players[0] as Partial<Player>;
    delete old.achievements;
    delete old.reagentsConverted;
    delete old.goldEarnedThisTurn;
    delete old.towerBuiltOnTurns;
    expect(scorePlayer(state.players[0], state.players).total).toBe(0);
    state.players[0].resources.mana = 100;
    const { nextState } = applyPlayerAction(state, 'p1', 'gatherResources', { cardId: state.players[0].resourceCards[0].id });
    expect(nextState.players[0].achievements).toHaveLength(1);
  });
});

describe('final ranking', () => {
  it('breaks ties with mana, and shares the rank when mana is level too', () => {
    const state = newGame([], 3);
    state.players.forEach((player, i) => { player.resources.gold = 5; player.resources.mana = [1, 9, 1][i]; });
    expect(calculateFinalScores(state).map(({ player, rank }) => [player.id, rank])).toEqual([['p2', 1], ['p1', 2], ['p3', 2]]);
  });

  it('gives Last Stand only to a winner with no gold', () => {
    const state = newGame();
    state.achievementsOnOffer = [{ id: 'achv_last_stand', title: 'Last Stand', description: '', points: 10 }];
    state.players[0].wizards = cards('Druidry');
    expect(calculateFinalScores(state).map(({ score }) => score.total)).toEqual([11, 0]);
    state.players[1].resources.gold = 5;
    expect(calculateFinalScores(state).map(({ score }) => score.total)).toEqual([5, 1]);
  });
});

describe('game end', () => {
  const summonLast = (state: ReturnType<typeof newGame>, playerId: string) => {
    state.familiarDeck = [];
    state.familiarsOnOffer = cards('Druidry');
    return applyPlayerAction(state, playerId, 'summonFamiliar', { familiarId: state.familiarsOnOffer[0].id, action: 'scoreSchool' }).nextState;
  };

  it('finishes the round after the last card is taken', () => {
    const taken = summonLast(newGame(), 'p1');
    expect(taken.players[0].resources.gold).toBe(1);
    expect(taken.gameEnded).toBe(false);
    const secondTurn = endTurnState(taken);
    expect(secondTurn.gameEnded).toBe(false);
    expect(endTurnState(secondTurn).gameEnded).toBe(true);
  });

  it('ends straight after the last player of the round takes the last card', () => {
    expect(endTurnState(summonLast(endTurnState(newGame()), 'p2')).gameEnded).toBe(true);
  });

  it('keeps going while face-up cards remain', () => {
    const state = newGame([], 1);
    state.wizardDeck = [];
    expect(endTurnState(state).gameEnded).toBe(false);
  });

  const research = (state: ReturnType<typeof newGame>) => {
    state.familiarsOnOffer = cards('Druidry');
    return applyPlayerAction(state, 'p1', 'summonFamiliar', { familiarId: state.familiarsOnOffer[0].id, action: 'newResearch' });
  };

  it('puts the old spell offer on the bottom of the deck for new research', () => {
    const state = newGame();
    const oldOffer = state.spellsOnOffer.map(({ id }) => id);
    const { nextState } = research(state);
    expect(nextState.spellDeck.slice(0, 4).map(({ id }) => id)).toEqual(oldOffer);
    expect(nextState.spellDeck.length + nextState.spellsOnOffer.length).toBe(65);
    expect(nextState.spellsOnOffer.some(({ id }) => oldOffer.includes(id))).toBe(false);
  });

  it('lets new research take the very last spell, then finishes the round', () => {
    const state = newGame([], 1);
    state.spellDeck = [];
    state.spellsOnOffer = [spell('haste', false)];
    const chosen = research(state);
    expect(chosen.result.ok).toBe(true);
    expect(endTurnState(chosen.nextState)).toBe(chosen.nextState);
    const kept = applyPlayerAction(chosen.nextState, 'p1', 'keepResearchedSpell', { spellId: chosen.nextState.spellsOnOffer[0].id }).nextState;
    expect(kept.players[0].spells).toHaveLength(1);
    expect(endTurnState(kept).gameEnded).toBe(true);
    expect(research(kept).result.ok).toBe(false);
  });
});
