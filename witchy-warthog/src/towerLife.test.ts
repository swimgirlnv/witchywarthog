import { describe, expect, it } from 'vitest';
import type { Tower, Wizard } from './contexts/GameStateContext';
import { allTowers } from './cardLists/towers';
import { allWizards } from './cardLists/wizards';
import { schoolNamed } from './cardLists/schools';
import { Storyteller, residentsOf, type Resident } from './towerLife';
import * as lines from './towerLines';

const wizard = (index: number, school: string): Wizard => ({ ...allWizards[index], power: schoolNamed(school) });
const tower = (index: number, school: string): Tower => ({ ...allTowers[index], power: schoolNamed(school) });

const homes = (residents: Resident[]) => residents.map(({ wizard: { id }, tower: home }) => [id, home?.id]);

describe('residentsOf', () => {
  it('gives matching schools a home together first', () => {
    const residents = residentsOf({
      wizards: [wizard(0, 'Druidry'), wizard(1, 'Alchemy'), wizard(2, 'Sorcery')],
      towers: [tower(0, 'Alchemy'), tower(1, 'Necromancy')],
    });
    expect(homes(residents)).toEqual([['wizard2', 'tower1'], ['wizard1', 'tower2'], ['wizard3', undefined]]);
  });

  it('leaves towers empty when there are too few wizards', () => {
    expect(homes(residentsOf({ wizards: [wizard(0, 'Druidry')], towers: [tower(0, 'Alchemy'), tower(1, 'Druidry')] }))).toEqual([['wizard1', 'tower2']]);
    expect(residentsOf({ wizards: [], towers: [tower(0, 'Alchemy')] })).toEqual([]);
  });
});

describe('Storyteller', () => {
  // The first and the 22nd wizard are the same character.
  const residents = residentsOf({
    wizards: [wizard(0, 'Druidry'), wizard(21, 'Alchemy'), wizard(2, 'Sorcery'), wizard(19, 'Necromancy')],
    towers: [tower(0, 'Alchemy'), tower(1, 'Necromancy'), tower(2, 'Thaumaturgy')],
  });

  it('has thoughts for every wizard', () => {
    expect(Object.keys(lines.MUTTERS).sort()).toEqual([...new Set(allWizards.map(({ name }) => name))].sort());
  });

  it('fills in every name, whatever happens', () => {
    const teller = new Storyteller();
    let sleeper: string | null = null;
    const kinds = new Set<string>();
    for (let count = 0; count < 3000; count += 1) {
      const scene = teller.next(residents, sleeper)!;
      scene.beats.forEach(({ line, wizardId }) => {
        expect(line).not.toMatch(/[{}]|this place|undefined/);
        expect(residents.some(({ wizard: { id } }) => id === wizardId)).toBe(true);
      });
      kinds.add(scene.sleeperId ? 'nap' : scene.wakesId ? 'snore' : scene.beats.length > 1 ? 'squabble' : 'mutter');
      if (scene.sleeperId) sleeper = scene.sleeperId;
      if (scene.wakesId) sleeper = null;
    }
    expect(kinds.size).toBe(4);
  });

  it('says nothing twice before it has to', () => {
    const teller = new Storyteller();
    const poked = lines.POKED.map(() => teller.poke(residents[0], false).beats[0].line);
    expect(new Set(poked).size).toBe(lines.POKED.length);
  });

  it('notices who moved in, with a word from next door', () => {
    const teller = new Storyteller();
    const before = residentsOf({ wizards: [wizard(0, 'Druidry'), wizard(1, 'Alchemy')], towers: [tower(0, 'Druidry')] });
    const after = residentsOf({ wizards: [wizard(0, 'Druidry'), wizard(1, 'Alchemy')], towers: [tower(0, 'Druidry'), tower(1, 'Alchemy')] });
    expect(teller.news(before, before)).toBeNull();
    expect(teller.news(before, after)!.beats.map(({ wizardId }) => wizardId)).toEqual(['wizard2', 'wizard1']);
    expect(teller.news([], before.slice(0, 1))!.beats).toHaveLength(1);
  });

  it('is alone sometimes', () => {
    const teller = new Storyteller();
    const alone = residentsOf({ wizards: [wizard(3, 'Sorcery')], towers: [] });
    for (let count = 0; count < 200; count += 1) expect(teller.next(alone, count % 2 ? alone[0].wizard.id : null)!.beats.length).toBeLessThan(2);
    expect(teller.next([], null)).toBeNull();
  });
});
