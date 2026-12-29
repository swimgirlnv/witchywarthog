import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import Tooltip from '../ui/Tooltip';

const Achievements: React.FC = () => {
  const { gameState } = useGameState();
  const tiles = [
    ...gameState.achievementsOnOffer.map(tile => ({ tile, owner: null as string | null })),
    ...gameState.players.flatMap(player =>
      (player.achievements ?? []).map(tile => ({ tile, owner: player.name as string | null }))),
  ].sort((a, b) => a.tile.id.localeCompare(b.tile.id));

  return (
    <section className="ww-panel ww-achievements" aria-label="Achievements">
      <h2>Achievements <span>10 VP each</span></h2>
      <div className="ww-achievements-row">
        {tiles.map(({ tile, owner }) => (
          <Tooltip
            key={tile.id}
            content={(
              <div className="ww-details">
                <strong className="ww-details-name">{tile.title}: {tile.points} VP</strong>
                <p className="ww-details-effect">{tile.description}</p>
                <p>
                  {owner
                    ? `${owner} claimed this one.`
                    : tile.id === 'achv_last_stand'
                      ? 'This is checked when the game ends.'
                      : 'The first player to meet it on their turn claims it. You get it automatically.'}
                </p>
              </div>
            )}
          >
            <div data-progress={`achievement-${tile.id}`} className={`ww-achievement ${owner ? 'claimed' : ''}`} tabIndex={0}>
              <strong>{tile.title}</strong>
              <span>{owner ? `Claimed by ${owner}` : tile.description}</span>
            </div>
          </Tooltip>
        ))}
      </div>
    </section>
  );
};

export default Achievements;
