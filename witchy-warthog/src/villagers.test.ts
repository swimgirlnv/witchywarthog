import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { DOORSTEPS, FAMILIARS, heightAt, isWizard, nextSpot, nextVisitor, RESIDENTS, SPOTS, WALKER_COUNT, WIZARDS, type Villager } from './villagers';

describe('villagers', () => {
  it('all have a picture and something to say', () => {
    [...WIZARDS, ...FAMILIARS, ...RESIDENTS].forEach(({ id, lines }) => {
      expect(existsSync(`src/assets/walkers/${id}.webp`), id).toBe(true);
      expect(lines.length).toBeGreaterThan(1);
    });
  });

  it('can walk every part of the path both ways', () => {
    Object.entries(SPOTS).forEach(([id, { to }]) => to.forEach(next => expect(SPOTS[next].to, `${next} to ${id}`).toContain(id)));
  });

  it('can get from any doorstep to any spot', () => {
    DOORSTEPS.forEach(start => {
      const seen = new Set([start]);
      seen.forEach(id => SPOTS[id].to.forEach(next => seen.add(next)));
      expect(seen.size).toBe(Object.keys(SPOTS).length);
    });
  });

  it('go on instead of back, and around each other', () => {
    expect(nextSpot('bend', 'hills', [], true, () => 0)).toBe('curve');
    expect(nextSpot('bend', 'hills', ['curve'], true, () => 0)).toBe('hills');
    expect(nextSpot('stone', 'middle', ['middle'])).toBeNull();
  });

  it('never leave when they are the last wizard', () => {
    expect(nextSpot('bend', 'curve', [], false)).toBe('curve');
    expect(nextSpot('stairs', 'fork', ['fork'], false)).toBeNull();
  });

  it('always have a wizard among them', () => {
    for (let round = 0; round < 200; round += 1) {
      const crowd: Villager[] = [];
      while (crowd.length < WALKER_COUNT) crowd.push(nextVisitor(crowd));
      expect(crowd.some(isWizard)).toBe(true);
      expect(new Set(crowd).size).toBe(WALKER_COUNT);
    }
    expect(isWizard(nextVisitor(FAMILIARS.slice(0, 2)))).toBe(true);
  });

  it('get smaller further away', () => {
    expect(heightAt(900)).toBeGreaterThan(heightAt(600));
  });
});
