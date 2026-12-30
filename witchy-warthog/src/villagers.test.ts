import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { DOORSTEPS, FAMILIARS, heightAt, nextSpot, RESIDENTS, SPOTS, WIZARDS } from './villagers';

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
    expect(nextSpot('bend', 'hills', [], () => 0)).toBe('curve');
    expect(nextSpot('bend', 'hills', ['curve'], () => 0)).toBe('hills');
    expect(nextSpot('stone', 'middle', ['middle'])).toBeNull();
  });

  it('get smaller further away', () => {
    expect(heightAt(900)).toBeGreaterThan(heightAt(600));
  });
});
