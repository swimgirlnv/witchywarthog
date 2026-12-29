import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { bidRemark } from '../../ai/remarks';
import { kingdomTint } from '../Kingdom/kingdom';
import '../Progress/Magic.css';
import Quote from '../Rival/Quote';
import type { Duel } from '../../duel';

const bidStatus = (duel: Duel, id: string, isOver: boolean) => {
  if (id === duel.leaderId) return `${isOver ? 'Won' : 'Leads'} with ${duel.highestBid} mana`;
  const lastBid = duel.bids[id] ? `Bid ${duel.bids[id]} mana` : '';
  if (duel.shortOfManaIds?.includes(id)) return lastBid ? `${lastBid}, can't go higher` : "Can't afford to bid";
  if (duel.passedIds.includes(id)) return lastBid && isOver ? lastBid : 'Passed';
  if (id === duel.bidderId) return 'Deciding…';
  return lastBid || 'Still to bid';
};

// Everyone in the duel, in the order they bid.
const DuelPlayers: React.FC<{ duel: Duel; isOver?: boolean }> = ({ duel, isOver = false }) => {
  const { gameState, viewerPlayerId } = useGameState();
  const { players } = gameState;
  const remark = isOver ? null : bidRemark(gameState, duel);
  const starterSeat = players.findIndex(player => player.id === duel.starterId);
  return (
    <ol className="ww-duel-players" aria-live="polite">
      {[...players.slice(starterSeat), ...players.slice(0, starterSeat)].map(player => ({ player, id: player.id, name: player.name })).map(({ player, id, name }) => (
        <li
          key={id}
          {...kingdomTint(name)}
          className={`${id === duel.leaderId ? 'leader' : ''} ${!isOver && id === duel.bidderId ? 'bidding' : ''} ${duel.passedIds.includes(id) ? 'passed' : ''}`}
        >
          <strong>{name}{id === viewerPlayerId ? ' (you)' : ''}</strong>
          <span key={duel.bids[id] ?? 0} className={duel.bids[id] ? 'ww-bid' : ''}>{bidStatus(duel, id, isOver)}</span>
          {remark?.playerId === id && <Quote key={remark.line} player={player} line={remark.line} />}
        </li>
      ))}
    </ol>
  );
};

export default DuelPlayers;
