import { describe, expect, it } from 'vitest';
import rules from '../firestore.rules?raw';
import { painted } from './components/ui/painted';
import { dayOf } from './daily';
import { CURIOS, giftOf, greetingOn, isMerchantDay, parcelsFor } from './merchant';

const days = Array.from({ length: 800 }, (_, index) => dayOf(new Date(2026, 11, 1 + index)));

describe('isMerchantDay', () => {
  it('comes on about a third of all days and never stays away for long', () => {
    const visits = days.flatMap((day, index) => (isMerchantDay(day) ? [index] : []));
    expect(visits.length).toBeGreaterThan(260);
    expect(visits.length).toBeLessThan(273);
    const gaps = visits.slice(1).map((visit, index) => visit - visits[index]);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(5);
    expect(new Set(gaps).size).toBeGreaterThan(3);
  });
});

describe('parcelsFor', () => {
  it('holds three different curios, the same ones all day', () => {
    const parcels = parcelsFor('ann', '2026-12-30', {});
    expect(new Set(parcels).size).toBe(3);
    expect(parcelsFor('ann', '2026-12-30', {})).toEqual(parcels);
  });

  it('gives every curio once and then runs out', () => {
    const shelf: Record<string, string> = {};
    days.slice(0, CURIOS.length).forEach(day => {
      const [curio] = parcelsFor('ann', day, shelf);
      expect(shelf[curio.id]).toBeUndefined();
      shelf[curio.id] = day;
      expect(giftOf(day, shelf)).toBe(curio);
    });
    expect(parcelsFor('ann', '2027-06-01', shelf)).toEqual([]);
    expect(giftOf('2027-06-01', shelf)).toBeUndefined();
  });
});

describe('curios', () => {
  it('are all painted, can be saved and have something to say', () => {
    CURIOS.forEach(({ id, sayings }) => {
      expect(painted(`curio-${id}-still`), id).toBeTruthy();
      expect(painted(`curio-${id}-moving`), id).toBeTruthy();
      expect(rules).toContain(`'${id}'`);
      expect(sayings.length).toBeGreaterThan(1);
    });
    expect(greetingOn('2026-12-30')).toBeTruthy();
  });
});
