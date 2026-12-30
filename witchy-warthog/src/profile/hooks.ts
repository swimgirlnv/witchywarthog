import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { subscribeToFriendships, type Friendship } from '../services/friends';
import { ensureProfile, subscribeToProfile, subscribeToStats, type Profile } from '../services/profiles';
import { startSpellbook, subscribeToSpellbook } from '../services/spellbook';
import type { Spellbook } from './spellbook';
import type { PlayerStats } from './stats';

// Undefined until Firebase has checked the saved sign-in.
export const useAuthUser = () => {
  const [user, setUser] = useState<User | null | undefined>(auth.currentUser ?? undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
};

// The signed-in player's own profile, created on first use.
export const useMyProfile = (uid: string | null) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setProfile(null);
    setFailed(false);
    if (!uid) return;
    const onError = () => setFailed(true);
    ensureProfile(uid).catch(onError);
    return subscribeToProfile(uid, nextProfile => {
      setProfile(nextProfile);
      if (nextProfile) setFailed(false);
    }, onError);
  }, [uid]);
  return { profile, failed };
};

export interface PlayerCard {
  profile: Profile | null;
  stats: PlayerStats;
}

export const usePlayerCard = (uid: string) => {
  // Undefined until each one has loaded.
  const [profile, setProfile] = useState<Profile | null | undefined>();
  const [stats, setStats] = useState<PlayerStats | undefined>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setProfile(undefined);
    setStats(undefined);
    setFailed(false);
    const onError = () => setFailed(true);
    const stopProfile = subscribeToProfile(uid, nextProfile => { setProfile(nextProfile); setFailed(false); }, onError);
    const stopStats = subscribeToStats(uid, nextStats => { setStats(nextStats); setFailed(false); }, onError);
    return () => { stopProfile(); stopStats(); };
  }, [uid]);
  const card = useMemo<PlayerCard | null>(
    () => (profile === undefined || stats === undefined ? null : { profile, stats }),
    [profile, stats],
  );
  return { card, failed };
};

// Null while it loads. The viewer's own book is started on first use.
export const useSpellbook = (uid: string | null, isOwn: boolean) => {
  const [book, setBook] = useState<Spellbook | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setBook(null);
    setFailed(false);
    if (!uid) return;
    const onError = () => setFailed(true);
    let isStarting = false;
    return subscribeToSpellbook(uid, nextBook => {
      if (nextBook || !isOwn) {
        setBook(nextBook ?? {});
        setFailed(false);
      } else if (!isStarting) {
        isStarting = true;
        startSpellbook(uid).catch(() => { isStarting = false; onError(); });
      }
    }, onError);
  }, [isOwn, uid]);
  return { book, failed };
};

export const useFriendships = (uid: string | null) => {
  const [friendships, setFriendships] = useState<Friendship[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFriendships(null);
    setFailed(false);
    if (!uid) return;
    return subscribeToFriendships(uid, nextFriendships => {
      setFriendships(nextFriendships);
      setFailed(false);
    }, () => setFailed(true));
  }, [uid]);
  return { friendships, failed };
};

// Runs a button's request, blocks double clicks and keeps a message if it fails.
export const useRequest = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (request: () => Promise<unknown>, failureMessage: string) => {
    setBusy(true);
    setError('');
    try {
      await request();
      return true;
    } catch {
      setError(failureMessage);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
};
