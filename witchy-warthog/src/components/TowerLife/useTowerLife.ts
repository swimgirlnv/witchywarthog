import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Player } from '../../contexts/GameStateContext';
import { Storyteller, residentsOf, type Beat, type Scene } from '../../towerLife';

const FIRST_REST_MS = [9000, 16000];
// Long, so that the towers stay in the background.
const REST_MS = [28000, 55000];
const TICK_MS = 250;
// News is only worth telling while it is new.
const NEWS_MS = 45000;

const between = ([low, high]: number[]) => low + Math.random() * (high - low);
const lineTime = (line: string) => Math.min(4200, Math.max(2400, 1300 + 45 * line.length));

// Something more important is on screen, or the player is reading a card.
const isHushed = (home: HTMLElement) => {
  if (document.hidden) return true;
  const windows = [...document.querySelectorAll('.ww-dialog-overlay')];
  if (windows.length > 0 && !windows[windows.length - 1].contains(home)) return true;
  return document.querySelector('.ww-tooltip, .familiar-says, .ww-banner, .ww-note-quote') !== null;
};

const isInView = (home: HTMLElement) => {
  const { top, bottom } = home.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
};

// Runs the small lives of a player's wizards, one scene at a time.
export const useTowerLife = (player: Player, isLively: boolean) => {
  const home = useRef<HTMLDivElement>(null);
  const { wizards, towers } = player;
  const residents = useMemo(() => residentsOf({ wizards, towers }), [wizards, towers]);
  const [teller] = useState(() => new Storyteller());
  const [speaking, setSpeaking] = useState<Beat | null>(null);
  const [sleeperId, setSleeperId] = useState<string | null>(null);

  const latest = useRef({ residents, sleeperId });
  const known = useRef(residents);
  const news = useRef<{ scene: Scene; until: number } | null>(null);
  const play = useRef<(scene: Scene) => void>(() => {});
  latest.current = { residents, sleeperId };

  useEffect(() => {
    const scene = teller.news(known.current, residents);
    known.current = residents;
    if (scene) news.current = { scene, until: Date.now() + NEWS_MS };
  }, [residents, teller]);

  const hasResidents = residents.length > 0;
  useEffect(() => {
    if (!isLively || !hasResidents) return undefined;
    let current: Scene | null = null;
    let index = 0;
    let nextAt = Date.now() + between(FIRST_REST_MS);

    const rest = () => {
      if (current?.sleeperId) setSleeperId(current.sleeperId);
      if (current?.wakesId) setSleeperId(id => (id === current?.wakesId ? null : id));
      current = null;
      setSpeaking(null);
      nextAt = Date.now() + between(REST_MS);
    };
    const speak = () => {
      const beat = current?.beats[index];
      if (!current || !beat || !latest.current.residents.some(({ wizard }) => wizard.id === beat.wizardId)) {
        rest();
        return;
      }
      const { wakesId, beats } = current;
      if (wakesId === beat.wizardId && !beats.slice(index + 1).some(({ wizardId }) => wizardId === wakesId)) setSleeperId(id => (id === wakesId ? null : id));
      setSpeaking(beat);
      index += 1;
      nextAt = Date.now() + lineTime(beat.line);
    };
    const start = (scene: Scene) => {
      current = scene;
      index = 0;
      speak();
    };
    play.current = start;

    const timer = window.setInterval(() => {
      const element = home.current;
      if (!element) return;
      if (isHushed(element)) {
        if (current) rest();
        return;
      }
      if (current) {
        if (Date.now() >= nextAt) speak();
        return;
      }
      if (!isInView(element)) return;
      if (news.current) {
        const { scene, until } = news.current;
        news.current = null;
        if (Date.now() < until) start(scene);
      } else if (Date.now() >= nextAt) {
        const scene = teller.next(latest.current.residents, latest.current.sleeperId);
        if (scene) start(scene);
      }
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
      play.current = () => {};
      setSpeaking(null);
    };
  }, [hasResidents, isLively, teller]);

  const poke = useCallback((wizardId: string) => {
    const resident = latest.current.residents.find(({ wizard }) => wizard.id === wizardId);
    if (resident) play.current(teller.poke(resident, latest.current.sleeperId === wizardId));
  }, [teller]);

  return { home, residents, speaking, sleeperId: isLively ? sleeperId : null, poke };
};
