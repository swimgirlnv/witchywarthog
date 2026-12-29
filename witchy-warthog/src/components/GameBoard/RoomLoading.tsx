import React from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';

// Shown in place of the board until the online game has arrived.
const RoomLoading: React.FC = () => {
  const { roomStatus, leaveRoom } = useGameState();
  const user = useAuthUser();

  return (
    <main className="ww-board ww-game-over">
      <div className="ww-mat" role="status">
        {roomStatus === 'loading' && <h1>Loading your game…</h1>}
        {roomStatus === 'gone' && user === null && (
          <>
            <h1>Sign in to return to your game</h1>
            <Link to="/" className="ww-confirm">Sign in</Link>
          </>
        )}
        {roomStatus === 'gone' && user && (
          <>
            <h1>This game isn&rsquo;t available</h1>
            <p>It may have been closed, or you may be signed in with a different account.</p>
            <Link to="/join" className="ww-confirm" onClick={leaveRoom}>Back to games</Link>
          </>
        )}
      </div>
    </main>
  );
};

export default RoomLoading;
