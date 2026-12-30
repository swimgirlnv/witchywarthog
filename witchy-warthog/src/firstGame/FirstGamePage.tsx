import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameState } from '../contexts/GameStateContext';
import { useAuthUser, useMyProfile } from '../profile/hooks';
import { buildFirstGame } from './firstGame';

const NAME_WAIT_MS = 2500;

// Opening /first-game starts the guided game right away, with or without an account.
const FirstGamePage: React.FC = () => {
  const { startLocalGame } = useGameState();
  const navigate = useNavigate();
  const user = useAuthUser();
  const { profile, failed } = useMyProfile(user?.uid ?? null);
  const [isLate, setIsLate] = useState(false);
  const hasStarted = useRef(false);

  // The player's name is nice to have, but not worth a long wait.
  useEffect(() => {
    const timer = setTimeout(() => setIsLate(true), NAME_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const isReady = user === null || profile !== null || failed || isLate;
  useEffect(() => {
    if (!isReady || hasStarted.current) return;
    hasStarted.current = true;
    startLocalGame(buildFirstGame(profile?.displayName));
    navigate('/game', { replace: true });
  }, [isReady, navigate, profile, startLocalGame]);

  return null;
};

export default FirstGamePage;
