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

const RELOADED_AT_KEY = 'witchyWarthog.reloadedAt';
const MIN_RELOAD_GAP_MS = 60 * 1000;
const isFirestoreCrash = (error: unknown) => /FIRESTORE .*INTERNAL ASSERTION FAILED/.test(String((error as Error)?.message ?? error));

// Firestore can break for good: from then on it answers nothing, and only loading the page again helps.
// The game is saved after every move, so the player comes back to where they were.
const reloadAfterCrash = (error: unknown) => {
  if (!isFirestoreCrash(error)) return;
  const reloadedAt = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
  if (Date.now() - reloadedAt < MIN_RELOAD_GAP_MS) return;
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
  window.location.reload();
};

// Called once, when the app starts.
export const watchConnection = () => {
  window.addEventListener('error', event => reloadAfterCrash(event.error ?? event.message));
  window.addEventListener('unhandledrejection', event => reloadAfterCrash(event.reason));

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
