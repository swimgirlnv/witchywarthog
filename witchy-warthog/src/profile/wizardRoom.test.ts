import { describe, expect, it } from 'vitest';
import { painted } from '../components/ui/painted';
import { POSES } from '../components/WizardRoom/poses';
import { RELIC_GLOWS } from '../components/WizardRoom/Relic';
import { COLLECTIONS } from './collections';
import { COMPANIONS, companionOf } from './familiars';
import { BADGES, RANKS } from './rewards';
import rules from '../../firestore.rules?raw';
import { SECRETS } from './secrets';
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

describe('painted parts', () => {
  it('has a relic for every trophy', () => {
    [...BADGES, ...COLLECTIONS, ...SECRETS].forEach(({ id }) => {
      expect(painted(`relic-${id}-still`), id).toBeTruthy();
      expect(RELIC_GLOWS[id], id).toBeTruthy();
    });
  });

  it('lets every hidden trophy be saved', () => {
    SECRETS.forEach(({ id }) => expect(rules).toContain(`'${id}'`));
  });

  it('has every part of every familiar', () => {
    COMPANIONS.forEach(({ id }) => ['body', 'head', ...POSES[id].limbs.map(limb => limb.part)].forEach(part => expect(painted(`${id}-${part}`), `${id}-${part}`).toBeTruthy()));
  });
});
