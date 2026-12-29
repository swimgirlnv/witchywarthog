import { useEffect, useRef, useState } from 'react';
import { onWake } from './connection';
import { SAY_HERE_MS, sayHere } from './presence';

// A page can stay open long after its player has walked away.
const IDLE_MS = 3 * 60 * 1000;
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

// Tells the other players of an online game that this one is here.
// Returns true once the game has waited so long for this player that they seem to have walked away.
export const useSayHere = (code: string | null, uid: string | null, isMyMove: boolean): boolean => {
  const [isIdle, setIsIdle] = useState(false);
  const waitingSince = useRef<number | null>(null);

  useEffect(() => {
    waitingSince.current = isMyMove ? Date.now() : null;
  }, [isMyMove]);

  useEffect(() => {
    if (!code || !uid) return;
    let idle = false;
    let sending = false;
    let lastInput = Date.now();

    const say = () => {
      // Without a connection the last one is still on its way, and one is enough.
      if (idle || sending) return;
      sending = true;
      sayHere(code, uid).catch(() => {}).finally(() => { sending = false; });
    };
    const setIdle = (next: boolean) => {
      idle = next;
      setIsIdle(next);
    };
    const tick = () => {
      // Waiting for the others without touching anything is fine.
      if (!idle && waitingSince.current !== null && Date.now() - Math.max(lastInput, waitingSince.current) > IDLE_MS) setIdle(true);
      say();
    };
    const onInput = () => {
      lastInput = Date.now();
      if (!idle) return;
      setIdle(false);
      say();
    };
    const onVisible = () => { if (document.visibilityState === 'visible') onInput(); };

    say();
    const timer = setInterval(tick, SAY_HERE_MS);
    const stopWaking = onWake(say);
    INPUTS.forEach(name => window.addEventListener(name, onInput, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      stopWaking();
      INPUTS.forEach(name => window.removeEventListener(name, onInput));
      document.removeEventListener('visibilitychange', onVisible);
      setIsIdle(false);
    };
  }, [code, uid]);

  return isIdle;
};
