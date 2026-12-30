import React, { useEffect, useState } from 'react';
import {
  GameRoom, joinablePublicRooms, MAX_ROOM_PLAYERS, subscribeToPublicRooms,
} from '../../services/gameRooms';
import { HOUSE_RULES, isQuick } from '../../houseRules';
import { usePlayerCard } from '../../profile/hooks';
import { shownAvatar } from '../../profile/rewards';
import Avatar from '../Profile/Avatar';

interface PublicGamesProps {
  uid: string;
  busy: boolean;
  onJoin: (code: string) => void;
}

const OpenGame: React.FC<PublicGamesProps & { room: GameRoom }> = ({ room, uid, busy, onJoin }) => {
  const { card } = usePlayerCard(room.hostUid);
  const hostName = room.players.find(player => player.uid === room.hostUid)?.displayName ?? 'Wizard';
  const rules = HOUSE_RULES.filter(({ id }) => room.houseRules?.includes(id)).map(({ name }) => name);
  const isIn = room.players.some(player => player.uid === uid);
  const about = [
    `${room.players.length} of ${MAX_ROOM_PLAYERS} players`,
    room.queen && 'together against Queen Glitterhoof',
    isQuick(room.houseRules) && 'quick',
    room.friendly && 'friendly',
    rules.length > 0 && `house rules: ${rules.join(', ')}`,
  ].filter(Boolean).join(', ');
  return (
    <li>
      <span className="profile-avatar small" aria-hidden="true">{card && <Avatar id={shownAvatar(card.profile?.avatar ?? '', card.stats).id} />}</span>
      <span><strong>{hostName}</strong><small>{about}</small></span>
      <button type="button" className="hall-btn" onClick={() => onJoin(room.code)} disabled={busy} aria-label={`${isIn ? 'Return to' : 'Join'} ${hostName}'s game`}>
        {isIn ? 'Return' : 'Join'}
      </button>
    </li>
  );
};

const PublicGames: React.FC<PublicGamesProps> = ({ uid, busy, onJoin }) => {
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

  const openRooms = joinablePublicRooms(rooms ?? [], uid, now);

  return (
    <section className="public-games" aria-label="Open games">
      <h3>Open games</h3>
      {failed && <p className="join-error">Could not load the open games. Trying again…</p>}
      {!failed && rooms !== null && openRooms.length === 0 && <p className="public-games-empty">None right now</p>}
      {!failed && openRooms.length > 0 && (
        <ul className="open-games">
          {openRooms.map(room => <OpenGame key={room.code} room={room} uid={uid} busy={busy} onJoin={onJoin} />)}
        </ul>
      )}
    </section>
  );
};

export default PublicGames;
