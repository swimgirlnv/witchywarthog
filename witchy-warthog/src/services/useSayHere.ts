import { useEffect, useRef, useState } from 'react';
import { onWake } from './connection';
import { AWAY_SECONDS, SAY_HERE_MS, sayHere } from './presence';
import { everySecond } from './ticker';

// A page can stay open long after its player has walked away.
const IDLE_MS = 3 * 60 * 1000;
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

// Tells the other players of an online game that this one is here.
// Once the game has waited so long for this player that they seem to have walked away, it stops doing so
// and returns when an AI player will move for them. Until then it returns null.
export const useSayHere = (code: string | null, uid: string | null, isMyMove: boolean, isPaused: boolean): number | null => {
  const [playsAt, setPlaysAt] = useState<number | null>(null);
  const waitingSince = useRef<number | null>(null);
  const wasPaused = useRef(isPaused);
  const comeBack = useRef(() => {});

  useEffect(() => {
    waitingSince.current = isMyMove ? Date.now() : null;
  }, [isMyMove]);

  useEffect(() => {
    if (!code || !uid) return;
    let idle = false;
    let sending = false;
    let lastInput = Date.now();
    let lastSaid = 0;
    let pointerAt = '';

    const say = () => {
      // Without a connection the last one is still on its way, and one is enough.
      if (idle || sending) return;
      sending = true;
      lastSaid = Date.now();
      sayHere(code, uid).catch(() => {}).finally(() => { sending = false; });
    };
    const tick = () => {
      if (idle) return;
      const now = Date.now();
      // Waiting for the others without touching anything is fine.
      const seemsGone = waitingSince.current !== null && now - Math.max(lastInput, waitingSince.current) > IDLE_MS;
      if (seemsGone || now - lastSaid >= SAY_HERE_MS) say();
      if (!seemsGone) return;
      // The others count from the last time they heard from this player, which is now.
      idle = true;
      setPlaysAt(now + AWAY_SECONDS * 1000);
    };
    comeBack.current = () => {
      lastInput = Date.now();
      if (!idle) return;
      idle = false;
      setPlaysAt(null);
      say();
    };
    const onInput = (event: Event) => {
      if (event.type === 'pointermove') {
        // Browsers also report this when the page moves under a mouse that lies still.
        const { screenX, screenY } = event as PointerEvent;
        const at = `${screenX} ${screenY}`;
        if (at === pointerAt) return;
        pointerAt = at;
      }
      comeBack.current();
    };
    const onVisible = () => { if (document.visibilityState === 'visible') comeBack.current(); };

    say();
    const stopTicking = everySecond(tick);
    const stopWaking = onWake(say);
    INPUTS.forEach(name => window.addEventListener(name, onInput, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopTicking();
      stopWaking();
      INPUTS.forEach(name => window.removeEventListener(name, onInput));
      document.removeEventListener('visibilitychange', onVisible);
      setPlaysAt(null);
    };
  }, [code, uid]);

  // After a pause everyone gets the full time again.
  useEffect(() => {
    if (wasPaused.current && !isPaused) comeBack.current();
    wasPaused.current = isPaused;
  }, [isPaused]);

  return isMyMove ? playsAt : null;
};
