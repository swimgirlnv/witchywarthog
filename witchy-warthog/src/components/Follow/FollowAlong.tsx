import React from 'react';
import { callName } from '../../names';
import { useGameState, type DungeonCard, type Player } from '../../contexts/GameStateContext';
import type { Sight } from '../../follow';
import { kingdomTint } from '../Kingdom/kingdom';
import { playerPicture } from '../Kingdom/portrait';
import { art } from '../ui/art';
import GameCard from '../ui/GameCard';
import Icon from '../ui/Icon';
import type { LoggedTurn } from './useTurnLog';
import './Follow.css';

const Picture: React.FC<{ player: Player }> = ({ player }) => {
  const picture = playerPicture(player);
  return picture && <img className={`ww-follow-picture ${picture.className}`} src={picture.src} alt="" />;
};

const outcome = ({ type, value, hits = 0 }: DungeonCard) => {
  if (type === 'treasure') return `+${value ?? 0} gold`;
  if (type === 'item') return 'Item';
  return hits > 0 ? `${hits} hit${hits === 1 ? '' : 's'}` : 'Blocked';
};

// Shows the turn of whoever is playing, as it happens.
const FollowAlong: React.FC<{ player: Player; sight: Sight; ending: string | null }> = ({ player, sight, ending }) => {
  const { card, dungeon } = sight;
  return (
    <section className={`ww-follow ${dungeon ? 'in-dungeon' : ''}`} aria-label={`${callName(player)}'s turn`} {...kingdomTint(player.name)}>
      <Picture player={player} />
      <p role="status"><strong>{callName(player)}</strong> {ending ?? sight.text}{!ending && !dungeon && <span className="ww-follow-dots" aria-hidden="true"><i /><i /><i /></span>}</p>
      {!ending && card && <div key={card.card.id} className="ww-follow-card"><GameCard {...card} size="mini" owned /></div>}
      {!ending && dungeon && (
        <>
          <span className="ww-follow-hits" role="img" aria-label={`${dungeon.hits} of ${dungeon.maxHits} hits taken`}>
            {Array.from({ length: dungeon.maxHits }, (_, index) => <i key={index} className={index < dungeon.hits ? 'hit' : ''}><Icon name={index < dungeon.hits ? 'hit' : 'heart'} /></i>)}
          </span>
          {dungeon.cards.length > 0 && (
            <ul className="ww-follow-dungeon">
              {dungeon.cards.map(drawn => (
                <li key={drawn.id} className={(drawn.hits ?? 0) > 0 ? 'monster' : ''} title={drawn.description}>
                  <img src={art(drawn.image)} alt={drawn.description} />
                  <strong>{outcome(drawn)}</strong>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

// What the others did since your last turn.
export const TurnLog: React.FC<{ turns: LoggedTurn[] }> = ({ turns }) => {
  const { gameState } = useGameState();
  if (turns.length === 0) return null;
  return (
    <div className="ww-turn-log">
      <h3>Since your turn</h3>
      <ul>
        {turns.map(({ key, playerId, pieces }) => {
          const player = gameState.players.find(({ id }) => id === playerId);
          return player && (
            <li key={key} {...kingdomTint(player.name)}>
              <Picture player={player} />
              <span><strong>{callName(player)}</strong> {pieces.join(', ')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default FollowAlong;
