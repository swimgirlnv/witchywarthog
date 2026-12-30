import React from 'react';
import type { Player } from '../../contexts/GameStateContext';
import { playerPicture } from '../Kingdom/portrait';
import './Quote.css';

// An AI rival's face with a speech bubble. While the game waits for the player to read it, they can move it along.
const Quote: React.FC<{ player: Player; line: string; named?: boolean; onNext?: () => void }> = ({ player, line, named = false, onNext }) => (
  <span className="ww-quote">
    <img className="ww-portrait" src={playerPicture(player)?.src} alt="" />
    <span className="ww-quote-line">
      {named && <strong>{player.name}</strong>}
      <q>{line}</q>
      {onNext && <button type="button" className="ww-quote-next" onClick={onNext}>Next ›</button>}
    </span>
  </span>
);

export default Quote;
