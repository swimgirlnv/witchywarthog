import React from 'react';
import { fullName } from '../Kingdom/kingdom';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { scorePlayer } from '../../scoring';
import { GOLD_ICON, MANA_ICON, REAGENTS, REAGENT_INFO, reagentTotal, storageLimit } from '../ui/gameInfo';
import Change from '../Progress/Change';
import Tooltip from '../ui/Tooltip';
import ScoreDetails from './ScoreDetails';

const PlayerStats: React.FC<{ player: Player }> = ({ player }) => {
  const { gameState } = useGameState();
  const { resources } = player;
  const stored = reagentTotal({ ...resources });
  const limit = storageLimit(player);
  const score = scorePlayer(player, gameState.players);

  return (
    <div className="ww-stats">
      <Tooltip content={<ScoreDetails name={fullName(player)} score={score} />}>
        <div className="ww-stat ww-stat-vp" tabIndex={0}><strong>{score.total}</strong><Change value={score.total} /><span>VP</span></div>
      </Tooltip>
      <Tooltip
        content={(
          <div className="ww-details">
            <strong className="ww-details-name">{resources.mana} mana</strong>
            <p>Pays for wizards, spells and familiars. Get more by converting reagents. It breaks ties at the end.</p>
          </div>
        )}
      >
        <div className="ww-stat" tabIndex={0}><img src={MANA_ICON} alt="" /><strong>{resources.mana}</strong><Change value={resources.mana} /><span>Mana</span></div>
      </Tooltip>
      <Tooltip
        content={(
          <div className="ww-details">
            <strong className="ww-details-name">{resources.gold} gold</strong>
            <p>Pays for towers, and each one you keep is worth 1 VP. Get more from familiars: score a school or enter the dungeon.</p>
          </div>
        )}
      >
        <div className="ww-stat" tabIndex={0}><img src={GOLD_ICON} alt="" /><strong>{resources.gold}</strong><Change value={resources.gold} /><span>Gold</span></div>
      </Tooltip>
      <div className="ww-stat-reagents">
        {REAGENTS.map(reagent => {
          const { label, icon } = REAGENT_INFO[reagent];
          const value = gameState.resources[reagent];
          return (
            <Tooltip
              key={reagent}
              content={(
                <div className="ww-details">
                  <strong className="ww-details-name">{resources[reagent]} {label}</strong>
                  <p>Each one converts to {value} mana right now. Reagents also cast spells and can pay for towers and familiars.</p>
                </div>
              )}
            >
              <div className={`ww-stat ${resources[reagent] === 0 ? 'none' : ''}`} tabIndex={0}>
                <img src={icon} alt="" /><strong>{resources[reagent]}</strong><Change value={resources[reagent]} /><span>{label}</span>
              </div>
            </Tooltip>
          );
        })}
      </div>
      <Tooltip
        content={(
          <div className="ww-details">
            <strong className="ww-details-name">Storing {stored} of {limit} reagents</strong>
            <p>You can hold 10, plus 1 for each tower you own. After you gather and cast, you put back anything over the limit.</p>
          </div>
        )}
      >
        <div className={`ww-stat ${stored >= limit ? 'full' : ''}`} tabIndex={0}>
          <strong>{stored}/{limit}</strong><span>Storage</span>
        </div>
      </Tooltip>
    </div>
  );
};

export default PlayerStats;
