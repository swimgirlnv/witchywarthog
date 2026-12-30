import { useEffect, useState } from 'react';
import { AWAY_SECONDS, listenToPresence } from '../../services/presence';

// A little longer than the server's own limit.
const AWAY_MS = (AWAY_SECONDS + 2) * 1000;

// The other players who are not at the table: they left, or have been silent for too long to have a say.
// Someone whose news hasn't loaded yet counts as there. Pass no code to stop listening.
export const useAbsentPlayers = (code: string | null, uids: string[]): string[] => {
  const [absent, setAbsent] = useState<string[]>([]);
  const key = uids.join(' ');

  useEffect(() => {
    setAbsent([]);
    if (!code || !key) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const startedAt = Date.now();
    const mark = (uid: string, isAbsent: boolean) =>
      setAbsent(current => (current.includes(uid) === isAbsent ? current : isAbsent ? [...current, uid] : current.filter(id => id !== uid)));
    const stops = key.split(' ').map(uid => listenToPresence(code, uid, (seenAt, hasLeft) => {
      clearTimeout(timers.get(uid));
      const timeLeft = hasLeft ? 0 : AWAY_MS - (Date.now() - (seenAt ?? startedAt));
      mark(uid, timeLeft <= 0);
      if (timeLeft > 0) timers.set(uid, setTimeout(() => mark(uid, true), timeLeft));
    }));
    return () => {
      stops.forEach(stop => stop());
      timers.forEach(timer => clearTimeout(timer));
    };
  }, [code, key]);

  return absent;
};
