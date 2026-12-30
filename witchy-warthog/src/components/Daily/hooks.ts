import { useCallback, useEffect, useState } from 'react';
import { dayOf, type DailyEntry } from '../../daily';
import type { GameState } from '../../contexts/GameStateContext';
import { otherMember } from '../../services/friends';
import { saveDailyResult, subscribeToDailyEntry } from '../../services/daily';
import { useFriendships } from '../../profile/hooks';
import { resultForPlayer } from '../../profile/stats';

const CLOCK_MS = 20 * 1000;

// Moves on at midnight, also on a page that stays open.
export const useToday = (): string => {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setToday(dayOf(new Date())), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);
  return today;
};

// Undefined while it loads, and null when the player hasn't started that day's challenge.
export const useDailyEntry = (day: string, uid: string | null) => {
  const [loaded, setLoaded] = useState<{ key: string; entry: DailyEntry | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = `${day} ${uid}`;
  useEffect(() => {
    setFailed(false);
    if (!uid) return;
    return subscribeToDailyEntry(day, uid, entry => {
      setLoaded({ key: `${day} ${uid}`, entry });
      setFailed(false);
    }, () => setFailed(true));
  }, [day, uid]);
  return { entry: loaded?.key === key ? loaded.entry : undefined, failed };
};

// The entries of this player and their friends. Null until all of them have loaded.
export const useDailyEntries = (day: string, uid: string) => {
  const { friendships, failed: friendsFailed } = useFriendships(uid);
  const [entries, setEntries] = useState<Record<string, DailyEntry | null>>({});
  const [failed, setFailed] = useState(false);
  const friendUids = friendships?.filter(({ status }) => status === 'accepted').map(entry => otherMember(entry, uid)).sort().join(' ');

  useEffect(() => {
    setEntries({});
    setFailed(false);
    if (friendUids === undefined) return;
    const uids = [uid, ...friendUids.split(' ').filter(Boolean)];
    const stops = uids.map(player => subscribeToDailyEntry(day, player, entry => {
      setEntries(current => ({ ...current, [player]: entry }));
      setFailed(false);
    }, () => setFailed(true)));
    return () => stops.forEach(stop => stop());
  }, [day, uid, friendUids]);

  const count = friendUids === undefined ? null : 1 + friendUids.split(' ').filter(Boolean).length;
  return {
    entries: count !== null && Object.keys(entries).length >= count ? entries : null,
    hasFriends: count === null || count > 1,
    failed: failed || friendsFailed,
  };
};

// Saves the result of a finished daily challenge. Saving it again changes nothing.
export const useSaveDaily = (state: GameState | null, uid: string | null) => {
  const [status, setStatus] = useState<'saving' | 'saved' | 'failed'>('saving');
  const [attempt, setAttempt] = useState(0);
  const daily = state?.gameEnded && state.daily?.uid === uid ? state.daily : null;

  useEffect(() => {
    if (!daily || !state) return;
    const player = state.players.find(({ aiDifficulty }) => !aiDifficulty);
    const result = resultForPlayer(state, player?.id ?? null, null);
    let current = true;
    setStatus('saving');
    saveDailyResult(daily.day, daily.uid, { score: result?.score ?? null, rank: result?.rank ?? 0 })
      .then(() => { if (current) setStatus('saved'); })
      .catch(() => { if (current) setStatus('failed'); });
    return () => { current = false; };
  }, [attempt, daily, state]);

  const retry = useCallback(() => setAttempt(count => count + 1), []);
  return { isDaily: daily !== null, status, retry };
};
