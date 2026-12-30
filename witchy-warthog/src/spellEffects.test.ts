import { describe, expect, it, vi } from 'vitest';

vi.mock('./services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { dungeonCards, trapCards } from './cardLists/dungeon';
import { allFamiliars } from './cardLists/familiars';
import { REAGENTS, noReagents, reagentBundle, type Reagent } from './cardLists/reagents';
import { allSpells } from './cardLists/spells';
import { allTowers } from './cardLists/towers';
import { allWizards } from './cardLists/wizards';
import {
  applyPlayerAction, buildInitialGameState, drawDungeonCardState, endDungeonExpeditionState, endTurnState, upgradeGameState,
  type GameState, type Player, type Spell,
} from './contexts/GameStateContext';
import { dungeonGold, familiarPrice, handSize, storageLimit, towerPrice } from './rules';
import { promptFor, whyWasted } from './spellEffects';

const only = (amounts: Partial<Record<Reagent, number>>) => ({ ...noReagents(), ...amounts });
const findSpell = (effect: string) => allSpells.find(spell => spell.effect === effect)!;
const cast = (effect: string): Spell => ({ ...findSpell(effect), isCast: true });
const wizard = (school: string) => allWizards.find(({ power }) => power.name === school)!;
const tower = (school: string) => allTowers.find(({ power }) => power.name === school)!;
const familiar = (school: string) => allFamiliars.find(({ power }) => power.name === school)!;

// Two or more players with empty hands, plenty of mana, and no achievement tiles to get in the way.
const newGame = (changes: Partial<Player> = {}, rival: Partial<Player> = {}, playerCount = 2) => {
  const state = buildInitialGameState(Array.from({ length: playerCount }, (_, i) => ({ uid: `p${i + 1}`, name: `P${i + 1}` })));
  state.achievementsOnOffer = [];
  Object.assign(state.players[0], changes);
  Object.assign(state.players[1], rival);
  state.players.forEach(player => { player.resources = { ...player.resources, ...noReagents(), mana: 50, gold: 10 }; });
  return state;
};

const act = (state: GameState, action: string, payload: object = {}, id = 'p1') => {
  const { nextState, result } = applyPlayerAction(state, id, action, payload);
  expect(result).toMatchObject({ ok: true });
  return nextState;
};
const choose = (state: GameState, choiceId: string) => act(state, 'choose', { choiceId });
const choiceIds = (state: GameState) => promptFor(state)?.choices.map(({ id }) => id) ?? [];

// Researches the spell and casts it at once, with exactly the reagents that it costs.
const research = (state: GameState, effect: string, extra: Partial<Record<Reagent, number>> = {}) => {
  const spell = findSpell(effect);
  const [me] = state.players;
  REAGENTS.forEach(reagent => { me.resources[reagent] += spell.cost[reagent] + (extra[reagent] ?? 0); });
  const next = act({ ...state, spellsOnOffer: [spell], spellDeck: state.spellDeck.filter(({ id }) => id !== spell.id) }, 'researchSpell', { spellId: spell.id, castNow: true });
  expect(next.players[0].spells.at(-1)).toMatchObject({ effect, isCast: true });
  return next;
};

describe('every spell', () => {
  it.each([...new Set(allSpells.map(({ effect }) => effect))])('%s can be cast, and the turn can go on', effect => {
    const own = () => ({ wizards: [wizard('Druidry')], towers: [tower('Alchemy')], familiars: [familiar('Sorcery')] });
    const theirs = { wizards: [wizard('Alchemy')], towers: [tower('Druidry')], familiars: [familiar('Necromancy')] };
    let state = research(newGame(own(), theirs), effect, { eyeOfNewt: 4 });
    for (let step = 0; step < 12 && (state.prompts?.length || state.pendingResearch); step += 1) {
      if (state.pendingResearch) {
        state = act(state, 'keepResearchedSpell', { spellId: state.spellsOnOffer[0].id });
        continue;
      }
      if (state.prompts!.at(-1)!.kind === 'dungeon') {
        state = endDungeonExpeditionState(state, 'p1');
        continue;
      }
      const view = promptFor(state)!;
      expect(view.hint).not.toBe('');
      state = view.pick
        ? act(state, 'choose', { reagents: only({ eyeOfNewt: view.pick.exactly ?? 2 }) })
        : choose(state, view.choices.at(-1)!.id);
    }
    // Firestore refuses undefined.
    expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
    expect(endTurnState(state).currentPlayerIndex).toBe(1);
  });

  it('costs its reagents, and is refused without them', () => {
    const state = newGame();
    const spell = findSpell('bloom');
    const { nextState } = applyPlayerAction({ ...state, spellsOnOffer: [spell] }, 'p1', 'researchSpell', { spellId: spell.id, castNow: true });
    expect(nextState.players[0].spells[0].isCast).toBe(false);
    expect(research(newGame(), 'bloom').players[0].resources.toadstool).toBe(0);
  });
});

describe('spells that take or destroy cards', () => {
  const rival = () => ({ wizards: [wizard('Alchemy')], towers: [tower('Druidry')], familiars: [familiar('Necromancy')], spells: [cast('bloom')] });

  it('Charm takes a wizard', () => {
    const next = choose(research(newGame({}, rival()), 'charm'), `p2:${wizard('Alchemy').id}`);
    expect(next.players[0].wizards).toEqual([wizard('Alchemy')]);
    expect(next.players[1].wizards).toEqual([]);
  });

  it('Earthquake destroys only towers, and Flame Bolt any card', () => {
    expect(choiceIds(research(newGame({}, rival()), 'earthquake'))).toEqual([`p2:${tower('Druidry').id}`]);
    const state = research(newGame({}, rival()), 'destroyCard');
    expect(choiceIds(state)).toHaveLength(4);
    expect(choose(state, `p2:${findSpell('bloom').id}`).players[1].spells).toEqual([]);
  });

  it('Demonic Possession takes a familiar and uses it at once', () => {
    const taken = choose(research(newGame({}, rival()), 'demonicPossession'), `p2:${familiar('Necromancy').id}`);
    expect(taken.players[1].familiars).toEqual([]);
    // Its owner now has the familiar and the spell, both Necromancy.
    expect(choose(taken, 'scoreSchool').players[0].resources.gold).toBe(12);
  });

  it('Swapo trades a tower for a tower', () => {
    const state = research(newGame({ towers: [tower('Alchemy')] }, rival()), 'swapo');
    const next = choose(choose(state, `p2:${tower('Druidry').id}`), tower('Alchemy').id);
    expect(next.players.map(({ towers }) => towers[0].power.name)).toEqual(['Druidry', 'Alchemy']);
  });

  it('is stopped once by a Spell Shield', () => {
    const shielded = { ...rival(), spells: [cast('spellShield')] };
    const next = choose(research(newGame({}, shielded), 'charm'), `p2:${wizard('Alchemy').id}`);
    expect(next.players[1].wizards).toHaveLength(1);
    expect(next.players[1].spells).toEqual([]);
  });

  it('is not stopped by a shield that has not been cast', () => {
    const next = choose(research(newGame({}, { ...rival(), spells: [findSpell('spellShield')] }), 'charm'), `p2:${wizard('Alchemy').id}`);
    expect(next.players[1].wizards).toEqual([]);
  });

  it('Energy Pulse destroys every shield', () => {
    const next = research(newGame({ spells: [cast('spellShield')] }, { spells: [cast('spellShield'), cast('bloom')] }), 'energyPulse');
    expect(next.players.map(({ spells }) => spells.map(({ effect }) => effect))).toEqual([['energyPulse'], ['bloom']]);
  });

  it('Mana Drain and Invisibility Potion steal no more than the rival has', () => {
    const state = newGame();
    state.players[1].resources.mana = 9;
    const drained = choose(research(state, 'manaDrain'), 'p2');
    expect(drained.players.map(({ resources }) => resources.mana)).toEqual([50 - 5 + 9, 0]);
    const stolen = choose(research(newGame(), 'invisibilityPotion', { eyeOfNewt: 4 }), 'p2:3');
    expect(stolen.players.map(({ resources }) => resources.gold)).toEqual([13, 7]);
    expect(stolen.players[0].resources.eyeOfNewt).toBe(1);
  });

  it('has no effect when there is no target', () => {
    const next = research(newGame(), 'charm');
    expect(next.prompts).toEqual([]);
  });

  it('says beforehand when there is no target, for every spell that would find none', () => {
    const empty = newGame();
    empty.players[1].resources = { ...empty.players[1].resources, mana: 0, gold: 0 };
    Object.assign(empty, { wizardDeck: [], towerDeck: [], familiarDeck: [], spellDeck: [], dungeonDeck: [] });
    const wasted = [...new Set(allSpells.map(({ effect }) => effect))].filter(effect => whyWasted(empty, empty.players[0], findSpell(effect)));
    expect(wasted.sort()).toEqual([
      'charm', 'demonicPossession', 'destroyCard', 'earthquake', 'energyPulse', 'evolve', 'invisibilityPotion', 'manaDrain', 'obscure', 'rise',
      'scribe', 'scryDungeon', 'scryFamiliar', 'scryTower', 'scryWizard', 'swapo', 'transmute',
    ]);

    const own = { wizards: [wizard('Druidry')], familiars: [familiar('Sorcery')] };
    const full = newGame(own, { ...rival(), spells: [cast('spellShield')] });
    // Transmute costs 3 itself.
    full.players[0].resources.horn = 4;
    expect(whyWasted(full, full.players[0], findSpell('transmute'))).not.toBe('');
    expect(whyWasted(full, full.players[0], cast('transmute'))).toBe('');
    full.players[0].resources.horn = 5;
    expect(wasted.filter(effect => whyWasted(full, full.players[0], findSpell(effect)))).toEqual([]);
    // A tower can't be swapped for a wizard.
    const unlike = newGame({ towers: [tower('Alchemy')] }, { wizards: [wizard('Alchemy')] });
    expect(whyWasted(unlike, unlike.players[0], findSpell('swapo'))).not.toBe('');
  });

  it('warns when casting, and shows which targets have a shield', () => {
    const card = { id: 'card', gather: only({ horn: 1 }), increase: noReagents() };
    const gatherWithCharm = (rivalCards: Partial<Player>) => {
      const state = newGame({ spells: [findSpell('charm')], resourceCards: [card] }, rivalCards);
      Object.assign(state.players[0].resources, { mandrake: 3, foxglove: 2 });
      return act(state, 'gatherResources', { cardId: 'card' });
    };
    expect(promptFor(gatherWithCharm({}))?.choices[0].warning).toBe('No rival has a wizard');
    const open = gatherWithCharm({ ...rival(), spells: [cast('spellShield')] });
    expect(promptFor(open)?.choices[0].warning).toBeUndefined();
    expect(promptFor(choose(open, findSpell('charm').id))?.choices[0].warning).toBe('Has a Spell Shield');
  });
});

describe('spells that find cards', () => {
  it.each([
    ['scryWizard', 'wizardDeck', 'wizards'], ['scryTower', 'towerDeck', 'towers'], ['scryFamiliar', 'familiarDeck', 'familiars'],
  ] as const)('%s takes one of the top 5', (effect, deck, owned) => {
    const state = newGame();
    const top = state[deck].slice(-5).map(({ id }) => id);
    const asked = research(state, effect);
    expect(choiceIds(asked).sort()).toEqual([...top].sort());
    const next = choose(asked, top[0]);
    expect(next.players[0][owned].map(({ id }) => id)).toEqual([top[0]]);
    expect(next[deck]).toHaveLength(state[deck].length - 1);
  });

  it('Creation takes a card from the board and refills it', () => {
    const asked = research(newGame(), 'creation');
    const [wanted] = asked.wizardsOnOffer;
    const next = choose(asked, wanted.id);
    expect(next.players[0].wizards).toEqual([wanted]);
    expect(next.wizardsOnOffer).toHaveLength(2);
  });

  it('Scribe casts the spell it takes for free', () => {
    const state = newGame();
    // The top card moves to the board when Scribe is researched.
    state.spellDeck = [...state.spellDeck.filter(({ effect }) => !['wandTax', 'haste'].includes(effect)), findSpell('wandTax'), findSpell('haste')];
    const next = choose(research(state, 'scribe'), findSpell('wandTax').id);
    expect(next.players[0].spells.map(({ effect, isCast }) => [effect, isCast])).toEqual([['scribe', true], ['wandTax', true]]);
    expect(next.players[0].resources.gold).toBe(12);
    // For the recap: the gold is Wand Tax's alone.
    expect(next.players[0].spells.map(({ goldGained }) => goldGained)).toEqual([undefined, 2]);
  });

  it('Scry Dungeon keeps the treasure of the top 10 cards and returns the rest', () => {
    const state = newGame();
    const monsters = dungeonCards.filter(({ type }) => type === 'monster');
    const treasures = dungeonCards.filter(({ type }) => type === 'treasure').slice(0, 2);
    state.dungeonDeck = [...monsters.slice(0, 8), ...monsters.slice(8, 16), ...treasures];
    const next = research(state, 'scryDungeon');
    expect(next.players[0].resources.gold).toBe(10 + treasures[0].value! + treasures[1].value!);
    expect(next.dungeonDeck).toHaveLength(16);
  });

  it('Time Shift removes 5 cards from the chosen deck', () => {
    const state = newGame();
    const next = choose(research(state, 'timeShift'), 'towerDeck');
    expect(next.towerDeck).toEqual(state.towerDeck.slice(0, -5));
  });
});

describe('other one-time spells', () => {
  it('Evolve turns a familiar into a wizard of its school', () => {
    const next = choose(research(newGame({ familiars: [familiar('Sorcery')] }), 'evolve'), familiar('Sorcery').id);
    expect(next.players[0].familiars).toEqual([]);
    expect(next.players[0].wizards[0].power.name).toBe('Sorcery');
  });

  it('Haste gives exactly one more action', () => {
    const hasted = research(newGame(), 'haste');
    expect(hasted.bonusActions).toBe(1);
    const card = hasted.players[0].resourceCards[0];
    const next = act(hasted, 'gatherResources', { cardId: card.id });
    expect(next.bonusActions).toBe(0);
    expect(endTurnState(hasted).bonusActions).toBe(0);
  });

  it('Rise uses a familiar again', () => {
    const next = choose(choose(research(newGame({ familiars: [familiar('Sorcery')] }), 'rise'), familiar('Sorcery').id), 'scoreSchool');
    expect(next.players[0].resources.gold).toBe(11);
  });

  it('Transmute turns pairs of reagents into gold', () => {
    const asked = research(newGame(), 'transmute', { horn: 3, sulphur: 2 });
    expect(applyPlayerAction(asked, 'p1', 'choose', { reagents: only({ horn: 3 }) }).result.ok).toBe(false);
    expect(applyPlayerAction(asked, 'p1', 'choose', { reagents: only({ horn: 4 }) }).result.ok).toBe(false);
    const next = act(asked, 'choose', { reagents: only({ horn: 3, sulphur: 1 }) });
    expect(next.players[0].resources).toMatchObject({ gold: 12, horn: 0, sulphur: 1 });
  });

  it('Wand Tax pays 2 gold for each card of the largest school', () => {
    const mine = { wizards: [wizard('Druidry')], towers: [tower('Druidry')], familiars: [familiar('Alchemy')] };
    expect(research(newGame(mine), 'wandTax').players[0].resources.gold).toBe(14);
  });

  it('Trap! adds a trap that defeats most expeditions', () => {
    const next = research(newGame(), 'trap');
    expect(next.dungeonDeck).toHaveLength(52);
    const inside: GameState = { ...next, prompts: [{ kind: 'dungeon' }], dungeonDeck: [...next.dungeonDeck.filter(({ type }) => type !== 'trap'), trapCards[0]] };
    expect(drawDungeonCardState(inside, 'p1').drawnCard).toBeNull();
    inside.players[0].spells.push(cast('spiritShield'));
    expect(drawDungeonCardState(inside, 'p1').nextState.players[0].dungeonHits).toBe(2);
  });
});

describe('gathering', () => {
  const card = { id: 'card', gather: only({ horn: 2, foxglove: 2, mandrake: 1 }), increase: only({ sulphur: 1 }) };
  const gather = (spells: string[], payload: object = {}, more: Partial<Player> = {}) =>
    act(newGame({ spells: spells.map(cast), resourceCards: [card], ...more }), 'gatherResources', { cardId: 'card', ...payload });

  it('takes 3 of the reagents shown, and 1 more for each wizard', () => {
    const take = only({ horn: 2, mandrake: 1 });
    expect(gather([], { take }, { wizards: [wizard('Druidry'), wizard('Sorcery')] }).players[0].resources)
      .toMatchObject({ horn: 2, mandrake: 1, toadstool: 1, foxglove: 1 });
    const state = newGame({ resourceCards: [card] });
    [only({ horn: 2 }), only({ horn: 3 }), only({ horn: 2, foxglove: 2 })].forEach(wrong => {
      expect(applyPlayerAction(state, 'p1', 'gatherResources', { cardId: 'card', take: wrong }).result.ok).toBe(false);
    });
  });

  it('is improved by Maximum Gather, Bloom, Mana Garden, Miracle and Crystal Ball', () => {
    expect(gather(['maximumGather']).players[0].resources).toMatchObject({ horn: 2, foxglove: 2, mandrake: 1 });
    expect(gather(['bloom'], { bonus: 'sulphur' }).players[0].resources.sulphur).toBe(1);
    expect(gather(['manaGarden']).players[0].resources.mana).toBe(55);
    const swapped = gather(['miracle'], { swapHalves: true });
    expect(swapped.players[0].resources.sulphur).toBe(1);
    expect(swapped.resources.horn).toBe(3);
    expect(gather(['crystalBall']).players[0].resourceCards).toHaveLength(5);
    expect(handSize(newGame().players[0])).toBe(3);
  });

  it('is followed by one spell, then by the storage limit', () => {
    const spells = [findSpell('bloom'), findSpell('spellShield')];
    const state = newGame({ spells, resourceCards: [card] });
    Object.assign(state.players[0].resources, { toadstool: 6, eyeOfNewt: 5 });
    const asked = act(state, 'gatherResources', { cardId: 'card' });
    expect(endTurnState(asked)).toBe(asked);
    expect(choiceIds(asked)).toEqual([...spells.map(({ id }) => id), 'skip']);
    const afterCast = choose(asked, findSpell('bloom').id);
    // 14 gathered in all, 3 spent on the spell.
    expect(promptFor(afterCast)?.pick?.exactly).toBe(1);
    const next = act(afterCast, 'choose', { reagents: only({ eyeOfNewt: 1 }) });
    expect(endTurnState(next).currentPlayerIndex).toBe(1);
  });

  it('with a familiar lets you cast any number of spells', () => {
    const state = newGame({ spells: [findSpell('bloom'), findSpell('spellShield')] });
    Object.assign(state.players[0].resources, { toadstool: 3, eyeOfNewt: 2 });
    let next = act(state, 'summonFamiliar', { familiarId: state.familiarsOnOffer[0].id, action: 'gatherResourcesAndCastSpells' });
    next = choose(choose(next, findSpell('bloom').id), findSpell('spellShield').id);
    expect(next.players[0].spells.every(({ isCast }) => isCast)).toBe(true);
  });

  describe('with a familiar, several spells at once', () => {
    const withSpells = (effects: string[], more: Partial<Record<Reagent, number>> = {}, player: Partial<Player> = {}, rival: Partial<Player> = {}) => {
      const spells = effects.map(findSpell);
      const state = newGame({ spells, ...player }, rival);
      spells.forEach(({ cost }) => REAGENTS.forEach(reagent => { state.players[0].resources[reagent] += cost[reagent]; }));
      Object.entries(more).forEach(([reagent, count]) => { state.players[0].resources[reagent as Reagent] += count; });
      const helper = { ...state.familiarsOnOffer[0], gather: noReagents() };
      return act({ ...state, familiarsOnOffer: [helper] }, 'summonFamiliar', { familiarId: helper.id, action: 'gatherResourcesAndCastSpells' });
    };
    const castAll = (state: GameState, effects: string[]) => act(state, 'choose', { spellIds: effects.map(effect => findSpell(effect).id) });

    it('pays for them all and carries out every effect', () => {
      const next = castAll(withSpells(['bloom', 'crystalBall']), ['bloom', 'crystalBall']);
      const [player] = next.players;
      expect(player.spells.every(({ isCast }) => isCast)).toBe(true);
      expect(REAGENTS.every(reagent => player.resources[reagent] === 0)).toBe(true);
      expect(player.resourceCards).toHaveLength(5);
      expect(next.prompts).toEqual([]);
    });

    it('asks for each target in turn', () => {
      const effects = ['manaDrain', 'bloom', 'obscure'];
      const first = castAll(withSpells(effects), effects);
      expect(promptFor(first)?.prompt).toMatchObject({ kind: 'spell', effect: 'manaDrain' });
      expect(JSON.parse(JSON.stringify(first))).toStrictEqual(first);
      const second = choose(first, 'p2');
      expect(promptFor(second)?.prompt).toMatchObject({ kind: 'spell', effect: 'obscure' });
      const done = choose(second, 'p2');
      expect(done.players[1].obscured).toBe(true);
      expect(done.prompts).toEqual([]);
    });

    it('refuses spells that the player can only pay for one by one, twice the same, or none', () => {
      const state = withSpells(['bloom', 'crystalBall']);
      state.players[0].resources.toadstool = 0;
      const ids = state.players[0].spells.map(({ id }) => id);
      [ids, [ids[1], ids[1]], [], ['nonsense']].forEach(spellIds => {
        expect(applyPlayerAction(state, 'p1', 'choose', { spellIds }).result.ok).toBe(false);
      });
      expect(applyPlayerAction(state, 'p1', 'choose', { spellIds: [ids[1]] }).result.ok).toBe(true);
    });

    it('does not offer the spells again that were left out', () => {
      expect(promptFor(castAll(withSpells(['bloom', 'crystalBall']), ['bloom']))).toBeNull();
    });

    it('keeps a free spell from research before the next effect', () => {
      const helper = familiar('Druidry');
      const asked = choose(castAll(withSpells(['rise', 'crystalBall'], {}, { familiars: [helper] }), ['rise', 'crystalBall']), helper.id);
      const researching = choose(asked, 'newResearch');
      expect(researching.pendingResearch).toBeTruthy();
      expect(researching.players[0].resourceCards).toHaveLength(3);
      const done = act(researching, 'keepResearchedSpell', { spellId: researching.spellsOnOffer[0].id });
      expect(done.players[0].resourceCards).toHaveLength(5);
    });

    it('is not possible after an ordinary gather', () => {
      const state = newGame({ spells: [findSpell('bloom')], resourceCards: [card] });
      state.players[0].resources.toadstool = 3;
      const asked = act(state, 'gatherResources', { cardId: 'card' });
      expect(applyPlayerAction(asked, 'p1', 'choose', { spellIds: [findSpell('bloom').id] }).result.ok).toBe(false);
    });
  });

  it('asks nothing when none of the uncast spells can be paid for', () => {
    const state = newGame({ spells: [findSpell('spellShield')] });
    const familiar = { ...state.familiarsOnOffer[0], gather: only({ horn: 1 }) };
    const next = act({ ...state, familiarsOnOffer: [familiar] }, 'summonFamiliar', { familiarId: familiar.id, action: 'gatherResourcesAndCastSpells' });
    expect(promptFor(next)).toBeNull();
    expect(endTurnState(next).currentPlayerIndex).toBe(1);
  });

  it('stores 10 more with each Root Cellar and 1 more with each tower', () => {
    expect(storageLimit(newGame({ towers: [tower('Druidry')], spells: [cast('rootCellar'), cast('rootCellar')] }).players[0])).toBe(31);
  });
});

describe('converting', () => {
  const convert = (spells: string[], held: Partial<Record<Reagent, number>>, payload: object) => {
    const state = newGame({ spells: spells.map(cast) });
    Object.assign(state.players[0].resources, held);
    state.resources.horn = 6;
    state.resources.sulphur = 4;
    return applyPlayerAction(state, 'p1', 'convertResourcesToMana', payload);
  };

  it('takes two kinds with Adept Conversion only', () => {
    const payload = { resource: 'horn', quantity: 2, second: { resource: 'sulphur', quantity: 1 } };
    expect(convert([], { horn: 2, sulphur: 1 }, payload).result.ok).toBe(false);
    expect(convert(['adeptConversion'], { horn: 2, sulphur: 1 }, payload).nextState.players[0].resources.mana).toBe(50 + 12 + 4);
  });

  it('is worth 3 more with Energize', () => {
    const { nextState } = convert(['energize'], { horn: 2 }, { resource: 'horn', quantity: 2 });
    expect(nextState.players[0].resources.mana).toBe(50 + 18);
    expect(nextState.resources.horn).toBe(7);
  });

  it('can start with a 2 for 1 trade with Transform', () => {
    const payload = { resource: 'horn', quantity: 2, transform: { from: 'mandrake', to: 'horn', count: 2 } };
    expect(convert([], { mandrake: 5 }, payload).result.ok).toBe(false);
    expect(convert(['transform'], { mandrake: 5 }, payload).nextState.players[0].resources).toMatchObject({ mana: 62, mandrake: 1, horn: 0 });
    expect(convert(['transform'], { mandrake: 3 }, payload).result.ok).toBe(false);
  });
});

describe('ongoing spells', () => {
  it('lower the price of towers and familiars', () => {
    const [player] = newGame({ spells: ['inexpensive', 'perfectReagent', 'summonHelper'].map(cast) }).players;
    const threeGold = allTowers.find(({ cost }) => cost === 3)!;
    expect(towerPrice(player, threeGold).gold).toBe(2);
    expect(REAGENTS.reduce((sum, reagent) => sum + towerPrice(player, threeGold).reagents[reagent], 0)).toBe(2);
    expect(familiarPrice(newGame(), player, allFamiliars.find(({ cost }) => cost === 5)!)).toBe(0);
  });

  it('pay their owner when anyone recruits a wizard, builds a tower or summons a familiar', () => {
    const owner = { spells: ['manaLeak', 'manaFountain', 'energyCircle'].map(cast) };
    const mana = (state: GameState) => state.players[1].resources.mana;
    const state = newGame({}, owner, 3);
    let duel = act(state, 'recruitWizard', { wizardId: state.wizardsOnOffer[0].id, bidAmount: 1 });
    duel = act(duel, 'passDuel', {}, 'p2');
    expect(mana(act(duel, 'passDuel', {}, 'p3'))).toBe(55);
    expect(mana(act(state, 'createTower', { towerId: state.towersOnOffer[0].id, paymentMethod: 'gold' }))).toBe(55);
    expect(mana(act(state, 'summonFamiliar', { familiarId: state.familiarsOnOffer[0].id, action: 'scoreSchool' }))).toBe(55);
  });

  it('Powerful Helper adds a gold for each wizard and familiar of the school', () => {
    const state = newGame({ spells: [cast('powerfulHelper')], wizards: [wizard('Druidry')] });
    state.familiarsOnOffer = [familiar('Druidry')];
    const next = act(state, 'summonFamiliar', { familiarId: familiar('Druidry').id, action: 'scoreSchool' });
    expect(next.players[0].resources.gold).toBe(14);
  });
});

describe('the dungeon', () => {
  const draws = (spells: string[], ids: string[], rest: Partial<Player> = {}) => {
    const state = newGame({ spells: ['divination', ...spells].map(cast), ...rest });
    const next = ids.map(id => dungeonCards.find(card => card.id === id)!);
    state.dungeonDeck = [...state.dungeonDeck.filter(card => !next.includes(card)), ...[...next].reverse()];
    let current = act(state, 'enterDungeon');
    ids.forEach(() => { current = drawDungeonCardState(current, 'p1').nextState; });
    return current;
  };

  it('opens with Divination, but not without it', () => {
    expect(applyPlayerAction(newGame(), 'p1', 'enterDungeon').result.ok).toBe(false);
    const inside = draws([], ['dungeon-gold-1-1', 'dungeon-ring']);
    expect(endTurnState(inside)).toBe(inside);
    const [player] = endDungeonExpeditionState(inside, 'p1').players;
    expect(player.resources.gold).toBe(11);
    expect(player.dungeonTreasures.map(({ description }) => description)).toEqual(['Gold', 'Ring']);
  });

  it('defeats you at the second hit, or the third with Spirit Shield', () => {
    const monsters = ['dungeon-ring', 'dungeon-goblin', 'dungeon-troll'];
    const defeated = draws([], monsters);
    expect(defeated.prompts).toEqual([]);
    expect(defeated.dungeonDeck).toHaveLength(51);
    expect(defeated.players[0].dungeonTreasures).toEqual([]);
    expect(draws(['spiritShield'], monsters).players[0].dungeonHits).toBe(2);
  });

  it('pays for blocked monsters, and keeps controlled undead', () => {
    const blocked = draws(['blockGoblin', 'blockGiant', 'blockDenizens', 'blockUndead'], ['dungeon-goblin', 'dungeon-troll', 'dungeon-hydra', 'dungeon-lich']);
    expect(blocked.players[0]).toMatchObject({ dungeonHits: 0, resources: { gold: 10 } });
    expect(dungeonGold(blocked.players[0].dungeonDrawnThisExpedition)).toBe(4);
    expect(endDungeonExpeditionState(blocked, 'p1').players[0].resources.gold).toBe(14);
    const controlled = endDungeonExpeditionState(draws(['controlUndead'], ['dungeon-lich', 'dungeon-goblin']), 'p1');
    expect(controlled.players[0].undead?.map(({ description }) => description)).toEqual(['Lich']);
    expect(controlled.dungeonDeck).toHaveLength(50);
  });

  it('adds the gold for blocked monsters to the treasure, and loses it all in a defeat', () => {
    const inside = draws(['blockGoblin'], ['dungeon-gold-2-1', 'dungeon-goblin', 'dungeon-lich']);
    expect(dungeonGold(inside.players[0].dungeonDrawnThisExpedition)).toBe(3);
    expect(endDungeonExpeditionState(inside, 'p1').players[0].resources.gold).toBe(13);
    expect(draws(['blockGoblin'], ['dungeon-gold-2-1', 'dungeon-goblin', 'dungeon-lich', 'dungeon-troll']).players[0].resources.gold).toBe(10);
  });

  it('pays 2 gold at the door with Treasure', () => {
    expect(draws(['treasure'], []).players[0].resources.gold).toBe(12);
  });

  it('is closed once by Obscure', () => {
    const obscured = choose(research(newGame(), 'obscure'), 'p2');
    expect(obscured.players[1].obscured).toBe(true);
    const state = newGame({ obscured: true, spells: [cast('divination')] });
    const failed = act(state, 'enterDungeon');
    expect(failed.prompts).toEqual([]);
    expect(act({ ...failed, hasActed: false }, 'enterDungeon').prompts).toEqual([{ kind: 'dungeon' }]);
  });
});

describe('games started before the real spells', () => {
  it('can be finished', () => {
    const old = JSON.parse(JSON.stringify(newGame({ spells: [{ ...findSpell('bloom'), id: 'spell4' }] }), (key, value) =>
      (['effect', 'duration', 'prompts', 'bonusActions'].includes(key) ? undefined : value)));
    const state = upgradeGameState(old);
    expect('prompts' in state).toBe(false);
    const next = act(state, 'gatherResources', { cardId: state.players[0].resourceCards[0].id });
    expect(endTurnState(next).currentPlayerIndex).toBe(1);
    expect(reagentBundle(reagent => next.players[0].resources[reagent])).not.toEqual(noReagents());
  });
});
