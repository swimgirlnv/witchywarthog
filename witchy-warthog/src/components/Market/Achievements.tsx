import React from 'react';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { schools } from '../../cardLists/schools';
import { art, icon } from '../ui/art';
import { GOLD_ICON, MANA_ICON, REAGENT_INFO, REAGENTS } from '../ui/gameInfo';
import Tooltip from '../ui/Tooltip';

// Tiles from games that started before the printed ones came in have no picture.
const TILE_ART: Record<string, string> = {
  ...Object.fromEntries(schools.map(school => [`tile-school-${school.id}`, art(school.image)])),
  ...Object.fromEntries(REAGENTS.map(reagent => [`tile-reagent-${reagent}`, REAGENT_INFO[reagent].icon])),
  'tile-wizards': icon('recruit'),
  'tile-towers': icon('build'),
  'tile-familiars': icon('summon'),
  'tile-spells': icon('research'),
  'tile-gold': GOLD_ICON,
  'tile-mana': MANA_ICON,
};

const Achievements: React.FC = () => {
  const { gameState } = useGameState();
  const tiles = [
    ...gameState.achievementsOnOffer.map(tile => ({ tile, owner: null as string | null })),
    ...gameState.players.flatMap(player =>
      (player.achievements ?? []).map(tile => ({ tile, owner: callName(player) as string | null }))),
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
              {TILE_ART[tile.id] && <img src={TILE_ART[tile.id]} alt="" />}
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
