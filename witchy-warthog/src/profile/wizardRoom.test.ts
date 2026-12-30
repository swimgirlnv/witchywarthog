import { describe, expect, it } from 'vitest';
import Relic from '../components/WizardRoom/Relic';
import { companionOf } from './familiars';
import { BADGES, RANKS } from './rewards';
import { towerFor } from './tower';

describe('towerFor', () => {
  it('starts small and never shrinks as Renown grows', () => {
    expect(towerFor(0)).toMatchObject({ floors: 1, has: { flag: false, dragonEgg: false, dragon: false } });
    for (let renown = 0; renown < 4000; renown += 25) {
      expect(towerFor(renown + 25).floors).toBeGreaterThanOrEqual(towerFor(renown).floors);
    }
  });

  it('gains something at every rank', () => {
    RANKS.slice(1).forEach(({ renown }) => {
      expect(towerFor(renown).floors).toBeGreaterThan(towerFor(renown - 1).floors);
      expect(towerFor(renown).has).not.toEqual(towerFor(renown - 1).has);
    });
  });

  it('swaps the egg for the dragon', () => {
    expect(towerFor(700).has).toMatchObject({ dragonEgg: true, dragon: false });
    expect(towerFor(1500).has).toMatchObject({ dragonEgg: false, dragon: true });
  });
});

describe('companionOf', () => {
  it('shows only familiars that exist', () => {
    expect(companionOf('owl')?.name).toBe('Enchanted Owl');
    expect(companionOf(undefined)).toBeUndefined();
    expect(companionOf('')).toBeUndefined();
    expect(companionOf('kraken')).toBeUndefined();
  });
});

describe('Relic', () => {
  it('has a drawing for every badge', () => {
    BADGES.forEach(({ id }) => expect(() => Relic({ badgeId: id, isEarned: true })).not.toThrow());
  });
});
