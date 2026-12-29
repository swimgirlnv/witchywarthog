import React, { useEffect, useState } from 'react';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { getRecentGames, type SavedGame } from '../../services/profiles';

const RecentGames: React.FC<{ uid: string }> = ({ uid }) => {
  const [games, setGames] = useState<SavedGame[]>([]);
  useEffect(() => {
    let current = true;
    getRecentGames(uid).then(found => { if (current) setGames(found); }).catch(() => {});
    return () => { current = false; };
  }, [uid]);

  if (games.length === 0) return null;
  return (
    <section className="profile-section">
      <h2 className="lobby-section-heading">Recent games (only you see these)</h2>
      <ul className="lobby-player-list friend-list">
        {games.map(game => (
          <li key={`${game.roomCode}-${game.startedAt}`} className="lobby-player-row">
            <span>
              {game.rank === 1 ? '🏆 Won' : `Placed ${game.rank} of ${game.playerCount}`} as {game.kingdom}, {game.score} VP
            </span>
            <span className="profile-note">
              {game.hardestAi ? `Solo, ${AI_DIFFICULTY_LABELS[game.hardestAi]} AI` : 'Online'} · {new Date(game.finishedAt).toLocaleDateString()}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default RecentGames;
