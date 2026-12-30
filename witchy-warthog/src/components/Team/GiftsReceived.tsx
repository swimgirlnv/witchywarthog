import React from 'react';
import { useGameState, type Player } from '../../contexts/GameStateContext';
import { callName } from '../../names';
import { giftSize } from '../../team';
import Icon from '../ui/Icon';
import { MANA_ICON } from '../ui/gameInfo';
import Reagents from '../ui/Reagents';
import './Team.css';

// What teammates gave this player since their last turn.
const GiftsReceived: React.FC<{ player: Player }> = ({ player }) => {
  const { gameState: { gifts = [], players } } = useGameState();
  const received = gifts.filter(({ toId }) => toId === player.id);
  if (received.length === 0) return null;
  return (
    <ul className="gifts" role="status">
      {received.map((gift, index) => {
        const from = players.find(({ id }) => id === gift.fromId);
        return (
          <li key={index}>
            <Icon name="heart" /> <strong>From {from && callName(from)}</strong>
            {giftSize(gift) > 0 && <Reagents bundle={gift.reagents} named />}
            {gift.mana > 0 && <span><img src={MANA_ICON} alt="" /> {gift.mana} mana</span>}
          </li>
        );
      })}
    </ul>
  );
};

export default GiftsReceived;
