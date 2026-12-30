import { useEffect, useRef, useState } from 'react';
import { auth } from '../firebaseConfig';
import { onWake } from '../services/connection';
import { listenToStatus, sayStatus, type Whereabouts } from '../services/playerStatus';
import { everySecond } from '../services/ticker';

const SAY_MS = 60 * 1000;
// A tab in the background only speaks when no other tab of this player does.
const BACKGROUND_SAY_MS = 75 * 1000;
// Room for two missed ones.
export const SILENT_MS = 180 * 1000;
// A page can stay open long after its player has walked away.
const IDLE_MS = 15 * 60 * 1000;
const GOODBYE_MS = 1500;
const LAST_SAID_KEY = 'witchyWarthog.statusSaidAt';
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

export const isTimeToSay = (now: number, lastSaid: number, lastInput: number, isHidden: boolean, isNews: boolean) => {
  if (now - lastInput > IDLE_MS) return false;
  if (isHidden) return now - lastSaid >= BACKGROUND_SAY_MS;
  return isNews || now - lastSaid >= SAY_MS;
};

let hasLeft = false;

// Before signing out, because nobody can write their status afterwards.
export const sayGoodbye = async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  hasLeft = true;
  // Without a connection this never finishes, and signing out must still work.
  await Promise.race([
    sayStatus(uid, { status: 'offline' }).catch(() => {}),
    new Promise(resolve => setTimeout(resolve, GOODBYE_MS)),
  ]);
};

// Keeps telling this player's friends where they are.
export const useSayStatus = (uid: string | null, getWhereabouts: () => Whereabouts) => {
  const latest = useRef(getWhereabouts);
  latest.current = getWhereabouts;

  useEffect(() => {
    if (!uid) return;
    hasLeft = false;
    let lastInput = Date.now();
    let said = '';
    let sending = false;

    const tick = () => {
      if (hasLeft || sending) return;
      const whereabouts = latest.current();
      const words = JSON.stringify(whereabouts);
      const now = Date.now();
      const lastSaid = Number(localStorage.getItem(LAST_SAID_KEY)) || 0;
      if (!isTimeToSay(now, lastSaid, lastInput, document.hidden, words !== said)) return;
      sending = true;
      said = words;
      localStorage.setItem(LAST_SAID_KEY, String(now));
      // A missed one is made up for by the next.
      sayStatus(uid, whereabouts).catch(() => {}).finally(() => { sending = false; });
    };
    const onInput = () => { lastInput = Date.now(); };
    // Another tab may have said something else in the meantime.
    const onVisible = () => {
      if (document.hidden) return;
      onInput();
      said = '';
      tick();
    };

    tick();
    const stopTicking = everySecond(tick);
    const stopWaking = onWake(onVisible);
    INPUTS.forEach(name => window.addEventListener(name, onInput, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopTicking();
      stopWaking();
      INPUTS.forEach(name => window.removeEventListener(name, onInput));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [uid]);
};

// Where a friend is. Null until it is known, and for players who aren't friends.
export const useFriendStatus = (uid: string): Whereabouts | null => {
  const [whereabouts, setWhereabouts] = useState<Whereabouts | null>(null);

  useEffect(() => {
    setWhereabouts(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let previous: number | null = null;
    const stop = listenToStatus(uid, said => {
      clearTimeout(timer);
      if (!said) {
        setWhereabouts({ status: 'offline' });
        return;
      }
      const { seenAt, ...rest } = said;
      // This computer's clock can be wrong, so only the first time comes from the server. After that, news means now.
      const silentFor = previous === null ? Math.max(0, Date.now() - seenAt) : 0;
      previous = seenAt;
      if (silentFor >= SILENT_MS) {
        setWhereabouts({ status: 'offline' });
        return;
      }
      setWhereabouts(rest);
      timer = setTimeout(() => setWhereabouts({ status: 'offline' }), SILENT_MS - silentFor);
    }, () => {
      clearTimeout(timer);
      setWhereabouts(null);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [uid]);

  return whereabouts;
};
