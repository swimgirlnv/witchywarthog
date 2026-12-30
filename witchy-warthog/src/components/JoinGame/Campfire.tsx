import React, { useEffect, useRef, useState } from 'react';
import { usePlayerCard } from '../../profile/hooks';
import { flairOf } from '../../profile/flair';
import { shownAvatar, shownTitle } from '../../profile/rewards';
import Avatar from '../Profile/Avatar';
import { MAX_ROOM_PLAYERS, type GameRoom, type RoomPlayer } from '../../services/gameRooms';
import { useSlowComputer } from '../LivingBoard/LivingBoard';
import MagicStar from '../Flair/MagicStar';
import { kingdomTint } from '../Kingdom/kingdom';
import WizardFigure from '../Kingdom/WizardFigure';
import { useWorkingPotion } from '../Potions/activePotion';
import BrewCorner from '../Potions/BrewCorner';
import Hexed from '../Potions/Hexed';
import HexName from '../Potions/HexName';
import { painted } from '../ui/painted';
import AddFriendButton from '../Profile/AddFriendButton';
import { KINGDOMS } from './kingdoms';
import { clearLeavers, takeSeats, type Seats } from './seats';
import './Campfire.css';

// As long as the smoke in Campfire.css.
const SMOKE_MS = 1300;
const PUFFS = 9;
const EMBERS = 8;

const EMPTY_SEATS: Seats = Array.from({ length: MAX_ROOM_PLAYERS }, () => null);

const useSeats = (players: RoomPlayer[]) => {
  const [seats, setSeats] = useState(() => takeSeats(EMPTY_SEATS, players));
  useEffect(() => setSeats(current => takeSeats(current, players)), [players]);

  const isSomeoneLeaving = seats.some(seat => seat?.isLeaving);
  useEffect(() => {
    if (!isSomeoneLeaving) return;
    const timer = setTimeout(() => setSeats(clearLeavers), SMOKE_MS);
    return () => clearTimeout(timer);
  }, [isSomeoneLeaving, seats]);
  return seats;
};

const Smoke: React.FC = () => (
  <span className="camp-smoke" aria-hidden="true">
    {Array.from({ length: PUFFS }, (_, index) => <i key={index} />)}
  </span>
);

const FLAME_SHAPES = [
  'M50 4c4 22 14 28 19 44 3-6 4-11 3-18 10 14 16 28 16 46 0 25-16 38-38 38S12 101 12 78c0-17 8-27 13-40 3 9 5 14 9 18 0-20 6-36 16-52Z',
  'M53 34c0 14 17 24 17 48 0 19-8 30-20 30S29 101 29 84c0-12 6-18 10-29 3 6 4 9 7 12-1-12 1-23 7-33Z',
  'M50 66c2 9 10 14 10 27 0 11-4 18-10 18s-10-7-10-17c0-11 8-17 10-28Z',
];

// Each flame is a picture of its own, so that the browser can move it without drawing it again.
const FLAMES = (
  <div className="camp-flames">
    {FLAME_SHAPES.map(shape => <svg key={shape} viewBox="0 0 100 120"><path d={shape} /></svg>)}
  </div>
);

// The fire flares in the color of each kingdom as it is chosen, and roars once everyone has one.
const Fire: React.FC<{ players: RoomPlayer[]; isReady: boolean }> = ({ players, isReady }) => {
  const [flare, setFlare] = useState({ count: 0, color: '' });
  const known = useRef(new Map(players.map(({ uid, kingdomId }) => [uid, kingdomId])));

  useEffect(() => {
    const changed = players.find(({ uid, kingdomId }) => kingdomId && known.current.get(uid) !== kingdomId);
    known.current = new Map(players.map(({ uid, kingdomId }) => [uid, kingdomId]));
    const color = KINGDOMS.find(({ id }) => id === changed?.kingdomId)?.color;
    if (color) setFlare(({ count }) => ({ count: count + 1, color }));
  }, [players]);

  return (
    <div className={`camp-fire ${isReady ? 'roaring' : ''}`} aria-hidden="true">
      <div className="camp-glow" />
      {FLAMES}
      {flare.count > 0 && (
        <div key={flare.count} className="camp-flare" style={{ '--flare': flare.color } as React.CSSProperties}>
          {FLAMES}
        </div>
      )}
      <img className="camp-logs" src={painted('campfire-logs')} width="390" height="150" alt="" />
      {Array.from({ length: EMBERS }, (_, index) => <i key={index} className="camp-ember" />)}
    </div>
  );
};

interface CamperProps {
  player: RoomPlayer;
  isLeaving: boolean;
  isRoomHost: boolean;
  uid: string | null;
  onRemove?: (uid: string) => void;
}

const Camper: React.FC<CamperProps> = ({ player, isLeaving, isRoomHost, uid, onRemove }) => {
  const { card } = usePlayerCard(player.uid);
  const kingdom = KINGDOMS.find(({ id }) => id === player.kingdomId);
  const title = card?.profile && shownTitle(card.profile.title, card.stats);
  const hex = useWorkingPotion(card?.profile?.hex);
  const isOther = player.uid !== uid;
  return (
    <div className={`camper ${isLeaving ? 'leaving' : ''}`} aria-hidden={isLeaving || undefined} {...kingdomTint(kingdom?.name)}>
      <div className="camp-figure" aria-hidden="true">
        <MagicStar colors={card?.profile ? flairOf(card.profile, card.stats).circle.colors : []} />
        <span className="camp-wizard" key={kingdom?.id ?? 'none'}><Hexed hexId={hex?.id}><WizardFigure hexId={hex?.id} /></Hexed></span>
        {kingdom && <img className="camp-emblem" src={kingdom.emblem} alt="" />}
      </div>
      {/* They also change in a puff of smoke. */}
      <Smoke key={isLeaving ? 'leaving' : hex?.id ?? 'arriving'} />
      <div className="camp-label">
        <strong>
          {card?.profile && <span className="camp-avatar" aria-hidden="true"><Avatar id={shownAvatar(card.profile.avatar, card.stats).id} /></span>}
          {player.displayName}
        </strong>
        {isRoomHost && <span className="host-badge">Host</span>}
        {title && <span className="player-title">{title}</span>}
        <span className="camp-kingdom">{kingdom?.name ?? 'Choosing a kingdom…'}</span>
        {hex && <HexName potion={hex} />}
        {isOther && uid && !isLeaving && (
          <div className="camp-buttons">
            <AddFriendButton uid={uid} otherUid={player.uid} />
            {onRemove && (
              <button
                type="button"
                className="lobby-remove-btn"
                onClick={() => onRemove(player.uid)}
                aria-label={`Remove ${player.displayName} from this game`}
              >
                Remove
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface CampfireProps {
  room: GameRoom | null;
  uid: string | null;
  onRemove?: (uid: string) => void;
}

const NOBODY: RoomPlayer[] = [];

// Everyone in the lobby, around a fire.
const Campfire: React.FC<CampfireProps> = ({ room, uid, onRemove }) => {
  const players = room?.players ?? NOBODY;
  const seats = useSeats(players);
  const isSlow = useSlowComputer();
  const isReady = players.length > 0 && players.every(({ kingdomId }) => kingdomId !== null);
  return (
    <section className="camp" aria-labelledby="lobby-players-heading">
      <h2 id="lobby-players-heading">
        Players <span className="hall-count">{players.length} of {MAX_ROOM_PLAYERS}</span>
      </h2>
      {room && uid && <BrewCorner uid={uid} isStill={isSlow} />}
      {room && <Fire players={players} isReady={isReady} />}
      <ul className="camp-seats">
        {seats.map((seat, index) => (
          <li key={index} data-progress={seat ? `player-${seat.player.uid}` : undefined} className={`camp-seat ${seat ? '' : 'empty'}`} aria-hidden={!seat || undefined}>
            {seat ? (
              <Camper
                key={seat.player.uid}
                player={seat.player}
                isLeaving={seat.isLeaving}
                isRoomHost={seat.player.uid === room?.hostUid}
                uid={uid}
                onRemove={onRemove}
              />
            ) : <div className="camp-figure"><MagicStar colors={[]} /></div>}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Campfire;
