import { onAuthStateChanged } from 'firebase/auth';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

// Firestore reconnects by itself, but after a hidden window, sleep or a change of network it can take a minute
// or more to notice that the old connection is dead. These helpers make it start a new one right away.

const HIDDEN_LONG_ENOUGH_MS = 5 * 1000;
const CLOCK_TICK_MS = 5 * 1000;
// The timer can only run this late if the computer was asleep or the page was frozen.
const ASLEEP_MS = 30 * 1000;
const MIN_RECONNECT_GAP_MS = 3 * 1000;

const wakeListeners = new Set<() => void>();
let lastReconnect = 0;

// Calls back when the page becomes usable again, or when the player signs in.
export const onWake = (listener: () => void): (() => void) => {
  wakeListeners.add(listener);
  return () => { wakeListeners.delete(listener); };
};

const wakeAll = () => [...wakeListeners].forEach(listener => listener());

export const reconnect = () => {
  if (Date.now() - lastReconnect < MIN_RECONNECT_GAP_MS) return;
  lastReconnect = Date.now();
  // Always turn it back on, even if turning it off failed.
  disableNetwork(db).catch(() => {}).then(() => enableNetwork(db)).catch(() => {});
};

const wake = () => {
  reconnect();
  wakeAll();
};

// Called once, when the app starts.
export const watchConnection = () => {
  let hiddenAt: number | null = document.visibilityState === 'hidden' ? Date.now() : null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    const wasHiddenFor = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (wasHiddenFor >= HIDDEN_LONG_ENOUGH_MS) wake();
  });

  window.addEventListener('online', wake);
  window.addEventListener('pageshow', event => { if (event.persisted) wake(); });

  let lastTick = Date.now();
  setInterval(() => {
    const late = Date.now() - lastTick - CLOCK_TICK_MS;
    lastTick = Date.now();
    // Browsers also slow down timers in hidden windows. Those catch up when they are shown.
    if (late > ASLEEP_MS && document.visibilityState === 'visible') wake();
  }, CLOCK_TICK_MS);

  onAuthStateChanged(auth, user => { if (user) wakeAll(); });
};
