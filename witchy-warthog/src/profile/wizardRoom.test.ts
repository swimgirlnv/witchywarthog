import { describe, expect, it } from 'vitest';
import { painted } from '../components/ui/painted';
import { RELIC_GLOWS } from '../components/WizardRoom/Relic';
import { cardPicture } from '../components/WizardRoom/cardPictures';
import { bend, LIVING, NET, restingNet, weigh, type Mood } from '../components/WizardRoom/living';
import { COMPANIONS, companionOf, type CompanionId } from './familiars';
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
  it('has a relic for every badge', () => {
    [...BADGES, ...SECRETS].forEach(({ id }) => {
      expect(painted(`relic-${id}-still`), id).toBeTruthy();
      expect(RELIC_GLOWS[id], id).toBeTruthy();
    });
  });

  it('lets every hidden trophy be saved', () => {
    SECRETS.forEach(({ id }) => expect(rules).toContain(`'${id}'`));
  });

  it('has a card picture that can move, or every painted part, for each familiar', () => {
    COMPANIONS.forEach(({ id }) => {
      if (cardPicture(id)) expect(LIVING[id], id).toBeTruthy();
      else ['tail', 'body', 'head'].forEach(part => expect(painted(`${id}-${part}`), `${id}-${part}`).toBeTruthy());
    });
  });
});

describe('bend', () => {
  const rest = restingNet();
  const pose = (id: CompanionId, mood: Partial<Mood>) => {
    const bent = new Float32Array(rest.length);
    bend(LIVING[id]!, rest, weigh(LIVING[id]!, rest), { lookX: 0, lookY: 0, sleep: 0, joy: 0, breath: 0, limb: 0, ...mood }, bent);
    return bent;
  };
  const ids = Object.keys(LIVING) as CompanionId[];

  it('never folds the picture over itself', () => {
    const moods: Partial<Mood>[] = [{ joy: 1 }, { sleep: 1 }, { lookX: 1, lookY: 1, joy: 1 }, { lookX: -1, lookY: -1, joy: 1 }];
    ids.forEach(id => moods.forEach(mood => {
      for (let time = 0; time < 12; time += 0.4) {
        const bent = pose(id, { ...mood, breath: time, limb: time });
        for (let knot = 0; knot < rest.length / 2 - NET - 1; knot++) {
          // The corners are empty, and may crumple.
          if (Math.hypot(rest[knot * 2] - 0.5, rest[knot * 2 + 1] - 0.55) > 0.32) continue;
          const [x, y] = [bent[knot * 2], bent[knot * 2 + 1]];
          const [rightX, rightY] = [bent[knot * 2 + 2] - x, bent[knot * 2 + 3] - y];
          const [downX, downY] = [bent[(knot + NET + 1) * 2] - x, bent[(knot + NET + 1) * 2 + 1] - y];
          if (rightX * downY - rightY * downX <= 0) throw new Error(`${id} folds at ${rest[knot * 2]},${rest[knot * 2 + 1]}`);
        }
      }
    }));
  });

  it('moves only a little from one frame to the next', () => {
    ids.forEach(id => {
      let before = pose(id, { joy: 1 });
      for (let time = 1 / 60; time < 8; time += 1 / 60) {
        const now = pose(id, { joy: 1, breath: time, limb: time * 1.9 });
        now.forEach((place, index) => { if (Math.abs(place - before[index]) > 0.012) throw new Error(`${id} jumps`); });
        before = now;
      }
    });
  });
});
