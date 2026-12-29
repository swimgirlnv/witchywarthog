import React, { useEffect, useState } from 'react';
import { deleteGameInvite, subscribeToGameInvites, type GameInvite } from '../../services/gameInvites';
import { usePlayerNames } from './usePlayerNames';

interface GameInvitesProps {
  uid: string;
  busy: boolean;
  onJoin: (code: string) => void;
}

const GameInvites: React.FC<GameInvitesProps> = ({ uid, busy, onJoin }) => {
  const [invites, setInvites] = useState<GameInvite[]>([]);

  useEffect(() => {
    // Without invites, the code box and public list still work.
    return subscribeToGameInvites(uid, setInvites, () => setInvites([]));
  }, [uid]);

  const names = usePlayerNames(invites.map(invite => invite.from));

  // An answered invite is done with, whether or not the game is still open.
  const dismiss = (code: string) => {
    deleteGameInvite(code, uid).catch(() => {});
  };

  if (invites.length === 0) return null;

  return (
    <section className="game-invites" aria-label="Game invites">
      <h2 className="lobby-section-heading">Invites From Friends</h2>
      <ul className="public-games-list">
        {invites.map(invite => {
          const friendName = names[invite.from] ?? 'A friend';
          return (
            <li key={invite.code} className="lobby-player-row">
              <span className="public-game-host">{friendName} invited you</span>
              <button
                type="button"
                className="copy-btn"
                disabled={busy}
                aria-label={`Join ${friendName}'s game`}
                onClick={() => {
                  onJoin(invite.code);
                  dismiss(invite.code);
                }}
              >
                Join
              </button>
              <button
                type="button"
                className="lobby-remove-btn"
                aria-label={`Dismiss the invite from ${friendName}`}
                onClick={() => dismiss(invite.code)}
              >
                Dismiss
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default GameInvites;
