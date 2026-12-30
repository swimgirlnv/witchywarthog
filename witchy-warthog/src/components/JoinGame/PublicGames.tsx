import React, { useEffect, useState } from 'react';
import {
  GameRoom, joinablePublicRooms, MAX_ROOM_PLAYERS, subscribeToPublicRooms,
} from '../../services/gameRooms';
import { HOUSE_RULES, isQuick } from '../../houseRules';
import { KINGDOMS } from './kingdoms';

interface OpenGames {
  // Null until they have loaded.
  rooms: GameRoom[] | null;
  failed: boolean;
}

interface PublicGamesProps {
  uid: string;
  games: OpenGames;
  onJoin: (code: string) => void;
}

// The public games that still have room.
export const useOpenGames = (uid: string): OpenGames => {
  const [rooms, setRooms] = useState<GameRoom[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    return subscribeToPublicRooms(
      nextRooms => {
        setRooms(nextRooms);
        setFailed(false);
        setNow(Date.now());
      },
      () => setFailed(true),
    );
  }, []);

  // Drops abandoned lobbies even when nothing in the list changes.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(timer);
  }, []);

  return { rooms: rooms && joinablePublicRooms(rooms, uid, now), failed };
};

const PublicGames: React.FC<PublicGamesProps> = ({ uid, games: { rooms, failed }, onJoin }) => {
  const openRooms = rooms ?? [];

  return (
    <section className="public-games" aria-label="Public games">
      <h2 className="lobby-section-heading">Public games</h2>
      {failed && <p className="join-error">Could not load public games. Trying again…</p>}
      {!failed && rooms === null && <p className="public-games-empty">Looking for open games…</p>}
      {!failed && rooms !== null && openRooms.length === 0 && (
        <p className="notice notice-empty">No games are pinned up yet</p>
      )}
      {!failed && openRooms.length > 0 && (
        <ul className="notices">
          {openRooms.map(room => {
            const host = room.players.find(player => player.uid === room.hostUid);
            const hostName = host?.displayName ?? 'Wizard';
            const kingdom = KINGDOMS.find(({ id }) => id === host?.kingdomId);
            const rules = HOUSE_RULES.filter(({ id }) => room.houseRules?.includes(id)).map(({ name }) => name);
            const isIn = room.players.some(player => player.uid === uid);
            return (
              <li key={room.code} className="notice">
                <span className="notice-host">{hostName}&rsquo;s game</span>
                <span className="wax-seal" style={{ '--seal': kingdom?.color } as React.CSSProperties}>
                  {kingdom ? <img src={kingdom.emblem} alt={kingdom.name} /> : <span aria-hidden="true">★</span>}
                </span>
                {room.queen && <span className="notice-rules">Together against Queen Glitterhoof</span>}
                {rules.length > 0 && <span className="notice-rules">House rules: {rules.join(', ')}</span>}
                <span className="notice-count">{room.players.length} of {MAX_ROOM_PLAYERS} players{isQuick(room.houseRules) && ', quick'}{room.friendly && ', friendly'}</span>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={() => onJoin(room.code)}
                  aria-label={`${isIn ? 'Return to' : 'Join'} ${hostName}'s game`}
                >
                  {isIn ? 'Return' : 'Join'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default PublicGames;
