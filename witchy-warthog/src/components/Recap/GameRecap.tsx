import React, { useMemo, useState } from 'react';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { recapMoments } from '../../recap';
import { kingdomTint } from '../Kingdom/kingdom';
import { momentArt } from './momentArt';
import ShareRecap from './ShareRecap';
import './Recap.css';

const MOMENT_MS = 250;
const wait = (ms: number) => ({ '--wait': `${ms}ms` }) as React.CSSProperties;

// The best moments of the game, one after another once the winner has been revealed.
const GameRecap: React.FC<{ waitMs: number }> = ({ waitMs }) => {
  const { gameState } = useGameState();
  const [isSharing, setIsSharing] = useState(false);
  const moments = useMemo(() => recapMoments(gameState), [gameState]);
  if (moments.length === 0) return null;

  return (
    <section className="ww-recap" aria-labelledby="ww-recap-title">
      <h2 id="ww-recap-title" className="ww-revealed" style={wait(waitMs)}>Tales of this game</h2>
      <ul>
        {moments.map((moment, index) => (
          <li
            key={moment.id}
            className="ww-revealed"
            data-kingdom={kingdomTint(moment.player.name)['data-kingdom']}
            style={{ ...kingdomTint(moment.player.name).style, ...wait(waitMs + (index + 1) * MOMENT_MS) }}
          >
            <img src={momentArt(moment)} alt="" />
            <div>
              <h3>{moment.title}</h3>
              <strong>{moment.headline}</strong>
              <p>{moment.detail}</p>
              <span>{callName(moment.player)}</span>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="ww-confirm" onClick={() => setIsSharing(true)}>Share this game</button>
      {isSharing && <ShareRecap onClose={() => setIsSharing(false)} />}
    </section>
  );
};

export default GameRecap;
