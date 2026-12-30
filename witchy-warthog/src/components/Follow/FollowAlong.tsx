import React from 'react';
import { callName } from '../../names';
import { useGameState, type DungeonCard, type Player } from '../../contexts/GameStateContext';
import type { Sight } from '../../follow';
import { hitsToDefeat } from '../../rules';
import { kingdomTint } from '../Kingdom/kingdom';
import { playerPicture } from '../Kingdom/portrait';
import DungeonStage, { Hearts } from '../Dungeon/DungeonStage';
import { useRun } from '../Dungeon/useRun';
import GameCard from '../ui/GameCard';
import type { LoggedTurn } from './useTurnLog';
import './Follow.css';

const Picture: React.FC<{ player: Player }> = ({ player }) => {
  const picture = playerPicture(player);
  return picture && <img className={`ww-follow-picture ${picture.className}`} src={picture.src} alt="" />;
};

const outcome = ({ type, value, hits = 0, bounty = 0 }: DungeonCard) => {
  if (type === 'treasure') return `+${value ?? 0} gold`;
  if (type === 'item') return 'Item';
  if (hits > 0) return `${hits} hit${hits === 1 ? '' : 's'}`;
  return bounty > 0 ? `Blocked: +${bounty} gold` : 'Blocked';
};

const RIVAL_VOLUME = 0.45;

// Their trip through the dungeon, up to the monster that ends it.
const DungeonRun: React.FC<{ player: Player }> = ({ player }) => {
  const run = useRun(player, RIVAL_VOLUME);
  return (
    <>
      <Hearts hits={run.hits} maxHits={hitsToDefeat(player)} />
      <DungeonStage run={run} outcome={outcome} isSmall />
    </>
  );
};

// Shows the turn of whoever is playing, as it happens.
const FollowAlong: React.FC<{ player: Player; sight: Sight; ending: string | null }> = ({ player, sight, ending }) => {
  const { card } = sight;
  const isBeaten = Boolean(player.beatenBy);
  const dungeon = Boolean(sight.dungeon) || isBeaten;
  return (
    <section className={`ww-follow ${dungeon ? 'in-dungeon' : ''}`} aria-label={`${callName(player)}'s turn`} {...kingdomTint(player.name)}>
      <Picture player={player} />
      <p key={isBeaten ? 'beaten' : 'turn'} className={isBeaten ? 'late' : ''} role="status"><strong>{callName(player)}</strong> {ending ?? sight.text}{!ending && !dungeon && <span className="ww-follow-dots" aria-hidden="true"><i /><i /><i /></span>}</p>
      {!ending && card && <div key={card.card.id} className="ww-follow-card"><GameCard {...card} size="mini" owned /></div>}
      {dungeon && <DungeonRun key={player.id} player={player} />}
    </section>
  );
};

// What the others did since your last turn.
export const TurnLog: React.FC<{ turns: LoggedTurn[] }> = ({ turns }) => {
  const { gameState, watcherUid } = useGameState();
  if (turns.length === 0) return null;
  return (
    <div className="ww-turn-log">
      <h3>{watcherUid ? 'Latest turns' : 'Since your turn'}</h3>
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
