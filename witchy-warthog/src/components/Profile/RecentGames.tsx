import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { useReplays } from '../Replay/useReplays';
import Icon from '../ui/Icon';
import { subscribeToRecentGames, type SavedGame } from '../../services/profiles';

const RecentGames: React.FC<{ uid: string }> = ({ uid }) => {
  const [games, setGames] = useState<SavedGame[]>([]);
  const replays = useReplays(uid);
  useEffect(() => subscribeToRecentGames(uid, setGames), [uid]);

  if (games.length === 0) return null;
  return (
    <section className="hall-panel">
      <h2>Recent games <span className="hall-count">Only you see these</span></h2>
      <ul className="lobby-player-list recent-games">
        {games.map(game => (
          <li key={`${game.roomCode}-${game.startedAt}`} className="lobby-player-row">
            <span>
              {game.rank === 1 ? <><Icon name="trophy" /> {game.queen ? 'Beat Queen Glitterhoof' : 'Won'}</> : game.queen ? 'Lost to Queen Glitterhoof' : `Placed ${game.rank} of ${game.playerCount}`} as {game.kingdom}, {game.score} VP
            </span>
            <span className="profile-note">
              {game.hardestAi ? `Solo, ${AI_DIFFICULTY_LABELS[game.hardestAi]} AI` : game.mode === 'solo' ? 'Solo, learning' : 'Online'} · {new Date(game.finishedAt).toLocaleDateString()}
            </span>
            {replays.has(`${game.roomCode ?? 'solo'}-${game.startedAt}`) && (
              <Link className="profile-btn small" to={`/replay/${game.roomCode ?? 'solo'}-${game.startedAt}`}>Replay</Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default RecentGames;
