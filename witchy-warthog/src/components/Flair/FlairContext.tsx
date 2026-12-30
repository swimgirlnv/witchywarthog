import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { flairOf, PLAIN_FLAIR, type Flair } from '../../profile/flair';
import { useAuthUser } from '../../profile/hooks';
import type { PlayerStats } from '../../profile/stats';
import { subscribeToProfile, subscribeToStats, type Profile } from '../../services/profiles';

// Everyone's flair, by player id. It is read from the profiles, so it is never part of the saved game.
export type Flairs = Record<string, Flair>;

const FlairContext = createContext<Flairs>({});

interface Loaded { profile?: Profile | null; stats?: PlayerStats }

export const FlairProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const user = useAuthUser();
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});

  // Online, a player's id is their account. In a solo game only the viewer has one.
  const soloUid = user && viewerPlayerId ? user.uid : '';
  const key = activeRoomCode ? gameState.players.filter(({ aiDifficulty }) => !aiDifficulty).map(({ id }) => id).sort().join(',') : soloUid;
  const canRead = Boolean(user);

  useEffect(() => {
    if (!key || !canRead) return;
    const take = (uid: string, part: Loaded) => setLoaded(known => ({ ...known, [uid]: { ...known[uid], ...part } }));
    // Without a profile the player simply has no flair, so there is nothing to report.
    const ignore = () => {};
    const stops = key.split(',').flatMap(uid => [
      subscribeToProfile(uid, profile => take(uid, { profile }), ignore),
      subscribeToStats(uid, stats => take(uid, { stats }), ignore),
    ]);
    return () => { stops.forEach(stop => stop()); setLoaded({}); };
  }, [key, canRead]);

  const flairs = useMemo(() => Object.fromEntries(Object.entries(loaded).flatMap(([uid, { profile, stats }]) =>
    (profile && stats ? [[activeRoomCode ? uid : viewerPlayerId, flairOf(profile, stats)]] : []))) as Flairs,
  [activeRoomCode, loaded, viewerPlayerId]);

  return <FlairContext.Provider value={flairs}>{children}</FlairContext.Provider>;
};

export const useFlairs = () => useContext(FlairContext);

export const useFlair = (playerId: string | null): Flair => useFlairs()[playerId ?? ''] ?? PLAIN_FLAIR;

// The flair of whoever is looking at the screen.
export const useMyFlair = () => useFlair(useGameState().viewerPlayerId);
