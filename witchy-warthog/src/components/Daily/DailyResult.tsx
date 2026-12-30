import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { dayName } from '../../daily';
import { useAuthUser } from '../../profile/hooks';
import DailyBoard from './DailyBoard';
import { useSaveDaily } from './hooks';
import '../JoinGame/JoinGame.css';
import '../JoinGame/GameHall.css';
import '../Profile/Profile.css';
import './Daily.css';

// On the game over screen of a daily challenge: saves the score and shows where it stands.
const DailyResult: React.FC = () => {
  const { gameState } = useGameState();
  const uid = useAuthUser()?.uid ?? null;
  const { isDaily, status, retry } = useSaveDaily(gameState, uid);
  if (!isDaily || !uid || !gameState.daily) return null;

  return (
    <section className="hall hall-panel daily-result" aria-labelledby="daily-result-heading">
      <h2 id="daily-result-heading">Daily challenge</h2>
      <p className="daily-note">{dayName(gameState.daily.day)}</p>
      {status === 'failed' && (
        <p className="join-error" role="alert">
          Your score could not be saved. <button type="button" className="profile-btn small" onClick={retry}>Try again</button>
        </p>
      )}
      <DailyBoard day={gameState.daily.day} uid={uid} />
    </section>
  );
};

export default DailyResult;
