import React from 'react';
import type { Player } from '../../contexts/GameStateContext';
import { playerPicture } from '../Kingdom/portrait';
import './Quote.css';

// An AI rival's face with a speech bubble.
const Quote: React.FC<{ player: Player; line: string; named?: boolean }> = ({ player, line, named = false }) => (
  <span className="ww-quote">
    <img className="ww-portrait" src={playerPicture(player)?.src} alt="" />
    <span className="ww-quote-line">
      {named && <strong>{player.name}</strong>}
      <q>{line}</q>
    </span>
  </span>
);

export default Quote;
