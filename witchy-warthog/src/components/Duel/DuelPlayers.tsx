import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { ownName } from '../../names';
import { kingdomBeside, kingdomTint } from '../Kingdom/kingdom';
import '../Progress/Magic.css';
import Quote from '../Rival/Quote';
import type { Duel } from '../../duel';

export interface BidLine {
  playerId: string;
  line: string;
  onNext?: () => void;
}

const bidStatus = (duel: Duel, id: string, isOver: boolean) => {
  if (id === duel.leaderId) return `${isOver ? 'Won' : 'Leads'} with ${duel.highestBid} mana`;
  const lastBid = duel.bids[id] ? `Bid ${duel.bids[id]} mana` : '';
  if (duel.shortOfManaIds?.includes(id)) return lastBid ? `${lastBid}, can't go higher` : "Can't afford to bid";
  if (duel.passedIds.includes(id)) return lastBid && isOver ? lastBid : 'Passed';
  if (id === duel.bidderId) return 'Deciding…';
  return lastBid || 'Still to bid';
};

// Everyone in the duel, in the order they bid.
const DuelPlayers: React.FC<{ duel: Duel; isOver?: boolean; bidLine?: BidLine }> = ({ duel, isOver = false, bidLine }) => {
  const { gameState, viewerPlayerId } = useGameState();
  const { players } = gameState;
  const starterSeat = players.findIndex(player => player.id === duel.starterId);
  return (
    <ol className="ww-duel-players" aria-live="polite">
      {[...players.slice(starterSeat), ...players.slice(0, starterSeat)].map(player => ({ player, id: player.id })).map(({ player, id }) => (
        <li
          key={id}
          {...kingdomTint(player.name)}
          className={`${id === duel.leaderId ? 'leader' : ''} ${!isOver && id === duel.bidderId ? 'bidding' : ''} ${duel.passedIds.includes(id) ? 'passed' : ''}`}
        >
          <strong>{ownName(player)}{kingdomBeside(player) && <span className="ww-duel-kingdom"> · {kingdomBeside(player)}</span>}{id === viewerPlayerId ? ' (you)' : ''}</strong>
          <span key={duel.bids[id] ?? 0} className={duel.bids[id] ? 'ww-bid' : ''}>{bidStatus(duel, id, isOver)}</span>
          {bidLine?.playerId === id && <Quote player={player} line={bidLine.line} onNext={bidLine.onNext} />}
        </li>
      ))}
    </ol>
  );
};

export default DuelPlayers;
