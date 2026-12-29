import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { subscribeToFriendships, type Friendship } from '../services/friends';
import { ensureProfile, getProfile, getStats, subscribeToProfile, type Profile } from '../services/profiles';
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
    return subscribeToProfile(uid, setProfile, onError);
  }, [uid]);
  return { profile, failed };
};

export interface PlayerCard {
  profile: Profile | null;
  stats: PlayerStats;
}

export const usePlayerCard = (uid: string) => {
  const [card, setCard] = useState<PlayerCard | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setCard(null);
    setFailed(false);
    Promise.all([getProfile(uid), getStats(uid)])
      .then(([profile, stats]) => { if (current) setCard({ profile, stats }); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [uid]);
  return { card, failed };
};

export const useFriendships = (uid: string | null) => {
  const [friendships, setFriendships] = useState<Friendship[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFriendships(null);
    setFailed(false);
    if (!uid) return;
    return subscribeToFriendships(uid, setFriendships, () => setFailed(true));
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
