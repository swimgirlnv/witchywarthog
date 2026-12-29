import { signOut } from 'firebase/auth';
import { auth } from '../firebaseConfig';

// Players stay signed in on a device until they haven't opened the game there for this many days.
export const STAY_SIGNED_IN_DAYS = 30;

export const LAST_VISIT_KEY = 'witchy-warthog:last-visit';
const DAY_MS = 24 * 60 * 60 * 1000;
const RECORD_VISIT_MS = 60 * 60 * 1000;

// Without a readable last visit, the player keeps their sign-in and the days count from now.
export const isSignInExpired = (lastVisit: string | null, now: number) => {
  const visitedAt = Number(lastVisit);
  return visitedAt > 0 && now - visitedAt > STAY_SIGNED_IN_DAYS * DAY_MS;
};

const recordVisit = () => localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));

// Checks only when the page loads, so a sign-in never ends while someone is playing.
export const startSignInTimer = async () => {
  const expired = isSignInExpired(localStorage.getItem(LAST_VISIT_KEY), Date.now());
  if (expired) await signOut(auth);
  recordVisit();
  setInterval(recordVisit, RECORD_VISIT_MS);
  document.addEventListener('visibilitychange', recordVisit);
};
