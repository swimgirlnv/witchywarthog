import React, { useEffect, useRef, useState } from 'react';
import { DOORSTEPS, FAMILIARS, heightAt, nextSpot, RESIDENTS, SPOTS, VILLAGE_CAT, WIZARDS, type Villager } from '../../villagers';
import Merchant, { useMerchantDay } from '../Merchant/Merchant';
import Relic from '../WizardRoom/Relic';
import { useWeather } from '../../services/weather';
import { useMediaQuery } from '../ui/useMediaQuery';
import VillageScene from './VillageScene';
import Fireflies from './Fireflies';
import RuneStone from './RuneStone';
import SeasonFind from './SeasonFind';
import { usePartOfDay } from './hour';
import { glitter } from './sparks';
import { useSecrets } from './useSecrets';
import './Walkers.css';

const pictures = import.meta.glob('../../assets/walkers/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const WIZARD_COUNT = 5;
const FAMILIAR_COUNT = 3;
// In the picture's pixels per second, for somebody a hundred tall. Those further away cover less ground.
const PACE: Record<Villager['gait'], number> = { walk: 34, hop: 42, leap: 60, fly: 58, stay: 0 };
const REST_MS = [1200, 6500];
const AWAY_MS = [1000, 4000];
const SPEECH_MS = 4200;
const PETS_FOR_TROPHY = 3;
// How far across the picture the path is.
const PATH_AT = 0.52;
const COLORS = ['#ffe08a', '#c9a4ff', '#8fe6ff', '#ffffff'];

const between = ([low, high]: number[]) => low + Math.random() * (high - low);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const shuffled = <T,>(list: T[]) => list.map(item => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);

const isCat = ({ id }: Villager) => id === VILLAGE_CAT;

interface Walk {
  villager: Villager;
  // The spot they are at or on the way to, and the one before it.
  spot: string;
  before: string | null;
  from: [number, number];
  to: [number, number];
  startedAt: number;
  // 0 while they stand still.
  ms: number;
  looks: 'left' | 'right';
  isAway: boolean;
}

const standing = (villager: Villager, spot: string): Walk => ({
  villager, spot, before: null, from: SPOTS[spot].at, to: SPOTS[spot].at, startedAt: 0, ms: 0, looks: pick(['left', 'right']), isAway: false,
});

const heading = (walk: Walk, from: [number, number], spot: string): Walk => {
  const to = SPOTS[spot].at;
  const middle = heightAt((from[1] + to[1]) / 2);
  const ms = (Math.hypot(to[0] - from[0], to[1] - from[1]) / (PACE[walk.villager.gait] * middle / 100)) * 1000;
  return { ...walk, from, to, startedAt: performance.now(), ms, looks: to[0] < from[0] ? 'left' : 'right' };
};

const whereNow = ({ from, to, startedAt, ms }: Walk): [number, number] => {
  const done = ms === 0 ? 1 : Math.min(1, (performance.now() - startedAt) / ms);
  return [from[0] + (to[0] - from[0]) * done, from[1] + (to[1] - from[1]) * done];
};

const gather = (): Walk[] => {
  const crowd = shuffled([...shuffled(WIZARDS).slice(0, WIZARD_COUNT), ...FAMILIARS.filter(isCat), ...shuffled(FAMILIARS.filter(familiar => !isCat(familiar))).slice(0, FAMILIAR_COUNT - 1)]);
  const spots = shuffled(Object.keys(SPOTS).filter(id => !SPOTS[id].isDoorstep));
  return crowd.map((villager, index) => standing(villager, spots[index]));
};

// Somebody of the same kind who isn't in the village yet.
const visitor = (walks: Walk[], leaving: Villager): Walk => {
  if (isCat(leaving)) return standing(leaving, pick(DOORSTEPS));
  const kind = WIZARDS.includes(leaving) ? WIZARDS : FAMILIARS;
  const others = kind.filter(villager => villager === leaving || !walks.some(walk => walk.villager === villager));
  return standing(pick(others), pick(DOORSTEPS));
};

const useWalks = (isStill: boolean) => {
  const [walks, setWalks] = useState(gather);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const change = (index: number, update: (walk: Walk, all: Walk[]) => Walk) =>
    setWalks(all => all.map((walk, at) => (at === index ? update(walk, all) : walk)));

  // Each of them does one thing at a time, and what they do next follows from where they are.
  useEffect(() => {
    if (isStill) return;
    walks.forEach((walk, index) => {
      if (timers.current[index]) return;
      const then = (wait: number, update: (current: Walk, all: Walk[]) => Walk) => {
        timers.current[index] = setTimeout(() => {
          delete timers.current[index];
          change(index, update);
        }, wait);
      };
      if (walk.isAway) then(between(AWAY_MS), (current, all) => visitor(all, current.villager));
      else if (walk.ms > 0) then(Math.max(0, walk.startedAt + walk.ms - performance.now()), current => ({ ...current, from: current.to, ms: 0, isAway: Boolean(SPOTS[current.spot].isDoorstep) }));
      else {
        then(SPOTS[walk.spot].isDoorstep ? 60 : between(REST_MS), (current, all) => {
          const next = nextSpot(current.spot, current.before, all.map(other => other.spot));
          return next ? { ...heading(current, current.from, next), spot: next, before: current.spot } : { ...current };
        });
      }
    });
  }, [walks, isStill]);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  // Stops them where they are, and lets them go on once they have spoken.
  const hold = (index: number) => {
    if (isStill) return;
    clearTimeout(timers.current[index]);
    timers.current[index] = setTimeout(() => {
      delete timers.current[index];
      change(index, walk => {
        const [x, y] = walk.from;
        return x === SPOTS[walk.spot].at[0] && y === SPOTS[walk.spot].at[1] ? { ...walk } : heading(walk, walk.from, walk.spot);
      });
    }, SPEECH_MS);
    change(index, walk => {
      const here = whereNow(walk);
      return { ...walk, from: here, to: here, ms: 0 };
    });
  };

  return { walks, hold };
};

const Figure: React.FC<{
  villager: Villager;
  at: [number, number];
  ms?: number;
  looks?: 'left' | 'right';
  isAway?: boolean;
  line?: { text: string; count: number };
  onPoke: () => void;
}> = ({ villager, at: [x, y], ms = 0, looks = 'right', isAway, line, onPoke }) => (
  <div
    className={`walker walker-${villager.gait} ${ms > 0 ? 'moving' : ''} ${isAway ? 'away' : ''}`}
    // Whoever is closer stands in front.
    style={{
      '--x': x, '--y': y, '--tall': heightAt(y) * villager.size,
      transitionDuration: `${ms}ms, 0.7s`, zIndex: Math.round(y) + (line ? 2000 : 0),
    } as React.CSSProperties}
  >
    <button
      type="button"
      aria-label={`Talk to the ${villager.name}`}
      disabled={isAway}
      onClick={event => {
        glitter(event.currentTarget.getBoundingClientRect(), COLORS);
        onPoke();
      }}
    >
      <span className={looks === villager.faces ? undefined : 'walker-turned'}>
        <img key={line?.count} className={line ? 'walker-poked' : undefined} src={pictures[`../../assets/walkers/${villager.id}.webp`]} alt="" draggable={false} />
      </span>
    </button>
    {line && <p key={line.count} className="village-says" role="status">{line.text}</p>}
  </div>
);

// The village itself, with everybody who is out. On wide windows it is the scenery behind the page, and on narrow
// ones it is a picture between the cards.
const Walkers: React.FC<{
  uid: string | null;
  isStill: boolean;
  picture: string;
  // The cards are out of the way, and the village fills the window.
  isOpen: boolean;
}> = ({ uid, isStill, picture, isOpen }) => {
  const part = usePartOfDay();
  const weather = useWeather();
  const isWide = useMediaQuery('(min-width: 1100px)');
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)') || isStill;
  const { walks, hold } = useWalks(isCalm);
  const { find, found } = useSecrets(uid);
  const isMerchantHere = useMerchantDay();
  const pets = useRef(0);
  const view = useRef<HTMLElement>(null);
  const [spoken, setSpoken] = useState<{ id: string; text: string; count: number } | null>(null);

  useEffect(() => {
    if (!spoken) return;
    const timer = setTimeout(() => setSpoken(null), SPEECH_MS);
    return () => clearTimeout(timer);
  }, [spoken]);

  // A phone shows a part of the village at a time, and starts with the path.
  useEffect(() => {
    const { current } = view;
    if (current) current.scrollLeft = isOpen && !isWide ? current.scrollWidth * PATH_AT - current.clientWidth / 2 : 0;
  }, [isOpen, isWide]);

  const speak = (villager: Villager) => {
    if (isCat(villager)) {
      pets.current += 1;
      if (pets.current >= PETS_FOR_TROPHY) find('secret-cat');
    }
    setSpoken(last => ({
      id: villager.id,
      text: pick(villager.lines.filter(text => text !== last?.text)),
      count: (last?.count ?? 0) + 1,
    }));
  };
  const lineOf = ({ id }: Villager) => (spoken?.id === id ? spoken : undefined);

  return (
    <section ref={view} className={`walkers walkers-${part} ${isWide ? '' : 'framed'} ${isOpen ? 'open' : ''} ${isCalm ? 'still' : ''}`} aria-label="The village">
      {!isWide && <div className="walkers-ground"><img src={picture} alt="" /><VillageScene weather={weather} /></div>}
      <div className="walkers-stage">
        <RuneStone />
        <SeasonFind onFinish={find} />
        {isOpen && <Fireflies onCatch={() => find('secret-firefly')} />}
        {isOpen && uid && isMerchantHere && <Merchant uid={uid} />}
        {RESIDENTS.map(villager => (
          <Figure key={villager.id} villager={villager} at={villager.at} line={lineOf(villager)} onPoke={() => speak(villager)} />
        ))}
        {walks.map((walk, index) => (
          // A new visitor starts at a door instead of gliding there.
          <Figure
            key={`${index}-${walk.villager.id}`}
            villager={walk.villager}
            at={walk.to}
            ms={walk.ms}
            looks={walk.looks}
            isAway={walk.isAway}
            line={lineOf(walk.villager)}
            onPoke={() => { hold(index); speak(walk.villager); }}
          />
        ))}
      </div>
      <div className="trophy-news" role="status">
        {found && (
          <div key={found.id} className="trophy-found">
            <Relic badgeId={found.id} isEarned />
            <p><strong>{found.name}</strong>{found.description}</p>
          </div>
        )}
      </div>
    </section>
  );
};

export default Walkers;
